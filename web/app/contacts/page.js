"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell, { AssigneeFilter, assigneeQuery, loadMembers } from "@/components/Shell";
import { api, downloadCsv, waLink } from "@/lib/api";

const EMPTY = { name: "", phone: "", email: "", company: "", tags: "", source: "", notes: "", assignee_id: "" };

export default function Contacts() {
  const [contacts, setContacts] = useState([]);
  const [members, setMembers] = useState([]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    const aq = assigneeQuery(filter);
    if (aq) aq.split("=").forEach((v, i, a) => i === 0 && params.set(a[0], a[1]));
    setContacts(await api(`/contacts?${params}`));
  }
  useEffect(() => { load().catch((e) => setError(e.message)); }, [q, filter]);
  useEffect(() => { loadMembers(api).then(setMembers); }, []);

  async function add(e) {
    e.preventDefault(); setError("");
    try {
      await api("/contacts", { method: "POST", body: JSON.stringify({
        ...form, assignee_id: form.assignee_id ? Number(form.assignee_id) : null }) });
      setForm(EMPTY); setShowForm(false); load();
    } catch (err) { setError(err.message); }
  }

  async function importCsv(e) {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData(); fd.append("file", file);
    try {
      const r = await api("/import/contacts", { method: "POST", body: fd });
      setMessage(`Imported ${r.imported} contacts${r.skipped ? `, skipped ${r.skipped} empty rows` : ""} ✅`);
      load();
    } catch (err) { setError(err.message); }
    e.target.value = "";
  }

  return (
    <Shell title="Contacts" action={
      <button className="btn" onClick={() => setShowForm(!showForm)}>+ Add contact</button>
    }>
      {message && <p className="card mb-3 font-semibold text-green-700">{message}</p>}
      {error && <p className="card mb-3 font-semibold text-red-700">{error}</p>}

      {showForm && (
        <form onSubmit={add} className="card mb-4 grid gap-3 sm:grid-cols-2">
          <Field label="Name *" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
          <Field label="Phone / WhatsApp" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
          <Field label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
          <Field label="Company" value={form.company} onChange={(v) => setForm({ ...form, company: v })} />
          <Field label="Tags (comma separated)" value={form.tags} onChange={(v) => setForm({ ...form, tags: v })} />
          <Field label="Source" placeholder="walk-in, Instagram, referral…" value={form.source}
            onChange={(v) => setForm({ ...form, source: v })} />
          <div>
            <label className="label">Assigned to</label>
            <select className="input" value={form.assignee_id}
              onChange={(e) => setForm({ ...form, assignee_id: e.target.value })}>
              <option value="">Nobody</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <Field label="Notes" value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} />
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn">Save contact</button>
            <button type="button" className="btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input className="input !w-auto flex-1" placeholder="Search name, phone or company…"
          value={q} onChange={(e) => setQ(e.target.value)} />
        <AssigneeFilter members={members} value={filter} onChange={setFilter} />
        <label className="btn-ghost cursor-pointer">
          ⬆ Import CSV
          <input type="file" accept=".csv" className="hidden" onChange={importCsv} />
        </label>
        <button className="btn-ghost" onClick={() => downloadCsv("/export/contacts.csv", "contacts.csv")}>
          ⬇ Export CSV
        </button>
      </div>
      <p className="mb-3 text-xs text-slate-500">
        Import tip: save your Excel sheet as CSV first. Columns like Name, Mobile, Company are matched automatically.
      </p>

      {contacts.length === 0 && <p className="card text-slate-500">No contacts yet. Add one, or import your Excel sheet as CSV.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {contacts.map((c) => (
          <div key={c.id} className="card">
            <Link href={`/contacts/${c.id}`} className="text-lg font-black text-slate-900 hover:text-brand">{c.name}</Link>
            {c.company && <p className="text-sm text-slate-500">{c.company}</p>}
            {c.phone && <p className="mt-1 text-sm">📞 {c.phone}</p>}
            {c.email && <p className="text-sm text-slate-600">✉️ {c.email}</p>}
            <div className="mt-2 flex flex-wrap gap-1">
              {c.tags && c.tags.split(",").map((t) => <span key={t} className="chip">{t.trim()}</span>)}
              {c.assignee_name && <span className="chip !bg-amber-100 !text-amber-800">👤 {c.assignee_name}</span>}
            </div>
            {waLink(c.phone) && (
              <a className="mt-3 inline-flex rounded-xl bg-green-600 px-3 py-1.5 text-sm font-bold text-white"
                href={waLink(c.phone)} target="_blank" rel="noreferrer">💬 WhatsApp</a>
            )}
          </div>
        ))}
      </div>
    </Shell>
  );
}

function Field({ label, value, onChange, type = "text", required, placeholder }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input className="input" type={type} required={required} placeholder={placeholder}
        value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
