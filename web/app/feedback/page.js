"use client";
import { useCallback, useEffect, useState } from "react";
import Pagination from "@/components/Pagination";
import Shell from "@/components/Shell";
import { api, getWorkspace, waLink } from "@/lib/api";

const EMOJI = { happy: "😀", okay: "😐", sad: "😞" };
const LIMIT = 24;

export default function Feedback() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const workspace = typeof window !== "undefined" ? getWorkspace() : null;
  const link = workspace && typeof window !== "undefined"
    ? `${window.location.origin}/f/${workspace.slug}` : "";

  const load = useCallback(async () => {
    setData(await api(`/feedback?page=${page}&limit=${LIMIT}`));
  }, [page]);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  return (
    <Shell title="Customer feedback">
      {error && <p className="card mb-3 font-semibold text-red-700">{error}</p>}
      <section className="card mb-4">
        <h2 className="font-black">Your feedback link 💬</h2>
        <p className="mt-1 text-sm text-slate-600">
          Share this on WhatsApp, print it on your bill, or put it in your shop.
          Customers tap one emoji — no long survey.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input className="input flex-1" readOnly value={link} />
          <button className="btn" onClick={() => { navigator.clipboard.writeText(link); setCopied(true); }}>
            {copied ? "Copied ✅" : "Copy link"}
          </button>
          <a className="btn-ghost" href={link} target="_blank" rel="noreferrer">Open</a>
        </div>
      </section>

      {data && (
        <>
          <div className="mb-4 grid grid-cols-3 gap-3">
            {Object.entries(data.counts).map(([rating, count]) => (
              <div key={rating} className="card text-center">
                <p className="text-3xl">{EMOJI[rating]}</p>
                <p className="text-xl font-black">{count}</p>
                <p className="text-xs font-bold uppercase text-slate-500">{rating}</p>
              </div>
            ))}
          </div>
          {data.items.length === 0 && <p className="card text-slate-500">No feedback yet. Share your link above.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {data.items.map((f) => (
              <div key={f.id} className="card min-w-0 break-words">
                <p className="text-2xl">{EMOJI[f.rating]}</p>
                {f.comment && <p className="mt-1 font-semibold">“{f.comment}”</p>}
                <p className="mt-1 text-sm text-slate-500">
                  {f.name || "Customer"}{f.phone ? ` · ${f.phone}` : ""} ·{" "}
                  {new Date(f.created_at).toLocaleString("en-IN")}
                </p>
                {waLink(f.phone) && (
                  <a className="mt-2 inline-flex rounded-xl bg-green-600 px-3 py-1.5 text-sm font-bold text-white"
                    href={waLink(f.phone)} target="_blank" rel="noreferrer">💬 Reply on WhatsApp</a>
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
