import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api, type ApiResponse } from "./api";

type Dashboard = ApiResponse<typeof api, "getDashboard">;
type Run = Dashboard["runs"][number];

function fmtDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
}
function fmtDate(dateStr: string): string {
  const parts = dateStr.split("-").map(Number);
  const y = parts[0]; const m = parts[1]; const d = parts[2];
  if (!y || !m || !d) return dateStr;
  const utc = new Date(Date.UTC(y, m - 1, d));
  const wd = utc.toLocaleDateString("zh-CN", { timeZone: "UTC", weekday: "short" });
  return `${m}月${d}日 · ${wd}`;
}
function timeUntil(iso: string | null): string {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(ms)) return "";
  if (ms <= 0) return "即将开始";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h >= 24) return `${Math.floor(h / 24)} 天 ${h % 24} 小时后`;
  if (h > 0) return `${h} 小时 ${m} 分后`;
  return `${m} 分钟后`;
}

function StatusDot({ color }: { color: string }) {
  return <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />;
}

function RunCard({ run, defaultOpen }: { run: Run; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  const ok = run.status === "succeeded";
  return (
    <article className="rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <button type="button" aria-label={`${run.run_date} 运行详情`} aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <StatusDot color={ok ? "#0F766E" : "#B42318"} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[15px] font-semibold text-[var(--text)]">{fmtDate(run.run_date)}</span>
            <span className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--dim)]">{run.trigger_type === "test" ? "测试跑" : "定时跑"}</span>
            {run.duration_min != null && <span className="font-mono text-[11px] text-[var(--dim)]">{run.duration_min} 分钟</span>}
          </span>
          <span className="mt-0.5 block text-[13px] leading-snug text-[var(--dim)]">
            核验 {run.verified}/{run.total_products} · 缺货 {run.oos_count} · 失败 {run.failed}
            {run.noon_range && <> · Noon <span className="font-mono">{run.noon_range}</span></>}
            {run.amazon_range && <> · Amazon <span className="font-mono">{run.amazon_range}</span></>}
          </span>
        </span>
        <span aria-hidden className="text-[var(--dim)]">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="border-t border-[var(--border)] px-4 py-3">
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[
              ["页面核验", `${run.verified}`],
              ["回写复核", `${run.writeback_rows} 行`],
              ["EOL 跳过", `${run.eol_skipped}`],
              ["无链接留空", `${run.no_link}`],
              ["缺货 OOS", `${run.oos_count}`],
              ["失败", `${run.failed}`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-[var(--bg)] px-1 py-2">
                <dt className="text-[11px] text-[var(--dim)]">{k}</dt>
                <dd className="mt-0.5 font-mono text-[15px] font-semibold text-[var(--text)]">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-3 space-y-2 text-[13px] leading-relaxed text-[var(--text)]">
            <p><span className="font-medium text-[var(--dim)]">分平台核验 </span>Noon {run.noon_verified} 款 · Amazon {run.amazon_verified} 款</p>
            <p><span className="font-medium text-[var(--dim)]">字段更新 </span><span className="font-mono text-[12px]">Noon MSRP {run.noon_msrp} / Price {run.noon_price} / Note {run.noon_note} · Amazon MSRP {run.amazon_msrp} / Offer {run.amazon_offer} / buy box {run.amazon_buybox} / Note {run.amazon_note}</span></p>
            {run.oos_detail && <p><span className="font-medium" style={{ color: "#B42318" }}>缺货明细 </span>{run.oos_detail}</p>}
            {run.non_platform_sellers && <p><span className="font-medium" style={{ color: "#D97706" }}>非平台卖家 </span>{run.non_platform_sellers}</p>}
            {run.changes_summary && <p><span className="font-medium text-[var(--dim)]">较昨日变化 </span>{run.changes_summary}</p>}
            {run.summary_text && <p className="text-[var(--dim)]">{run.summary_text}</p>}
            <p className="font-mono text-[11px] text-[var(--dim)]">{fmtDateTime(run.started_at)} → {fmtDateTime(run.finished_at)}</p>
          </div>
        </div>
      )}
    </article>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => api.getDashboard({}), refetchInterval: 20000, retry: 3, retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000) });
  const [slowLoad, setSlowLoad] = useState(false);
  useEffect(() => {
    if (!dash.isPending) { setSlowLoad(false); return; }
    const t = setTimeout(() => setSlowLoad(true), 6000);
    return () => clearTimeout(t);
  }, [dash.isPending]);
  const [timeInput, setTimeInput] = useState("");
  const [enabledInput, setEnabledInput] = useState(true);
  const [formDirty, setFormDirty] = useState(false);
  const [notice, setNotice] = useState("");

  const settings = dash.data?.settings;
  useEffect(() => {
    if (settings && !formDirty) {
      setTimeInput(settings.pending_time ?? settings.patrol_time);
      setEnabledInput(settings.pending_enabled ?? settings.enabled);
    }
  }, [settings, formDirty]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  const refresh = useMutation({
    mutationFn: async () => await api.refreshStatus({}),
    onSuccess: (r) => { setNotice(r.message); setTimeout(invalidate, 3000); },
    onError: () => setNotice("刷新启动失败，请稍后再试。"),
  });
  const runNow = useMutation({
    mutationFn: async () => await api.runNow({}),
    onSuccess: (r) => setNotice(r.message),
    onError: () => setNotice("未能启动立即巡店，请稍后再试。"),
  });
  const save = useMutation({
    mutationFn: async () => await api.updateSettings({ patrol_time: timeInput, enabled: enabledInput }),
    onSuccess: (r) => { setNotice(r.message); setFormDirty(false); invalidate(); setTimeout(invalidate, 5000); },
    onError: () => setNotice("保存失败，请检查时间格式后再试。"),
  });

  if (dash.isPending) {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-4 py-16 text-center">
        <p className="text-sm text-[var(--dim)]">正在读取巡店状态…</p>
        {slowLoad && (
          <>
            <p className="mx-auto mt-3 max-w-xs text-[13px] leading-relaxed text-[var(--dim)]">加载比平时慢，服务可能刚启动。再等几秒，或点下面重试。</p>
            <button type="button" aria-label="重新加载巡店状态" onClick={() => dash.refetch()} className="mt-4 rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-medium text-white">重新加载</button>
          </>
        )}
      </div>
    );
  }
  if (!dash.data || !settings) {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-4 py-16 text-center">
        <p className="text-sm text-[var(--text)]">状态读取失败</p>
        <button type="button" aria-label="重新加载" onClick={() => dash.refetch()} className="mt-4 rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-medium text-white">重新加载</button>
      </div>
    );
  }

  const runs = dash.data.runs;
  const latest = runs[0];
  const isEnabled = settings.enabled;
  const pending = settings.apply_status === "pending";
  const heroColor = !isEnabled ? "#6B7280" : latest?.status === "failed" ? "#B42318" : "#0F766E";
  const heroLabel = !isEnabled ? "已停用" : latest ? (latest.status === "succeeded" ? "最近一次已完成" : latest.status === "running" ? "正在巡店" : "最近一次失败") : "暂无运行记录";
  const changed = formDirty && (timeInput !== settings.patrol_time || enabledInput !== settings.enabled);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-2xl px-4 pb-10">
        {/* Status band */}
        <section aria-label="当前状态" className="pt-5">
          <div className="rounded-2xl px-5 py-5 text-white" style={{ background: heroColor }}>
            <div className="flex items-center gap-2.5">
              <span aria-hidden className="inline-block h-3 w-3 rounded-full bg-white/90" />
              <h1 className="text-xl font-bold tracking-tight">{heroLabel}</h1>
              <span className="ml-auto font-mono text-[12px] text-white/80">Noon 47 · Amazon 38</span>
            </div>
            {latest ? (
              <div className="mt-4 grid grid-cols-3 gap-3">
                <div>
                  <p className="text-[11px] text-white/75">最近核验</p>
                  <p className="mt-0.5 font-mono text-2xl font-bold leading-none">{latest.verified}<span className="text-sm font-medium text-white/80">/{latest.total_products}</span></p>
                  <p className="mt-1 text-[11px] text-white/75">{fmtDate(latest.run_date)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-white/75">缺货 OOS</p>
                  <p className="mt-0.5 font-mono text-2xl font-bold leading-none">{latest.oos_count}</p>
                  <p className="mt-1 text-[11px] text-white/75">失败 {latest.failed} 行</p>
                </div>
                <div>
                  <p className="text-[11px] text-white/75">下一次巡店</p>
                  <p className="mt-0.5 font-mono text-[15px] font-bold leading-tight">{isEnabled ? fmtDateTime(settings.next_run_at) : "—"}</p>
                  <p className="mt-1 text-[11px] text-white/75">{isEnabled ? timeUntil(settings.next_run_at) : "任务已停用"}</p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-white/85">还没有运行记录。点下方「刷新状态」从定时任务同步，或等下一次定时巡店。</p>
            )}
            <p className="mt-4 border-t border-white/20 pt-3 font-mono text-[11px] text-white/75">
              上次完成 {fmtDateTime(settings.last_run_at)}{settings.last_synced_at ? ` · 状态同步于 ${fmtDateTime(settings.last_synced_at)}` : ""}
            </p>
          </div>
        </section>

        {notice && <p role="status" className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-[13px]">{notice}</p>}

        {/* Quick actions */}
        <section aria-label="快捷操作" className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" aria-label="刷新状态" disabled={refresh.isPending} onClick={() => refresh.mutate()} className="rounded-xl bg-[#0F766E] px-4 py-3 text-[15px] font-semibold text-white disabled:opacity-60">
            {refresh.isPending ? "正在刷新…" : "刷新状态"}
          </button>
          <button type="button" aria-label="立即巡店一次" disabled={runNow.isPending} onClick={() => runNow.mutate()} className="rounded-xl border border-[#0F766E] bg-[var(--surface)] px-4 py-3 text-[15px] font-semibold text-[#0F766E] disabled:opacity-60">
            {runNow.isPending ? "正在触发…" : "立即巡店一次"}
          </button>
        </section>

        {/* Settings */}
        <section aria-label="巡店设置" className="mt-6">
          <h2 className="text-[16px] font-bold">巡店设置</h2>
          <div className="mt-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-4">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="patrol-time" className="text-[14px] font-medium">每天巡店时间（北京）</label>
              <input id="patrol-time" aria-label="巡店时间" type="time" value={timeInput} onChange={(e) => { setTimeInput(e.target.value); setFormDirty(true); }} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-[16px]" />
            </div>
            <p className="mt-1.5 text-[12px] text-[var(--dim)]">沙特当地比北京晚 5 小时；09:00 北京 = 04:00 沙特。一次巡店约需 20–40 分钟。</p>
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
              <span id="enabled-label" className="text-[14px] font-medium">每日自动巡店</span>
              <button type="button" role="switch" aria-checked={enabledInput} aria-labelledby="enabled-label" aria-label="每日自动巡店开关" onClick={() => { setEnabledInput(!enabledInput); setFormDirty(true); }} className="relative h-8 w-14 shrink-0 rounded-full transition-colors" style={{ background: enabledInput ? "#0F766E" : "#D1D5DB" }}>
                <span aria-hidden className="absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all" style={{ left: enabledInput ? "26px" : "4px" }} />
              </button>
            </div>
            <p className="mt-1.5 text-[12px] text-[var(--dim)]">{enabledInput ? "已开启：每天按上面的时间自动巡店。" : "关闭后不再自动巡店，历史记录保留。"}</p>
            {pending && <p role="status" className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800 dark:bg-amber-950 dark:text-amber-200">⏳ {settings.apply_message || "正在同步到定时任务…"}</p>}
            {settings.apply_status === "applied" && settings.apply_message && <p role="status" className="mt-3 rounded-lg bg-teal-50 px-3 py-2 text-[13px] text-teal-800 dark:bg-teal-950 dark:text-teal-200">✓ {settings.apply_message}</p>}
            {settings.apply_status === "failed" && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800 dark:bg-red-950 dark:text-red-200">同步失败：{settings.apply_message} 可点「刷新状态」核对实际时间。</p>}
            <button type="button" aria-label="保存巡店设置" disabled={!changed || save.isPending || pending} onClick={() => save.mutate()} className="mt-4 w-full rounded-xl bg-[#0F766E] px-4 py-3 text-[15px] font-semibold text-white disabled:opacity-50">
              {save.isPending ? "正在保存…" : pending ? "正在同步到定时任务…" : changed ? "保存并同步到定时任务" : "设置已是最新"}
            </button>
            <div className="mt-4 border-t border-[var(--border)] pt-3 text-[13px]">
              <p className="flex items-center justify-between gap-3">
                <span className="text-[var(--dim)]">巡店表格</span>
                <a href={settings.sheet_url} target="_blank" rel="noreferrer" className="font-medium text-[#0F766E] underline underline-offset-2">打开 Google Sheet ↗</a>
              </p>
              <p className="mt-2 flex items-center justify-between gap-3">
                <span className="text-[var(--dim)]">范围</span>
                <span className="font-mono text-[12px]">Noon 47 款 · Amazon 38 款 · 共 85 款</span>
              </p>
              <p className="mt-2 flex items-center justify-between gap-3">
                <span className="text-[var(--dim)]">规则</span>
                <span className="text-right">saudi-store-audit SOP（技能规则）</span>
              </p>
            </div>
          </div>
        </section>

        {/* History */}
        <section aria-label="运行历史" className="mt-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[16px] font-bold">运行历史</h2>
            <span className="text-[12px] text-[var(--dim)]">共 {dash.data.total_runs} 次</span>
          </div>
          <div className="mt-2 space-y-2.5">
            {runs.length === 0 && <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-6 text-center text-sm text-[var(--dim)]">暂无运行记录，点「刷新状态」同步。</p>}
            {runs.map((r, i) => <RunCard key={r.id} run={r} defaultOpen={i === 0} />)}
          </div>
        </section>

        <p className="mt-6 text-center font-mono text-[11px] text-[var(--dim)]">任务 daily-saudi-store-audit · 时区 Asia/Shanghai</p>
      </main>
    </div>
  );
}
