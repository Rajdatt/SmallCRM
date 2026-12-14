"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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

  if (!contact) return <Shell title="Contact">{error || "Loading…"}</Shell>;

  return (
    <Shell title={contact.name} action={
      <div className="flex gap-2">
        {waLink(contact.phone) && (
          <a className="btn !bg-green-600" href={waLink(contact.phone)} target="_blank" rel="noreferrer">💬 WhatsApp</a>
        )}
        <button className="btn-ghost !text-red-600" onClick={remove}>Delete</button>
      </div>
    }>
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card space-y-2">
          {contact.company && <p>🏢 {contact.company}</p>}
          {contact.phone && <p>📞 {contact.phone}</p>}
          {contact.email && <p>✉️ {contact.email}</p>}
          {contact.source && <p className="text-sm text-slate-500">Source: {contact.source}</p>}
          {contact.tags && <p className="flex flex-wrap gap-1">
            {contact.tags.split(",").map((t) => <span key={t} className="chip">{t.trim()}</span>)}
          </p>}
          {contact.notes && <p className="rounded-xl bg-violet-50 p-3 text-sm">{contact.notes}</p>}
          <div>
            <label className="label">Assigned to</label>
            <select className="input" value={contact.assignee_id || ""} onChange={(e) => assign(e.target.value)}>
              <option value="">Nobody</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          {contact.deals.length > 0 && (
            <div>
              <h3 className="mb-1 mt-3 font-black">Deals</h3>
              {contact.deals.map((d) => (
                <p key={d.id} className="flex justify-between text-sm">
                  <span>{d.title}</span><span className="font-bold">{inr(d.value)}</span>
                </p>
              ))}
            </div>
          )}
          <Link className="inline-block pt-2 text-sm font-bold text-brand" href="/invoices/new">🧾 Make an invoice</Link>
        </section>

        <section className="card lg:col-span-2">
          <h2 className="mb-3 font-black">Activity</h2>
          <form onSubmit={addActivity} className="mb-4 flex flex-wrap gap-2">
            <select className="input !w-auto" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="note">📝 Note</option>
              <option value="call">📞 Call log</option>
            </select>
            <input className="input flex-1" required placeholder="What happened? e.g. Called, wants quote by Friday"
              value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn">Add</button>
          </form>
          {contact.activities.length === 0 && <p className="text-sm text-slate-500">No activity yet.</p>}
          <ul className="space-y-3">
            {contact.activities.map((a) => (
              <li key={a.id} className="border-l-4 border-violet-300 pl-3">
                <p className="text-sm">{a.kind === "call" ? "📞" : "📝"} {a.body}</p>
                <p className="text-xs text-slate-500">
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
