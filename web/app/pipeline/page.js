"use client";
import { useCallback, useEffect, useState } from "react";
import ContactPicker from "@/components/ContactPicker";
import Pagination from "@/components/Pagination";
import Shell, { AssigneeFilter, assigneeQuery, loadMembers } from "@/components/Shell";
import { api, downloadCsv, inr } from "@/lib/api";

const STAGES = [
  { key: "new", label: "New" },
  { key: "talking", label: "Talking" },
  { key: "quote_sent", label: "Quote sent" },
  { key: "won", label: "Won 🎉" },
  { key: "lost", label: "Lost" },
];
const EMPTY = { title: "", contact_id: "", value: "", expected_close: "", assignee_id: "" };
const LIMIT = 50;

export default function Pipeline() {
  const [deals, setDeals] = useState([]);
  const [totals, setTotals] = useState({});
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [stageFilter, setStageFilter] = useState("");
  const [members, setMembers] = useState([]);
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (stageFilter) params.set("stage", stageFilter);
    const aq = assigneeQuery(filter);
    if (aq) aq.split("=").forEach((v, i, a) => i === 0 && params.set(a[0], a[1]));
    const data = await api(`/deals?${params}`);
    setDeals(data.deals || []);
    setTotals(data.totals || {});
    setTotal(data.total || 0);
    setPages(data.pages || 1);
  }, [page, stageFilter, filter]);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);
  useEffect(() => {
    loadMembers(api).then(setMembers);
  }, []);

  async function add(e) {
    e.preventDefault(); setError("");
    try {
      await api("/deals", { method: "POST", body: JSON.stringify({
        title: form.title,
        contact_id: form.contact_id ? Number(form.contact_id) : null,
        value: Number(form.value) || 0,
        expected_close: form.expected_close || null,
        assignee_id: form.assignee_id ? Number(form.assignee_id) : null,
      }) });
      setForm(EMPTY); setShowForm(false); load();
    } catch (err) { setError(err.message); }
  }

  async function move(deal, dir) {
    const idx = STAGES.findIndex((s) => s.key === deal.stage);
    const next = STAGES[idx + dir];
    if (!next) return;
    await api(`/deals/${deal.id}/stage`, { method: "PATCH", body: JSON.stringify({ stage: next.key }) });
    load();
  }

  async function setStage(deal, stage) {
    await api(`/deals/${deal.id}/stage`, { method: "PATCH", body: JSON.stringify({ stage }) });
    load();
  }

  return (
    <Shell title="Deals pipeline" action={
      <div className="flex gap-2">
        <button className="btn-ghost" onClick={() => downloadCsv("/export/deals.csv", "deals.csv")}>⬇ Export CSV</button>
        <button className="btn" onClick={() => setShowForm(!showForm)}>+ Add deal</button>
      </div>
    }>
      {error && <p className="card mb-3 font-semibold text-red-700">{error}</p>}
      {showForm && (
        <form onSubmit={add} className="card mb-4 grid gap-3 sm:grid-cols-2">
          <div><label className="label">Deal title *</label>
            <input className="input" required placeholder="e.g. Diwali stock order" value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div><label className="label">Contact</label>
            <ContactPicker value={form.contact_id} onChange={(v) => setForm({ ...form, contact_id: v })} /></div>
          <div><label className="label">Value (₹)</label>
            <input className="input" type="number" min="0" value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })} /></div>
          <div><label className="label">Expected close date</label>
            <input className="input" type="date" value={form.expected_close}
              onChange={(e) => setForm({ ...form, expected_close: e.target.value })} /></div>
          <div><label className="label">Assigned to</label>
            <select className="input" value={form.assignee_id}
              onChange={(e) => setForm({ ...form, assignee_id: e.target.value })}>
              <option value="">Nobody</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select></div>
          <div className="flex items-end gap-2">
            <button className="btn">Save deal</button>
            <button type="button" className="btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-slate-600">Show:</span>
        <AssigneeFilter members={members} value={filter} onChange={(v) => { setFilter(v); setPage(1); }} />
        <select className="input !w-auto" value={stageFilter} onChange={(e) => { setStageFilter(e.target.value); setPage(1); }}>
          <option value="">All stages</option>
          {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
      </div>

      <div className={`grid gap-3 ${stageFilter ? "grid-cols-1" : "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"}`}>
        {STAGES.filter((s) => !stageFilter || s.key === stageFilter).map((stage) => (
          <section key={stage.key} className="min-w-0 rounded-2xl border border-stone-200 bg-stone-100/70 p-3">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-stone-900">{stage.label}</h2>
              <p className="text-xs font-bold tabular-nums text-brand">{inr(totals[stage.key])}</p>
            </div>
            <div className="space-y-2.5">
              {deals.filter((d) => d.stage === stage.key).map((d) => (
                <article key={d.id} className="card min-w-0 break-words !p-3.5 hover:shadow-lift">
                  <p className="text-sm font-semibold leading-snug text-stone-900">{d.title}</p>
                  {d.contact_name && <p className="mt-0.5 truncate text-xs text-stone-500">{d.contact_name}</p>}
                  <p className="mt-1.5 font-display text-base font-bold tabular-nums text-stone-900">{inr(d.value)}</p>
                  {d.expected_close && <p className="text-xs tabular-nums text-stone-500">Close by {d.expected_close}</p>}
                  {d.assignee_name && <span className="mt-1.5 inline-flex rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-800">👤 {d.assignee_name}</span>}
                  <div className="mt-2 flex items-center gap-1">
                    <button className="btn-ghost !px-2 !py-1 text-sm" title="Move back"
                      onClick={() => move(d, -1)}>←</button>
                    <select className="input min-w-0 flex-1 !px-2 !py-1 text-sm" value={d.stage}
                      onChange={(e) => setStage(d, e.target.value)}>
                      {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                    </select>
                    <button className="btn-ghost !px-2 !py-1 text-sm" title="Move forward"
                      onClick={() => move(d, 1)}>→</button>
                  </div>
                </article>
              ))}
              {deals.filter((d) => d.stage === stage.key).length === 0 && (
                <p className="text-xs text-slate-500">No deals here</p>
              )}
            </div>
          </section>
        ))}
      </div>
      <Pagination page={page} pages={pages} total={total} limit={LIMIT} onPage={setPage} />
    </Shell>
  );
}
