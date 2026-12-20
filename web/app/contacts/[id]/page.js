"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AiDraft from "@/components/AiDraft";
import AiSummary from "@/components/AiSummary";
import Shell, { loadMembers } from "@/components/Shell";
import { api, inr, waLink } from "@/lib/api";

export default function ContactDetail() {
  const { id } = useParams();
  const router = useRouter();
  const [contact, setContact] = useState(null);
  const [members, setMembers] = useState([]);
  const [note, setNote] = useState("");
  const [kind, setKind] = useState("note");
  const [error, setError] = useState("");

  async function load() { setContact(await api(`/contacts/${id}`)); }
  useEffect(() => { load().catch((e) => setError(e.message)); loadMembers(api).then(setMembers); }, [id]);

  async function addActivity(e) {
    e.preventDefault();
    await api(`/contacts/${id}/activities`, { method: "POST", body: JSON.stringify({ kind, body: note }) });
    setNote(""); load();
  }

  async function assign(assigneeId) {
    const { activities, deals, created_at, assignee_name, ...fields } = contact;
    await api(`/contacts/${id}`, { method: "PATCH", body: JSON.stringify({
      ...fields, assignee_id: assigneeId ? Number(assigneeId) : null }) });
    load();
  }

  async function remove() {
    if (!confirm(`Delete ${contact.name}?`)) return;
    await api(`/contacts/${id}`, { method: "DELETE" });
    router.replace("/contacts");
  }

  if (!contact) return <Shell title="Contact">{error || <p className="text-sm text-stone-500">Loading contact…</p>}</Shell>;

  const initials = (contact.name || "C").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <Shell title={contact.name} action={
      <div className="flex flex-wrap gap-2">
        <Link className="btn-ghost" href="/contacts">← Back</Link>
        {waLink(contact.phone) && (
          <a className="btn !bg-emerald-700 hover:!bg-emerald-800" href={waLink(contact.phone)} target="_blank" rel="noreferrer">
            💬 WhatsApp
          </a>
        )}
        <button className="btn-ghost !border-rose-200 !text-rose-700 hover:!bg-rose-50" onClick={remove}>Delete</button>
      </div>
    }>
      <div className="mb-6 space-y-3">
        <AiSummary contactId={contact.id} />
        <div className="flex flex-wrap items-start gap-2">
          <AiDraft endpoint="/agents/followup-draft" payload={{ contact_id: contact.id }} phone={contact.phone}
            label="Draft a follow-up message" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="card space-y-4 lg:col-span-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-violet-100 font-display text-base font-bold text-brand">
              {initials}
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg font-bold text-stone-900">{contact.name}</h2>
              {contact.company && <p className="truncate text-sm text-stone-500">{contact.company}</p>}
            </div>
          </div>

          <div className="space-y-2 border-t border-stone-100 pt-3 text-sm text-stone-700">
            {contact.phone && <p className="tabular-nums">📞 {contact.phone}</p>}
            {contact.email && <p className="truncate">✉️ {contact.email}</p>}
            {contact.source && <p className="text-xs text-stone-500">Source: <span className="font-medium text-stone-700">{contact.source}</span></p>}
          </div>

          {contact.tags && (
            <div className="flex flex-wrap gap-1.5">
              {contact.tags.split(",").filter((t) => t.trim()).map((t, i) => (
                <span key={`${t}-${i}`} className="chip">{t.trim()}</span>
              ))}
            </div>
          )}

          {contact.notes && (
            <p className="rounded-xl border border-stone-200 bg-canvas p-3 text-sm text-stone-700">{contact.notes}</p>
          )}

          <div>
            <label className="label">Assigned to</label>
            <select className="input" value={contact.assignee_id || ""} onChange={(e) => assign(e.target.value)}>
              <option value="">Nobody</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>

          {contact.deals.length > 0 && (
            <div className="border-t border-stone-100 pt-3">
              <h3 className="mb-2 font-display text-sm font-bold text-stone-900">Deals</h3>
              <ul className="space-y-2">
                {contact.deals.map((d) => (
                  <li key={d.id} className="flex items-center justify-between rounded-lg bg-canvas px-3 py-2 text-sm">
                    <span className="truncate font-medium text-stone-800">{d.title}</span>
                    <span className="ml-2 shrink-0 font-bold tabular-nums text-stone-900">{inr(d.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="border-t border-stone-100 pt-3">
            <Link className="btn-ghost w-full text-center" href="/invoices/new">🧾 Create invoice</Link>
          </div>
        </section>

        <section className="card lg:col-span-8">
          <h2 className="mb-4 font-display text-lg font-bold text-stone-900">Activity</h2>
          <form onSubmit={addActivity} className="mb-6 flex flex-col gap-2 sm:flex-row">
            <select className="input sm:!w-36" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="note">📝 Note</option>
              <option value="call">📞 Call log</option>
            </select>
            <input className="input flex-1" required placeholder="What happened? e.g. Called, wants quote by Friday"
              value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn shrink-0">Add</button>
          </form>

          {contact.activities.length === 0 && (
            <p className="text-sm text-stone-600">
              Nothing logged yet. Add the first note or call above.
            </p>
          )}
          <ul className="space-y-4">
            {contact.activities.map((a) => (
              <li key={a.id} className="relative border-l-2 border-stone-200 pl-4">
                <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-brand" />
                <p className="text-sm font-medium text-stone-900">{a.kind === "call" ? "📞" : "📝"} {a.body}</p>
                <p className="mt-0.5 text-xs text-stone-500">
                  {a.created_by} · {new Date(a.created_at).toLocaleString("en-IN")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Shell>
  );
}
