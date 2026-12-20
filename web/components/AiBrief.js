"use client";
import { useState } from "react";
import Slip, { PencilIcon } from "@/components/Slip";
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
    <section className="mb-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold text-stone-900">Morning brief</h2>
          {!brief && !error && (
            <p className="text-sm text-stone-600">
              Follow-ups, stuck deals, unpaid amount and yesterday&apos;s feedback, in one short note.
            </p>
          )}
        </div>
        <button type="button" className="btn-draft" onClick={load} disabled={loading}>
          <PencilIcon />
          {loading ? "Writing…" : brief ? "Write it again" : "Write today's brief"}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-rose-700">{error}</p>}
      {brief && (
        <Slip className="mt-3">
          <p className="max-w-[75ch] whitespace-pre-wrap leading-relaxed">{brief}</p>
        </Slip>
      )}
    </section>
  );
}
