"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { api, assetUrl, inr } from "@/lib/api";

export default function InvoiceDetail() {
  const { id } = useParams();
  const [inv, setInv] = useState(null);
  const [error, setError] = useState("");

  async function load() { setInv(await api(`/invoices/${id}`)); }
  useEffect(() => { load().catch((e) => setError(e.message)); }, [id]);

  async function toggleStatus() {
    await api(`/invoices/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: inv.status === "paid" ? "unpaid" : "paid" }),
    });
    load();
  }

  if (!inv) return <Shell title="Invoice">{error || "Loading…"}</Shell>;

  return (
    <Shell title={`Invoice ${inv.number}`} action={
      <div className="no-print flex gap-2">
        <button className="btn-ghost" onClick={toggleStatus}>
          Mark {inv.status === "paid" ? "unpaid" : "paid"}
        </button>
        <button className="btn" onClick={() => window.print()}>🖨 Print / Save PDF</button>
      </div>
    }>
      <div className="card mx-auto max-w-3xl !p-6 sm:!p-10">
        <div className="flex flex-wrap items-start justify-between gap-4 ledger-head pb-5">
          <div className="flex items-center gap-3">
            {inv.workspace_logo_url && (
              <img src={assetUrl(inv.workspace_logo_url)}
                alt={`${inv.workspace_name} logo`}
                className="max-h-16 max-w-[160px] object-contain" />
            )}
            <div>
              <p className="font-display text-2xl font-bold text-stone-900">{inv.workspace_name}</p>
              {inv.workspace_address && (
                <p className="whitespace-pre-line text-sm text-stone-600">{inv.workspace_address}</p>
              )}
              {inv.workspace_phone && <p className="text-sm text-stone-600">📞 {inv.workspace_phone}</p>}
              {inv.workspace_gstin && <p className="text-sm text-stone-600">GSTIN: {inv.workspace_gstin}</p>}
            </div>
          </div>
          <div className="text-right">
            <p className="font-display text-3xl font-bold leading-none text-stone-900">Invoice</p>
            <p className="mt-1 font-semibold tabular-nums">{inv.number}</p>
            <p className="text-sm tabular-nums text-stone-600">
              {new Date(inv.created_at).toLocaleDateString("en-IN")}
              {inv.due_date ? `, due ${inv.due_date}` : ""}
            </p>
            <span className={`stamp mt-2 -rotate-3 !px-2.5 !py-0.5 !text-sm uppercase ${
              inv.status === "paid" ? "text-emerald-700" : "text-khata"}`}>
              {inv.status === "paid" ? "Paid" : "Unpaid"}
            </span>
          </div>
        </div>

        <div className="py-5">
          <p className="text-[13px] font-medium text-stone-600">Billed to</p>
          <p className="font-display text-xl font-bold text-stone-900">{inv.contact_name || "Customer"}</p>
          {inv.contact_company && <p className="text-sm text-stone-600">{inv.contact_company}</p>}
          {inv.contact_phone && <p className="text-sm text-stone-600">📞 {inv.contact_phone}</p>}
          {inv.contact_email && <p className="text-sm text-stone-600">✉️ {inv.contact_email}</p>}
        </div>

        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-y border-stone-300 text-xs font-semibold text-stone-600">
              <th className="py-2">Description</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Rate</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.items.map((item) => (
              <tr key={item.id} className="border-b border-stone-200">
                <td className="py-2 font-semibold">{item.description}</td>
                <td className="py-2 text-right">{item.qty}</td>
                <td className="py-2 text-right">{inr(item.rate)}</td>
                <td className="py-2 text-right font-bold">{inr(item.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="ml-auto mt-5 w-full max-w-xs space-y-1 text-right tabular-nums">
          <p>Subtotal: <b>{inr(inv.subtotal)}</b></p>
          <p>GST ({inv.gst_percent}%): <b>{inr(inv.gst_amount)}</b></p>
          <p className="border-t-2 border-stone-900 pt-2 font-display text-2xl font-bold">Total: {inr(inv.total)}</p>
        </div>

        {inv.notes && <p className="mt-6 border-l-2 border-stone-300 pl-3 text-sm text-stone-700">{inv.notes}</p>}
        <p className="mt-8 text-center text-sm text-stone-600">Thank you for your business 🙏</p>
        <p className="mt-2 text-center text-xs text-stone-500">Powered by SmallCRM</p>
      </div>
    </Shell>
  );
}
