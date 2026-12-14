"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { api, inr } from "@/lib/api";

const STAGE_LABELS = { new: "New", talking: "Talking", quote_sent: "Quote sent", won: "Won 🎉", lost: "Lost" };
const EMOJI = { happy: "😀", okay: "😐", sad: "😞" };

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => { api("/dashboard").then(setData).catch((e) => setError(e.message)); }, []);

  async function toggleTask(task) {
    await api(`/tasks/${task.id}`, {
      method: "PATCH",
      body: JSON.stringify({ title: task.title, due_date: task.due_date,
        contact_id: task.contact_id, deal_id: task.deal_id,
        assignee_id: task.assignee_id, done: true }),
    });
    setData(await api("/dashboard"));
  }

  return (
    <Shell title="Today at a glance">
      {error && <p className="card text-red-700">{error}</p>}
      {!data && !error && <p className="text-slate-500">Loading…</p>}
      {data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Pipeline value" value={inr(data.pipeline_value)} href="/pipeline" />
            <Stat label="Won this month" value={inr(data.won_this_month)} href="/pipeline" />
            <Stat label="Unpaid invoices" value={inr(data.unpaid_invoice_total)} href="/invoices" />
            <Stat label="Contacts" value={data.contacts_count} href="/contacts" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card">
              <h2 className="mb-3 font-black">
                My follow-ups today
                {data.overdue_count > 0 && (
                  <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
                    {data.overdue_count} overdue
                  </span>
                )}
              </h2>
              {data.my_tasks.length === 0 && data.today_tasks.length === 0 && (
                <p className="text-sm text-slate-500">Nothing due today. Add a follow-up from the Follow-ups page.</p>
              )}
              <ul className="space-y-2">
                {(data.my_tasks.length ? data.my_tasks : data.today_tasks).map((t) => (
                  <li key={t.id} className="flex items-start gap-2 rounded-xl bg-violet-50 px-3 py-2">
                    <input type="checkbox" className="mt-1 h-5 w-5 accent-violet-700"
                      onChange={() => toggleTask(t)} />
                    <span className="flex-1">
                      <span className="font-semibold">{t.title}</span>
                      {t.contact_name && <span className="block text-xs text-slate-500">{t.contact_name}</span>}
                      {t.assignee_name && <span className="block text-xs text-slate-500">👤 {t.assignee_name}</span>}
                    </span>
                    <span className={`text-xs font-bold ${t.overdue ? "text-red-600" : "text-slate-500"}`}>
                      {t.overdue ? "Overdue · " : ""}{t.due_date}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card">
              <h2 className="mb-3 font-black">Pipeline</h2>
              <ul className="space-y-2">
                {Object.entries(data.pipeline_totals).map(([stage, total]) => (
                  <li key={stage} className="flex justify-between rounded-xl bg-violet-50 px-3 py-2">
                    <span className="font-semibold">{STAGE_LABELS[stage]}</span>
                    <span className="font-black">{inr(total)}</span>
                  </li>
                ))}
              </ul>
              <h2 className="mb-2 mt-5 font-black">Team</h2>
              <ul className="space-y-1 text-sm">
                {data.team_summary.map((m) => (
                  <li key={m.id} className="flex justify-between">
                    <span>{m.name} <span className="chip ml-1">{m.role}</span></span>
                    <span className="text-slate-500">{m.open_deals} open deals · {inr(m.open_deal_value)} · {m.open_tasks} tasks</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-black">Recent customer feedback</h2>
              <Link className="text-sm font-bold text-brand" href="/feedback">See all</Link>
            </div>
            {data.recent_feedback.length === 0 && (
              <p className="text-sm text-slate-500">No feedback yet — share your feedback link from Settings.</p>
            )}
            <ul className="space-y-2">
              {data.recent_feedback.map((f) => (
                <li key={f.id} className="rounded-xl bg-violet-50 px-3 py-2 text-sm">
                  <span className="mr-2 text-lg">{EMOJI[f.rating]}</span>
                  <span className="font-semibold">{f.name || "Customer"}</span>
                  {f.comment && <span className="text-slate-600"> — {f.comment}</span>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </Shell>
  );
}

function Stat({ label, value, href }) {
  return (
    <Link href={href} className="card block hover:border-violet-300">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">{value}</p>
    </Link>
  );
}
