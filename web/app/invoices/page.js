"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { api, inr } from "@/lib/api";

export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [error, setError] = useState("");

  async function load() { setInvoices(await api("/invoices")); }
  useEffect(() => { load().catch((e) => setError(e.message)); }, []);

  async function toggleStatus(inv) {
    await api(`/invoices/${inv.id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: inv.status === "paid" ? "unpaid" : "paid" }),
    });
    load();
  }

  const unpaid = invoices.filter((i) => i.status === "unpaid").reduce((s, i) => s + i.total, 0);

  return (
    <Shell title="Invoices" action={<Link className="btn" href="/invoices/new">+ New invoice</Link>}>
      {error && <p className="card mb-3 font-semibold text-red-700">{error}</p>}
      <p className="card mb-4">Total unpaid: <span className="text-xl font-black">{inr(unpaid)}</span></p>
      {invoices.length === 0 && <p className="card text-slate-500">No invoices yet. Create one from a won deal or from scratch.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {invoices.map((inv) => (
          <div key={inv.id} className="card">
            <div className="flex items-center justify-between">
              <Link href={`/invoices/${inv.id}`} className="font-black text-brand">{inv.number}</Link>
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                inv.status === "paid" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-800"}`}>
                {inv.status === "paid" ? "Paid ✅" : "Unpaid"}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">{inv.contact_name || "No contact"}</p>
            <p className="mt-1 text-xl font-black">{inr(inv.total)}</p>
            <p className="text-xs text-slate-500">
              incl. GST {inv.gst_percent}%{inv.due_date ? ` · due ${inv.due_date}` : ""}
            </p>
            <div className="mt-3 flex gap-2">
              <Link className="btn-ghost !px-3 !py-1.5 text-sm" href={`/invoices/${inv.id}`}>View / print</Link>
              <button className="btn-ghost !px-3 !py-1.5 text-sm" onClick={() => toggleStatus(inv)}>
                Mark {inv.status === "paid" ? "unpaid" : "paid"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </Shell>
  );
}
