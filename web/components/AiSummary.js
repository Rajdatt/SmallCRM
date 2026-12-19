"use client";
import { useState } from "react";
import { api } from "@/lib/api";

// On-demand AI lead summary card (button, not automatic, to save cost).
export default function AiSummary({ contactId }) {
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const res = await api("/agents/contact-summary", {
        method: "POST", body: JSON.stringify({ contact_id: contactId }),
      });
      setSummary(res.summary);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-stone-900">✨ AI summary</h3>
        <button type="button" className="btn-ghost !px-2.5 !py-1 text-xs" onClick={load} disabled={loading}>
          {loading ? "Thinking…" : summary ? "Refresh" : "Summarise"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
      {summary && <p className="mt-2 whitespace-pre-wrap text-sm text-stone-700">{summary}</p>}
      {!summary && !error && (
        <p className="mt-2 text-sm text-slate-500">Last talk, deal stage and next step — in 2-3 lines.</p>
      )}
    </section>
  );
}
