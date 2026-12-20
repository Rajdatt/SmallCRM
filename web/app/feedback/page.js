"use client";
import { useCallback, useEffect, useState } from "react";
import Pagination from "@/components/Pagination";
import Shell from "@/components/Shell";
import Slip, { PencilIcon } from "@/components/Slip";
import { api, getWorkspace, waLink } from "@/lib/api";

const EMOJI = { happy: "😀", okay: "😐", sad: "😞" };
const LIMIT = 24;

export default function Feedback() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [replies, setReplies] = useState({});
  const [replyingId, setReplyingId] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const workspace = typeof window !== "undefined" ? getWorkspace() : null;
  const link = workspace && typeof window !== "undefined"
    ? `${window.location.origin}/f/${workspace.slug}` : "";

  const load = useCallback(async () => {
    setData(await api(`/feedback?page=${page}&limit=${LIMIT}`));
  }, [page]);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  async function draftReply(f) {
    setReplyingId(f.id);
    setError("");
    try {
      const res = await api("/agents/feedback-reply", {
        method: "POST",
        body: JSON.stringify({ feedback_id: f.id }),
      });
      setReplies((prev) => ({ ...prev, [f.id]: res }));
    } catch (err) {
      setError(err.message);
    } finally {
      setReplyingId(null);
    }
  }

  return (
    <Shell title="Customer feedback">
      {error && <p role="alert" className="card mb-3 font-semibold text-rose-700">{error}</p>}
      <section className="card mb-4">
        <h2 className="font-display text-lg font-bold text-stone-900">Your feedback link</h2>
        <p className="mt-1 max-w-[65ch] text-sm text-stone-600">
          Share this on WhatsApp, print it on your bill, or put it in your shop.
          Customers tap one emoji — no long survey.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input className="input flex-1" readOnly value={link} />
          <button className="btn" onClick={() => { navigator.clipboard.writeText(link); setCopied(true); }}>
            {copied ? "Copied" : "Copy link"}
          </button>
          <a className="btn-ghost" href={link} target="_blank" rel="noreferrer">Open</a>
        </div>
      </section>

      {data && (
        <>
          <div className="card mb-4 grid grid-cols-3 divide-x divide-stone-200 !p-0">
            {Object.entries(data.counts).map(([rating, count]) => (
              <div key={rating} className="flex items-center justify-center gap-3 px-3 py-4">
                <span className="text-3xl leading-none">{EMOJI[rating]}</span>
                <span>
                  <span className="block font-display text-2xl font-bold leading-none tabular-nums text-stone-900">{count}</span>
                  <span className="block text-xs font-medium capitalize text-stone-600">{rating}</span>
                </span>
              </div>
            ))}
          </div>
          {data.items.length === 0 && <p className="card text-stone-600">No feedback yet. Share the link above with a customer to get the first one.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {data.items.map((f) => (
              <div key={f.id} className="card min-w-0 break-words">
                <p className="text-2xl">{EMOJI[f.rating]}</p>
                {f.comment && <p className="mt-1 font-semibold text-stone-900">“{f.comment}”</p>}
                <p className="mt-1 text-sm text-stone-600">
                  {f.name || "Customer"}{f.phone ? ` · ${f.phone}` : ""} ·{" "}
                  {new Date(f.created_at).toLocaleString("en-IN")}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {waLink(f.phone) && (
                    <a className="inline-flex rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      href={waLink(f.phone)} target="_blank" rel="noreferrer">💬 Reply on WhatsApp</a>
                  )}
                  <button
                    type="button"
                    className="btn-draft !py-1.5"
                    disabled={replyingId === f.id}
                    onClick={() => draftReply(f)}
                  >
                    <PencilIcon />
                    {replyingId === f.id ? "Writing…" : replies[f.id] ? "Draft another reply" : "Draft a reply"}
                  </button>
                </div>
                {replies[f.id] && (
                  <Slip className="mt-3">
                    <p className="whitespace-pre-wrap">{replies[f.id].whatsapp}</p>
                    {replies[f.id].suggested_action && (
                      <p className="mt-2 border-t border-dashed border-slip-edge pt-2">
                        <span className="font-semibold">Also worth doing:</span> {replies[f.id].suggested_action}
                      </p>
                    )}
                    <p className="slip-note mt-2">Draft only. Nothing is sent until you send it.</p>
                  </Slip>
                )}
              </div>
            ))}
          </div>
          <Pagination page={data.page || page} pages={data.pages || 1} total={data.total || 0} limit={LIMIT} onPage={setPage} />
        </>
      )}
    </Shell>
  );
}
