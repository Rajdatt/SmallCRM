"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import AiBrief from "@/components/AiBrief";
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
      body: JSON.stringify({
        title: task.title, due_date: task.due_date,
        contact_id: task.contact_id, deal_id: task.deal_id,
        assignee_id: task.assignee_id, done: true,
      }),
    });
    setData(await api("/dashboard"));
  }

  const tasksToShow = data ? (data.my_tasks.length ? data.my_tasks : data.today_tasks) : [];

  return (
    <Shell
      title="Home"
      action={<Link href="/pipeline" className="btn">+ New deal</Link>}
    >
      {error && <p className="card mb-4 font-semibold text-rose-700">{error}</p>}
      <AiBrief />
      {!data && !error && (
        <div className="card h-24 animate-pulse bg-stone-100" />
      )}

      {data && (
        <div className="space-y-6">
          {/* The totals line: four figures across one page, ruled apart. */}
          <div className="card grid overflow-hidden !p-0 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Open deals are worth" value={inr(data.pipeline_value)} href="/pipeline" />
            <Stat label="Won this month" value={inr(data.won_this_month)} tone="won" href="/pipeline" />
            <Stat
              label={data.unpaid_invoice_total > 0 ? "Customers still owe" : "Nothing is owed"}
              value={inr(data.unpaid_invoice_total)}
              tone={data.unpaid_invoice_total > 0 ? "due" : undefined}
              href="/invoices"
            />
            <Stat label="Contacts" value={Number(data.contacts_count || 0).toLocaleString("en-IN")} href="/contacts" />
          </div>

          {/* Main Asymmetric Grid */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left 7 columns */}
            <div className="min-w-0 space-y-6 lg:col-span-7">
              <section className="card">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-stone-900">Follow-ups due</h2>
                    {data.overdue_count > 0 && (
                      <span className="stamp text-rose-700">
                        {data.overdue_count} overdue
                      </span>
                    )}
                  </div>
                  <Link href="/tasks" className="text-xs font-semibold text-brand hover:underline">All follow-ups</Link>
                </div>

                {tasksToShow.length === 0 ? (
                  <p className="text-sm text-stone-600">
                    Nothing is due today. <Link href="/tasks" className="font-semibold text-brand hover:underline">Add a follow-up</Link>
                  </p>
                ) : (
                  <ul className="divide-y divide-stone-100">
                    {tasksToShow.map((t) => (
                      <li key={t.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 rounded border-stone-300 accent-brand"
                          onChange={() => toggleTask(t)}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-stone-900">{t.title}</p>
                          <p className="mt-0.5 text-xs text-stone-500">
                            {[t.contact_name, t.assignee_name ? `👤 ${t.assignee_name}` : ""].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <span className={`shrink-0 text-xs font-semibold tabular-nums ${
                          t.overdue ? "text-rose-700" : "text-stone-600"
                        }`}>
                          {t.overdue ? `Overdue since ${t.due_date}` : "Today"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="card overflow-hidden !p-0">
                <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
                  <h2 className="font-display text-lg font-bold text-stone-900">Who is handling what</h2>
                  <Link href="/settings" className="text-xs font-semibold text-brand hover:underline">Manage team</Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="whitespace-nowrap border-b border-stone-200 text-xs font-semibold text-stone-500">
                      <tr>
                        <th className="px-5 py-2.5">Team member</th>
                        <th className="px-4 py-2.5 text-right">Deals</th>
                        <th className="px-4 py-2.5 text-right">Follow-ups</th>
                        <th className="px-5 py-2.5 text-right">Open deal value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {data.team_summary.map((m) => (
                        <tr key={m.id} className="hover:bg-stone-50/70">
                          <td className="px-5 py-3">
                            <span className="font-semibold text-stone-900">{m.name}</span>
                            <span className="chip ml-2 capitalize">{m.role}</span>
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-stone-700">{m.open_deals}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-stone-700">{m.open_tasks}</td>
                          <td className="px-5 py-3 text-right font-semibold tabular-nums text-stone-900">{inr(m.open_deal_value)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            {/* Right 5 columns */}
            <div className="min-w-0 space-y-6 lg:col-span-5">
              <section className="card">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-stone-900">Deals by stage</h2>
                  <Link href="/pipeline" className="text-xs font-semibold text-brand hover:underline">Open the board</Link>
                </div>
                <ul className="space-y-3">
                  {(() => {
                    const maxStage = Math.max(1, ...Object.values(data.pipeline_totals || {}));
                    return Object.entries(data.pipeline_totals).map(([stage, total]) => (
                      <li key={stage} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-stone-700">{STAGE_LABELS[stage]}</span>
                          <span className="font-display font-bold tabular-nums text-stone-900">{inr(total)}</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-sm bg-stone-100">
                          <div
                            className={`h-full rounded-sm ${stage === "won" ? "bg-emerald-600" : stage === "lost" ? "bg-stone-400" : "bg-brand"}`}
                            style={{ width: `${Math.min(100, Math.round((total / maxStage) * 100))}%` }}
                          />
                        </div>
                      </li>
                    ));
                  })()}
                </ul>
              </section>

              <section className="card">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-stone-900">Latest feedback</h2>
                  <Link className="text-xs font-semibold text-brand hover:underline" href="/feedback">All feedback</Link>
                </div>
                {data.recent_feedback.length === 0 ? (
                  <p className="text-sm text-stone-500">No feedback yet — share your feedback link from Settings.</p>
                ) : (
                  <ul className="divide-y divide-stone-100">
                    {data.recent_feedback.map((f) => (
                      <li key={f.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0 text-sm">
                        <span className="text-xl leading-none">{EMOJI[f.rating]}</span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-stone-900">{f.name || "Customer"}</p>
                          {f.comment && <p className="mt-0.5 text-stone-600">“{f.comment}”</p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </Shell>
  );
}

const STAT_TONES = { won: "text-emerald-700", due: "text-khata" };

function Stat({ label, value, tone, href }) {
  return (
    <Link
      href={href}
      className="-mb-px -mr-px block border-b border-r border-stone-200 px-5 py-4 transition-colors hover:bg-stone-50"
    >
      <p className="text-[13px] font-medium text-stone-600">{label}</p>
      <p className={`mt-0.5 font-display text-[2rem] font-bold leading-tight tabular-nums ${STAT_TONES[tone] || "text-stone-900"}`}>
        {value}
      </p>
    </Link>
  );
}
