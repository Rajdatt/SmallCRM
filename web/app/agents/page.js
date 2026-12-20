"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import Slip, { PencilIcon } from "@/components/Slip";
import { api } from "@/lib/api";

const QUESTIONS = [
  "Which deals are stuck for 7+ days and need attention?",
  "Summarize all unpaid invoices and total overdue amount.",
  "What follow-ups are due today or overdue?",
  "How is customer feedback trending recently?",
];

// Where each agent's button lives in the app.
const AGENT_HOME = {
  copilot: { href: "/agents", page: "This page" },
  brief: { href: "/dashboard", page: "Home" },
  followup: { href: "/tasks", page: "Follow-ups" },
  summary: { href: "/contacts", page: "Contacts" },
  deal_coach: { href: "/pipeline", page: "Deals" },
  reminder: { href: "/invoices", page: "Invoices" },
  feedback_reply: { href: "/feedback", page: "Feedback" },
  pipeline_analyst: { href: "/agents", page: "This page" },
};

export default function AgentsHub() {
  const [status, setStatus] = useState(null);
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState("");
  const [analysis, setAnalysis] = useState("");
  const [busyCopilot, setBusyCopilot] = useState(false);
  const [busyAnalyst, setBusyAnalyst] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/agents/status")
      .then(setStatus)
      .catch((e) => { setError(e.message); setStatus({ configured: false, agents: [] }); });
  }, []);

  const ready = Boolean(status?.configured);
  const agents = status?.agents || [];

  async function askCopilot(qText) {
    const q = (qText ?? question).trim();
    if (!q) return;
    setBusyCopilot(true);
    setError("");
    try {
      const res = await api("/agents/copilot", {
        method: "POST",
        body: JSON.stringify({ question: q }),
      });
      setAsked(q);
      setAnswer(res.answer || "");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyCopilot(false);
    }
  }

  async function runAnalyst() {
    setBusyAnalyst(true);
    setError("");
    try {
      const res = await api("/agents/pipeline-analysis");
      setAnalysis(res.analysis || "");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAnalyst(false);
    }
  }

  return (
    <Shell title="AI agents">
      {status && !ready && (
        <p className="mb-5 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span className="font-semibold">AI is switched off.</span>{" "}
          Set <code className="!bg-amber-100 !text-amber-900">ANTHROPIC_API_KEY</code> on the API server to turn the agents on.
        </p>
      )}
      {error && <p role="alert" className="card mb-5 font-semibold text-rose-700">{error}</p>}

      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-12">
        {/* Ask a question */}
        <section className="lg:col-span-7">
          <h2 className="font-display text-xl font-bold text-stone-900">Ask about your business</h2>
          <p className="mt-0.5 max-w-[60ch] text-sm text-stone-600">
            The copilot reads your contacts, deals, follow-ups, invoices and feedback to answer.
            It can&apos;t change anything.
          </p>

          <form
            onSubmit={(e) => { e.preventDefault(); askCopilot(); }}
            className="mt-4 flex flex-col gap-2 sm:flex-row"
          >
            <label htmlFor="copilot-question" className="sr-only">Your question</label>
            <input
              id="copilot-question"
              className="input flex-1 !py-2.5 !text-base"
              placeholder="e.g. Who owes us money this week?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <button className="btn shrink-0 !py-2.5" disabled={busyCopilot || !ready}>
              {busyCopilot ? "Reading your books…" : "Ask"}
            </button>
          </form>

          {answer && (
            <Slip className="mt-4">
              <p className="font-semibold">{asked}</p>
              <p className="mt-1.5 max-w-[75ch] whitespace-pre-wrap leading-relaxed">{answer}</p>
            </Slip>
          )}

          <p className="mt-6 text-[13px] font-medium text-stone-600">Questions to start with</p>
          <ul className="mt-1 divide-y divide-stone-200 border-y border-stone-200">
            {QUESTIONS.map((q) => (
              <li key={q}>
                <button
                  type="button"
                  className="w-full py-2.5 text-left text-sm font-medium text-brand hover:bg-white hover:underline disabled:opacity-50"
                  disabled={busyCopilot}
                  onClick={() => { setQuestion(q); if (ready) askCopilot(q); }}
                >
                  {q}
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Pipeline check */}
        <section className="lg:col-span-5">
          <h2 className="font-display text-xl font-bold text-stone-900">Check the pipeline</h2>
          <p className="mt-0.5 text-sm text-stone-600">
            Finds bottlenecks, deals stuck for 7 days or more, and money at risk.
          </p>
          <button
            type="button"
            className="btn-draft mt-4 !px-3.5 !py-2 !text-sm"
            disabled={busyAnalyst || !ready}
            onClick={runAnalyst}
          >
            <PencilIcon className="h-4 w-4" />
            {busyAnalyst ? "Going through your deals…" : analysis ? "Check again" : "Check my pipeline"}
          </button>
          {analysis && (
            <Slip className="mt-4">
              <p className="whitespace-pre-wrap leading-relaxed">{analysis}</p>
            </Slip>
          )}
        </section>
      </div>

      {/* Who does what */}
      <section className="mt-10">
        <h2 className="font-display text-xl font-bold text-stone-900">Who does what</h2>
        <p className="mt-0.5 max-w-[60ch] text-sm text-stone-600">
          Every agent only writes drafts. Nothing is sent or changed until you do it yourself.
        </p>
        {status && agents.length === 0 ? (
          <p className="mt-4 text-sm text-stone-600">
            The list of agents didn&apos;t load. Reload the page to try again.
          </p>
        ) : (
          <div className="card mt-4 overflow-hidden !p-0">
            <table className="w-full text-left text-sm">
              <thead className="whitespace-nowrap border-b border-stone-200 text-xs font-semibold text-stone-500">
                <tr>
                  <th className="px-5 py-2.5">Agent</th>
                  <th className="hidden px-4 py-2.5 sm:table-cell">What it drafts</th>
                  <th className="px-5 py-2.5 text-right">Where to use it</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {agents.map((a) => {
                  const home = AGENT_HOME[a.id] || AGENT_HOME.copilot;
                  return (
                    <tr key={a.id}>
                      <td className="px-5 py-3 align-top">
                        <span className="font-semibold text-stone-900">{a.name}</span>
                        <span className="mt-0.5 block text-xs text-stone-600 sm:hidden">{a.role}</span>
                      </td>
                      <td className="hidden px-4 py-3 align-top text-stone-600 sm:table-cell">{a.role}</td>
                      <td className="px-5 py-3 text-right align-top">
                        {home.href === "/agents" ? (
                          <span className="text-stone-500">{home.page}</span>
                        ) : (
                          <Link href={home.href} className="font-semibold text-brand hover:underline">{home.page}</Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!status && [0, 1, 2].map((i) => (
                  <tr key={i}><td colSpan={3} className="px-5 py-3"><span className="block h-4 w-1/2 animate-pulse rounded bg-stone-100" /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Shell>
  );
}
