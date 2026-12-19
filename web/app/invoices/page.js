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
      {error && <p className="card mb-3 font-semibold text-red-700">{error}</p>}
      <div className="card mb-4 flex flex-wrap items-center justify-between gap-3">
        <p>Total unpaid: <span className="text-xl font-black">{inr(unpaid)}</span></p>
        <div className="flex gap-1 rounded-xl bg-violet-100/70 p-1">
          {[["", "All"], ["unpaid", "Unpaid"], ["paid", "Paid"]].map(([val, label]) => (
            <button
              key={val || "all"}
              type="button"
              className={`rounded-lg px-3 py-1.5 text-sm font-bold ${statusFilter === val ? "bg-white text-brand shadow-sm" : "text-slate-600"}`}
              onClick={() => { setStatusFilter(val); setPage(1); }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {invoices.length === 0 && <p className="card text-slate-500">No invoices yet. Create one from a won deal or from scratch.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {invoices.map((inv) => (
          <div key={inv.id} className="card min-w-0 break-words">
            <div className="flex items-center justify-between gap-2">
              <Link href={`/invoices/${inv.id}`} className="font-black text-brand">{inv.number}</Link>
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                inv.status === "paid" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-800"}`}>
                {inv.status === "paid" ? "Paid ✅" : "Unpaid"}
              </span>
            </div>
            <p className="mt-1 truncate text-sm text-slate-600">{inv.contact_name || "No contact"}</p>
            <p className="mt-1 text-xl font-black">{inr(inv.total)}</p>
            <p className="text-xs text-slate-500">
              incl. GST {inv.gst_percent}%{inv.due_date ? ` · due ${inv.due_date}` : ""}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link className="btn-ghost !px-3 !py-1.5 text-sm" href={`/invoices/${inv.id}`}>View / print</Link>
              <button className="btn-ghost !px-3 !py-1.5 text-sm" onClick={() => toggleStatus(inv)}>
                Mark {inv.status === "paid" ? "unpaid" : "paid"}
              </button>
              {inv.status === "unpaid" && (
                <AiDraft endpoint="/agents/payment-reminder" payload={{ invoice_id: inv.id }}
                  phone={inv.contact_phone} label="✨ AI reminder" />
              )}
            </div>
          </div>
        ))}
      </div>
      <Pagination page={page} pages={pages} total={total} limit={LIMIT} onPage={setPage} />
    </Shell>
  );
}
