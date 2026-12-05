import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const SHEET_URL = "https://docs.google.com/spreadsheets/d/YOUR_SPREADSHEET_ID/edit";
const CRON_ID = "daily-saudi-store-audit";

async function ensureSettings(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.settings).where(eq(schema.settings.id, 1)).limit(1);
  if (rows[0]) return rows[0];
  await db.insert(schema.settings).values({
    id: 1,
    cronId: CRON_ID,
    patrolTime: "07:30",
    enabled: 1,
    timezone: "Asia/Shanghai",
    sheetUrl: SHEET_URL,
    applyStatus: "idle",
    applyMessage: "",
    nextRunAt: null,
    lastRunAt: null,
    lastStatus: null,
    updatedAt: new Date(),
  });
  const again = await db.select().from(schema.settings).where(eq(schema.settings.id, 1)).limit(1);
  return again[0]!;
}

const runShape = z.object({
  id: z.number(),
  run_key: z.string(),
  run_date: z.string(),
  status: z.string(),
  trigger_type: z.string(),
  started_at: z.string().nullable(),
  finished_at: z.string().nullable(),
  duration_min: z.number().nullable(),
  noon_range: z.string(),
  amazon_range: z.string(),
  total_products: z.number(),
  verified: z.number(),
  noon_verified: z.number(),
  amazon_verified: z.number(),
  failed: z.number(),
  no_link: z.number(),
  eol_skipped: z.number(),
  writeback_rows: z.number(),
  oos_count: z.number(),
  oos_detail: z.string(),
  non_platform_sellers: z.string(),
  changes_summary: z.string(),
  summary_text: z.string(),
  noon_msrp: z.number(),
  noon_price: z.number(),
  noon_note: z.number(),
  amazon_msrp: z.number(),
  amazon_offer: z.number(),
  amazon_buybox: z.number(),
  amazon_note: z.number(),
});

function mapRun(r: typeof schema.runs.$inferSelect) {
  return {
    id: r.id,
    run_key: r.runKey,
    run_date: r.runDate,
    status: r.status,
    trigger_type: r.triggerType,
    started_at: r.startedAt,
    finished_at: r.finishedAt,
    duration_min: r.durationMin,
    noon_range: r.noonRange,
    amazon_range: r.amazonRange,
    total_products: r.totalProducts,
    verified: r.verified,
    noon_verified: r.noonVerified,
    amazon_verified: r.amazonVerified,
    failed: r.failed,
    no_link: r.noLink,
    eol_skipped: r.eolSkipped,
    writeback_rows: r.writebackRows,
    oos_count: r.oosCount,
    oos_detail: r.oosDetail,
    non_platform_sellers: r.nonPlatformSellers,
    changes_summary: r.changesSummary,
    summary_text: r.summaryText,
    noon_msrp: r.noonMsrp,
    noon_price: r.noonPrice,
    noon_note: r.noonNote,
    amazon_msrp: r.amazonMsrp,
    amazon_offer: r.amazonOffer,
    amazon_buybox: r.amazonBuybox,
    amazon_note: r.amazonNote,
  };
}

const dashboardResponse = z.object({
  settings: z.object({
    patrol_time: z.string(),
    enabled: z.boolean(),
    timezone: z.string(),
    sheet_url: z.string(),
    cron_id: z.string(),
    apply_status: z.string(),
    apply_message: z.string(),
    pending_time: z.string().nullable(),
    pending_enabled: z.boolean().nullable(),
    next_run_at: z.string().nullable(),
    last_run_at: z.string().nullable(),
    last_status: z.string().nullable(),
    last_synced_at: z.string().nullable(),
  }),
  runs: z.array(runShape),
  total_runs: z.number(),
});

const okResponse = z.object({ ok: z.literal(true), message: z.string() });

