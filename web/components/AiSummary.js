"use client";
import { useState } from "react";
import Slip, { PencilIcon } from "@/components/Slip";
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
    <section>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold text-stone-900">Where things stand</h3>
          {!summary && !error && (
            <p className="text-sm text-stone-600">Last talk, deal stage and next step, in two or three lines.</p>
          )}
        </div>
        <button type="button" className="btn-draft" onClick={load} disabled={loading}>
          <PencilIcon />
          {loading ? "Writing…" : summary ? "Write it again" : "Summarise this contact"}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-rose-700">{error}</p>}
      {summary && (
        <Slip className="mt-3">
          <p className="max-w-[75ch] whitespace-pre-wrap leading-relaxed">{summary}</p>
        </Slip>
      )}
    </section>
  );
}
