"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Pagination from "@/components/Pagination";
import Shell, { AssigneeFilter, assigneeQuery, loadMembers } from "@/components/Shell";
import { api, downloadCsv, waLink } from "@/lib/api";

const EMPTY = { name: "", phone: "", email: "", company: "", tags: "", source: "", notes: "", assignee_id: "" };
const LIMIT = 24;

export default function Contacts() {
  const [contacts, setContacts] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [members, setMembers] = useState([]);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [view, setView] = useState("cards");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(q);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
      if (debouncedQ) params.set("q", debouncedQ);
      const aq = assigneeQuery(filter);
      if (aq) aq.split("=").forEach((v, i, a) => i === 0 && params.set(a[0], a[1]));
      const res = await api(`/contacts?${params}`);
      setContacts(res.items || []);
      setTotal(res.total || 0);
      setPages(res.pages || 1);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedQ, filter]);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);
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
      {message && <p role="status" className="card mb-3 font-semibold text-emerald-700">{message}</p>}
      {error && <p role="alert" className="card mb-3 font-semibold text-rose-700">{error}</p>}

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

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <input className="input w-full sm:w-auto sm:flex-1" placeholder="Search name, phone, email or company…"
          value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2">
          <AssigneeFilter members={members} value={filter} onChange={(v) => { setFilter(v); setPage(1); }} />
          <label className="btn-ghost cursor-pointer text-sm">
            ⬆ Import CSV
            <input type="file" accept=".csv" className="hidden" onChange={importCsv} />
          </label>
          <button className="btn-ghost text-sm" onClick={() => downloadCsv("/export/contacts.csv", "contacts.csv")}>
            ⬇ Export CSV
          </button>
        </div>
      </div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
        <p>Import tip: save your Excel sheet as CSV first. Columns like Name, Mobile, Company are matched automatically.</p>
        <div className="flex items-center gap-3">
          {total > 0 && <p className="font-semibold tabular-nums text-stone-700">{total.toLocaleString("en-IN")} total contacts</p>}
          <div className="flex gap-1 rounded-md bg-stone-200/70 p-1">
            <button
              type="button"
              onClick={() => setView("cards")}
              className={`rounded px-2.5 py-0.5 text-xs font-semibold ${view === "cards" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"}`}
            >
              Cards
            </button>
            <button
              type="button"
              onClick={() => setView("table")}
              className={`rounded px-2.5 py-0.5 text-xs font-semibold ${view === "table" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"}`}
            >
              Table
            </button>
          </div>
        </div>
      </div>

      {!loading && contacts.length === 0 && <p className="card text-stone-500">No contacts found. Add one, or import your Excel sheet as CSV.</p>}

      {view === "table" && contacts.length > 0 && (
        <div className="card overflow-hidden !p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="whitespace-nowrap border-b border-stone-200 text-xs font-semibold text-stone-500">
                <tr>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3 hidden md:table-cell">Email</th>
                  <th className="px-4 py-3 hidden sm:table-cell">Tags</th>
                  <th className="px-4 py-3 hidden lg:table-cell">Assignee</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {contacts.map((c) => (
                  <tr key={c.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3">
                      <Link href={`/contacts/${c.id}`} className="font-semibold text-stone-900 hover:text-brand">{c.name}</Link>
                      {c.company && <p className="text-xs text-stone-500">{c.company}</p>}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-stone-700">{c.phone || "—"}</td>
                    <td className="px-4 py-3 hidden md:table-cell text-stone-600">{c.email || "—"}</td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {c.tags && c.tags.split(",").filter((t) => t.trim()).map((t, idx) => (
                          <span key={`${t}-${idx}`} className="chip">{t.trim()}</span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-stone-600">{c.assignee_name || "—"}</td>
                    <td className="px-4 py-3 text-right">
                      {waLink(c.phone) && (
                        <a className="inline-flex rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                          href={waLink(c.phone)} target="_blank" rel="noreferrer">WhatsApp</a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === "cards" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {contacts.map((c) => {
            const initials = (c.name || "C").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
            return (
              <div key={c.id} className="card min-w-0 break-words">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 font-display text-sm font-bold text-brand">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/contacts/${c.id}`} className="block truncate font-display text-lg font-bold leading-tight text-stone-900 hover:text-brand">{c.name}</Link>
                    {c.company && <p className="truncate text-xs font-medium text-stone-500">{c.company}</p>}
                  </div>
                </div>
                {c.phone && <p className="mt-2.5 text-sm tabular-nums text-stone-700">📞 {c.phone}</p>}
                {c.email && <p className="truncate text-sm text-stone-600">✉️ {c.email}</p>}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {c.tags && c.tags.split(",").filter((t) => t.trim()).map((t, idx) => <span key={`${t}-${idx}`} className="chip">{t.trim()}</span>)}
                  {c.assignee_name && <span className="inline-flex items-center px-1 py-0.5 text-xs font-medium text-stone-600">👤 {c.assignee_name}</span>}
                </div>
                {waLink(c.phone) && (
                  <a className="mt-3 inline-flex rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    href={waLink(c.phone)} target="_blank" rel="noreferrer">💬 WhatsApp</a>
                )}
              </div>
            );
          })}
        </div>
      )}
      <Pagination page={page} pages={pages} total={total} limit={LIMIT} onPage={setPage} />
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
