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
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-violet-100 pb-5">
          <div className="flex items-center gap-3">
            {inv.workspace_logo_url && (
              <img src={assetUrl(inv.workspace_logo_url)}
                alt={`${inv.workspace_name} logo`}
                className="max-h-16 max-w-[160px] object-contain" />
            )}
            <div>
              <p className="text-xl font-black">{inv.workspace_name}</p>
              {inv.workspace_address && (
                <p className="whitespace-pre-line text-sm text-slate-600">{inv.workspace_address}</p>
              )}
              {inv.workspace_phone && <p className="text-sm text-slate-600">📞 {inv.workspace_phone}</p>}
              {inv.workspace_gstin && <p className="text-sm text-slate-600">GSTIN: {inv.workspace_gstin}</p>}
            </div>
          </div>
          <div className="text-right">
            <p className="text-2xl font-black text-brand">INVOICE</p>
            <p className="font-bold">{inv.number}</p>
            <p className="text-sm text-slate-500">
              {new Date(inv.created_at).toLocaleDateString("en-IN")}
              {inv.due_date ? ` · Due ${inv.due_date}` : ""}
            </p>
            <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${
              inv.status === "paid" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-800"}`}>
              {inv.status === "paid" ? "Paid ✅" : "Unpaid"}
            </span>
          </div>
        </div>

        <div className="py-5">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Billed to</p>
          <p className="text-lg font-black">{inv.contact_name || "Customer"}</p>
          {inv.contact_company && <p className="text-sm text-slate-600">{inv.contact_company}</p>}
          {inv.contact_phone && <p className="text-sm text-slate-600">📞 {inv.contact_phone}</p>}
          {inv.contact_email && <p className="text-sm text-slate-600">✉️ {inv.contact_email}</p>}
        </div>

        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-y border-violet-100 text-slate-500">
              <th className="py-2">Description</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Rate</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.items.map((item) => (
              <tr key={item.id} className="border-b border-violet-50">
                <td className="py-2 font-semibold">{item.description}</td>
                <td className="py-2 text-right">{item.qty}</td>
                <td className="py-2 text-right">{inr(item.rate)}</td>
                <td className="py-2 text-right font-bold">{inr(item.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="ml-auto mt-5 w-full max-w-xs space-y-1 text-right">
          <p>Subtotal: <b>{inr(inv.subtotal)}</b></p>
          <p>GST ({inv.gst_percent}%): <b>{inr(inv.gst_amount)}</b></p>
          <p className="border-t border-violet-100 pt-2 text-xl font-black">Total: {inr(inv.total)}</p>
        </div>

        {inv.notes && <p className="mt-6 rounded-xl bg-violet-50 p-3 text-sm">{inv.notes}</p>}
        <p className="mt-8 text-center text-sm text-slate-500">Thank you for your business 🙏</p>
        <p className="mt-2 text-center text-xs text-slate-400">Powered by SmallCRM</p>
      </div>
    </Shell>
  );
}
