"use client";
import { useEffect, useState } from "react";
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

export default function Pipeline() {
  const [deals, setDeals] = useState([]);
  const [totals, setTotals] = useState({});
  const [contacts, setContacts] = useState([]);
  const [members, setMembers] = useState([]);
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const aq = assigneeQuery(filter);
    const data = await api(`/deals${aq ? `?${aq}` : ""}`);
    setDeals(data.deals); setTotals(data.totals);
  }
  useEffect(() => { load().catch((e) => setError(e.message)); }, [filter]);
  useEffect(() => {
    api("/contacts").then(setContacts).catch(() => {});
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
            <select className="input" value={form.contact_id}
              onChange={(e) => setForm({ ...form, contact_id: e.target.value })}>
              <option value="">No contact</option>
              {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` · ${c.company}` : ""}</option>)}
            </select></div>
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

      <div className="mb-4 flex items-center gap-2">
        <span className="text-sm font-semibold text-slate-600">Show:</span>
        <AssigneeFilter members={members} value={filter} onChange={setFilter} />
      </div>

      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
        {STAGES.map((stage) => (
          <section key={stage.key} className="rounded-2xl bg-violet-100/60 p-3">
            <h2 className="mb-1 font-black">{stage.label}</h2>
            <p className="mb-3 text-sm font-bold text-brand">{inr(totals[stage.key])}</p>
            <div className="space-y-2">
              {deals.filter((d) => d.stage === stage.key).map((d) => (
                <article key={d.id} className="card !p-3">
                  <p className="font-bold leading-snug">{d.title}</p>
                  {d.contact_name && <p className="text-xs text-slate-500">{d.contact_name}</p>}
                  <p className="mt-1 font-black">{inr(d.value)}</p>
                  {d.expected_close && <p className="text-xs text-slate-500">Close by {d.expected_close}</p>}
                  {d.assignee_name && <span className="chip mt-1 !bg-amber-100 !text-amber-800">👤 {d.assignee_name}</span>}
                  <div className="mt-2 flex items-center gap-1">
                    <button className="btn-ghost !px-2 !py-1 text-sm" title="Move back"
                      onClick={() => move(d, -1)}>←</button>
                    <select className="input !w-auto flex-1 !px-2 !py-1 text-sm" value={d.stage}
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
    </Shell>
  );
}
