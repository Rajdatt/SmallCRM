"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AiDraft from "@/components/AiDraft";
import Pagination from "@/components/Pagination";
import Shell from "@/components/Shell";
import { api, inr } from "@/lib/api";

const LIMIT = 24;

export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [unpaid, setUnpaid] = useState(0);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (statusFilter) params.set("status", statusFilter);
    const res = await api(`/invoices?${params}`);
    setInvoices(res.items || []);
    setUnpaid(res.unpaid_total || 0);
    setTotal(res.total || 0);
    setPages(res.pages || 1);
  }, [page, statusFilter]);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  async function toggleStatus(inv) {
    await api(`/invoices/${inv.id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: inv.status === "paid" ? "unpaid" : "paid" }),
    });
    load();
  }

  return (
    <Shell title="Invoices" action={<Link className="btn" href="/invoices/new">+ New invoice</Link>}>
      {error && <p role="alert" className="card mb-3 font-semibold text-rose-700">{error}</p>}
      <div className="card mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-stone-600">
          Customers still owe
          <span className={`block font-display text-[2rem] font-bold leading-tight tabular-nums ${unpaid > 0 ? "text-khata" : "text-stone-900"}`}>{inr(unpaid)}</span>
        </p>
        <div className="flex gap-1 rounded-md bg-stone-200/70 p-1">
          {[["", "All"], ["unpaid", "Unpaid"], ["paid", "Paid"]].map(([val, label]) => (
            <button
              key={val || "all"}
              type="button"
              className={`rounded px-3 py-1 text-sm font-semibold ${statusFilter === val ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"}`}
              onClick={() => { setStatusFilter(val); setPage(1); }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {invoices.length === 0 && <p className="card text-stone-600">No invoices here yet. Create one from a won deal or from scratch.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {invoices.map((inv) => (
          <div key={inv.id} className="card min-w-0 break-words">
            <div className="flex items-center justify-between gap-2">
              <Link href={`/invoices/${inv.id}`} className="font-semibold tabular-nums text-brand hover:underline">{inv.number}</Link>
              <span className={`stamp ${inv.status === "paid" ? "text-emerald-700" : "text-khata"}`}>
                {inv.status === "paid" ? "Paid" : "Unpaid"}
              </span>
            </div>
            <p className="mt-1 truncate text-sm text-stone-600">{inv.contact_name || "No contact"}</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-stone-900">{inr(inv.total)}</p>
            <p className="text-xs text-stone-600">
              Includes {inv.gst_percent}% GST{inv.due_date ? `, due ${inv.due_date}` : ""}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link className="btn-ghost !px-2.5 !py-1 text-xs" href={`/invoices/${inv.id}`}>View or print</Link>
              <button className="btn-ghost !px-2.5 !py-1 text-xs" onClick={() => toggleStatus(inv)}>
                Mark {inv.status === "paid" ? "unpaid" : "paid"}
              </button>
              {inv.status === "unpaid" && (
                <AiDraft endpoint="/agents/payment-reminder" payload={{ invoice_id: inv.id }}
                  phone={inv.contact_phone} label="Draft a reminder" />
              )}
            </div>
          </div>
        ))}
      </div>
      <Pagination page={page} pages={pages} total={total} limit={LIMIT} onPage={setPage} />
    </Shell>
  );
}