export const Actions = {
  getDashboard: defineAction({
    description: "Returns patrol settings, live cron snapshot, and run history for the dashboard.",
    request: z.object({}),
    response: dashboardResponse,
    async handler(ctx): Promise<z.infer<typeof dashboardResponse>> {
      const db = ctx.db<typeof schema>();
      const s = await ensureSettings(ctx);
      const rows = await db.select().from(schema.runs).orderBy(desc(schema.runs.runDate), desc(schema.runs.id)).limit(30);
      return {
        settings: {
          patrol_time: s.patrolTime,
          enabled: s.enabled === 1,
          timezone: s.timezone,
          sheet_url: s.sheetUrl,
          cron_id: s.cronId,
          apply_status: s.applyStatus,
          apply_message: s.applyMessage,
          pending_time: s.pendingTime ?? null,
          pending_enabled: s.pendingEnabled == null ? null : s.pendingEnabled === 1,
          next_run_at: s.nextRunAt ?? null,
          last_run_at: s.lastRunAt ?? null,
          last_status: s.lastStatus ?? null,
          last_synced_at: s.lastSyncedAt ? s.lastSyncedAt.toISOString() : null,
        },
        runs: rows.map(mapRun),
        total_runs: rows.length,
      };
    },
  }),

  importInitialRuns: defineAction({
    description: "History starts empty; the refresh action pulls real runs from the cron job. Kept as a no-op so older clients do not break.",
    request: z.object({}),
    response: okResponse,
    async handler(ctx): Promise<z.infer<typeof okResponse>> {
      await ensureSettings(ctx);
      return { ok: true as const, message: "运行历史从空开始，点刷新从定时任务同步真实记录。" };
    },
  }),

  updateSettings: defineAction({
    description: "Saves a new patrol time / enabled choice and spawns a task to apply it to the real daily cron job.",
    request: z.object({
      patrol_time: z.string().regex(/^\d{2}:\d{2}$/),
      enabled: z.boolean(),
    }),
    response: z.object({ ok: z.boolean(), message: z.string(), task_id: z.string().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const s = await ensureSettings(ctx);
      if (args.patrol_time === s.patrolTime && args.enabled === (s.enabled === 1)) {
        return { ok: true, message: "设置没有变化。", task_id: null };
      }
      await db.update(schema.settings).set({
        pendingTime: args.patrol_time,
        pendingEnabled: args.enabled ? 1 : 0,
        applyStatus: "pending",
        applyMessage: `正在把巡店时间改为每天 ${args.patrol_time}（北京时间）${args.enabled ? "" : "并停用"}…`,
        updatedAt: new Date(),
      }).where(eq(schema.settings.id, 1));
      ctx.invalidateQueries();
      const task = await ctx.agent.spawnTask(
        `Apply a schedule change to the existing cron job with id "${CRON_ID}" (title 每日沙特电商巡店). Use the cron tools: first view the job to confirm it exists, then update it so its daily schedule time is "${args.patrol_time}:00" in timezone Asia/Shanghai and enabled is ${args.enabled}. Do NOT change its body, delivery, owner, or timeout. Do NOT create a new job and do NOT run the audit itself. After updating, view the job again to verify the new time and enabled state, then report the verified result (patrol_time as HH:MM, enabled boolean, next_run_at if available as an ISO string, and any error) by calling the save action.`,
        { expectsAction: "saveSettingsApplied", dedupeKey: `apply-settings-${args.patrol_time}-${args.enabled}` },
      );
      if (!task.ok) {
        await db.update(schema.settings).set({ applyStatus: "failed", applyMessage: "无法启动设置同步任务，请稍后点刷新重试。", updatedAt: new Date() }).where(eq(schema.settings.id, 1));
        ctx.invalidateQueries();
        return { ok: false, message: "设置已保存为待同步，但同步任务启动失败。", task_id: null };
      }
      return { ok: true, message: `已提交：每天 ${args.patrol_time}，正在同步到定时任务…`, task_id: task.taskId };
    },
  }),

  saveSettingsApplied: defineAction({
    description: "Callback from the settings agent: records whether the cron schedule change was verified.",
    request: z.object({
      patrol_time: z.string(),
      enabled: z.boolean(),
      success: z.boolean(),
      next_run_at: z.string().nullable().optional(),
      message: z.string(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await ensureSettings(ctx);
      if (args.success) {
        await db.update(schema.settings).set({
          patrolTime: args.patrol_time,
          enabled: args.enabled ? 1 : 0,
          pendingTime: null,
          pendingEnabled: null,
          applyStatus: "applied",
          applyMessage: args.message,
          nextRunAt: args.next_run_at ?? null,
          lastSyncedAt: new Date(),
          updatedAt: new Date(),
        }).where(eq(schema.settings.id, 1));
      } else {
        await db.update(schema.settings).set({
          applyStatus: "failed",
          applyMessage: args.message,
          lastSyncedAt: new Date(),
          updatedAt: new Date(),
        }).where(eq(schema.settings.id, 1));
      }
      ctx.invalidateQueries();
      return { ok: true as const, message: "已记录同步结果。" };
    },
  }),

  refreshStatus: defineAction({
    description: "Spawns a task to re-read the real cron job status and run history and save a fresh snapshot.",
    request: z.object({}),
    response: z.object({ ok: z.boolean(), message: z.string(), task_id: z.string().nullable() }),
    async handler(ctx) {
      const task = await ctx.agent.spawnTask(
        `Refresh the status snapshot for cron job "${CRON_ID}" (每日沙特电商巡店). Use cron status, view, and runs tools for that job id, and if a newer run detail file exists under ~/workspace/goals/daily-saudi-store-audit/hidden_files/run-*.md read the newest one. Then call the save action with: enabled, patrol_time (HH:MM), next_run_at (ISO string or null), last_run_at (ISO string or null), last_status, and a runs array containing EVERY run you found (newest first). For each run include run_key (use date + trigger, e.g. 2026-01-01-scheduled), run_date (YYYY-MM-DD in Asia/Shanghai), status, trigger_type (scheduled or test), started_at, finished_at, duration_min, noon_range, amazon_range, total_products, verified, noon_verified, amazon_verified, failed, no_link, eol_skipped, writeback_rows, oos_count, oos_detail, non_platform_sellers, changes_summary, summary_text, and the per-field counts noon_msrp/noon_price/noon_note/amazon_msrp/amazon_offer/amazon_buybox/amazon_note. Use only values the scheduler or run files actually report; use 0 or empty string when a field is not reported. Do not run the audit and do not modify the cron job.`,
        { expectsAction: "saveRefreshSnapshot", dedupeKey: "refresh-status-v1" },
      );
      if (!task.ok) return { ok: false, message: "刷新任务启动失败，请稍后再试。", task_id: null };
      return { ok: true, message: "正在从定时任务读取最新状态…", task_id: task.taskId };
    },
  }),

  saveRefreshSnapshot: defineAction({
    description: "Callback from the refresh agent: upserts cron snapshot and run rows.",
    request: z.object({
      enabled: z.boolean(),
      patrol_time: z.string(),
      next_run_at: z.string().nullable(),
      last_run_at: z.string().nullable(),
      last_status: z.string().nullable(),
      runs: z.array(z.object({
        run_key: z.string(), run_date: z.string(), status: z.string(), trigger_type: z.string(),
        started_at: z.string().nullable(), finished_at: z.string().nullable(), duration_min: z.number().nullable(),
        noon_range: z.string(), amazon_range: z.string(), total_products: z.number(), verified: z.number(),
        noon_verified: z.number(), amazon_verified: z.number(), failed: z.number(), no_link: z.number(),
        eol_skipped: z.number(), writeback_rows: z.number(), oos_count: z.number(), oos_detail: z.string(),
        non_platform_sellers: z.string(), changes_summary: z.string(), summary_text: z.string(),
        noon_msrp: z.number(), noon_price: z.number(), noon_note: z.number(),
        amazon_msrp: z.number(), amazon_offer: z.number(), amazon_buybox: z.number(), amazon_note: z.number(),
      })),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const s = await ensureSettings(ctx);
      // Only overwrite schedule fields from cron if there is no pending user change in flight.
      const pending = s.applyStatus === "pending";
      await db.update(schema.settings).set({
        ...(pending ? {} : { patrolTime: args.patrol_time, enabled: args.enabled ? 1 : 0 }),
        nextRunAt: args.next_run_at,
        lastRunAt: args.last_run_at,
        lastStatus: args.last_status,
        lastSyncedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(schema.settings.id, 1));
      for (const r of args.runs) {
        const existing = await db.select({ id: schema.runs.id }).from(schema.runs).where(eq(schema.runs.runKey, r.run_key)).limit(1);
        const vals = {
          runKey: r.run_key, runDate: r.run_date,
          status: (r.status === "failed" || r.status === "running" ? r.status : "succeeded") as "succeeded" | "failed" | "running",
          triggerType: r.trigger_type, startedAt: r.started_at, finishedAt: r.finished_at, durationMin: r.duration_min,
          noonRange: r.noon_range, amazonRange: r.amazon_range, totalProducts: r.total_products, verified: r.verified,
          noonVerified: r.noon_verified, amazonVerified: r.amazon_verified, failed: r.failed, noLink: r.no_link,
          eolSkipped: r.eol_skipped, writebackRows: r.writeback_rows, oosCount: r.oos_count, oosDetail: r.oos_detail,
          nonPlatformSellers: r.non_platform_sellers, changesSummary: r.changes_summary, summaryText: r.summary_text,
          noonMsrp: r.noon_msrp, noonPrice: r.noon_price, noonNote: r.noon_note,
          amazonMsrp: r.amazon_msrp, amazonOffer: r.amazon_offer, amazonBuybox: r.amazon_buybox, amazonNote: r.amazon_note,
        };
        if (existing[0]) {
          await db.update(schema.runs).set(vals).where(eq(schema.runs.id, existing[0].id));
        } else {
          await db.insert(schema.runs).values({ ...vals, createdAt: new Date() });
        }
      }
      ctx.invalidateQueries();
      return { ok: true as const, message: `已同步 ${args.runs.length} 条运行记录。` };
    },
  }),

  runNow: defineAction({
    description: "Triggers an immediate manual run of the existing daily audit cron job via an agent task.",
    request: z.object({}),
    response: z.object({ ok: z.boolean(), message: z.string(), task_id: z.string().nullable() }),
    async handler(ctx) {
      const task = await ctx.agent.spawnTask(
        `Trigger ONE immediate manual run of the existing cron job "${CRON_ID}" using the cron run tool (reason: user pressed 立即巡店一次 in the dashboard plugin). Do not create or modify any schedule. After enqueueing, report back briefly. This task has no save-action data to write beyond confirming the enqueue; the next scheduled refresh will pick up the new run.`,
        { dedupeKey: `run-now-${new Date().toISOString().slice(0, 13)}` },
      );
      if (!task.ok) return { ok: false, message: "未能启动立即巡店，请稍后再试。", task_id: null };
      return { ok: true, message: "已触发立即巡店，跑完后点刷新查看结果（约需 20–40 分钟）。", task_id: task.taskId };
    },
  }),
} satisfies ActionsModule;
