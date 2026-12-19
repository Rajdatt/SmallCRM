"use client";
import { useState } from "react";
import { api } from "@/lib/api";

// On-demand AI morning brief card for the dashboard.
export default function AiBrief() {
  const [loading, setLoading] = useState(false);
  const [brief, setBrief] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const res = await api("/agents/morning-brief");
      setBrief(res.brief);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card mb-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-stone-900">✨ Morning brief</h2>
        <button type="button" className="btn-ghost !px-2.5 !py-1 text-xs" onClick={load} disabled={loading}>
          {loading ? "Thinking…" : brief ? "Refresh" : "Get brief"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
      {brief
        ? <p className="mt-2 whitespace-pre-wrap text-sm text-stone-700">{brief}</p>
        : !error && <p className="mt-2 text-sm text-slate-500">
            Follow-ups, stuck deals, unpaid amount and yesterday&apos;s feedback — in one short brief.
          </p>}
    </section>
  );
}
