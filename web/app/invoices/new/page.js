"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { api, inr } from "@/lib/api";

export default function NewInvoice() {
  const router = useRouter();
  const [contacts, setContacts] = useState([]);
  const [deals, setDeals] = useState([]);
  const [contactId, setContactId] = useState("");
  const [dealId, setDealId] = useState("");
  const [gst, setGst] = useState(18);
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([{ description: "", qty: 1, rate: "" }]);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/contacts").then(setContacts).catch(() => {});
    api("/deals").then((d) => setDeals(d.deals.filter((x) => x.stage === "won"))).catch(() => {});
  }, []);

  function pickDeal(id) {
    setDealId(id);
    const deal = deals.find((d) => String(d.id) === id);
    if (deal) {
      if (deal.contact_id) setContactId(String(deal.contact_id));
      setItems([{ description: deal.title, qty: 1, rate: deal.value }]);
    }
  }

  const subtotal = items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0);
  const gstAmount = subtotal * (Number(gst) || 0) / 100;

  async function submit(e) {
    e.preventDefault(); setError("");
    try {
      const inv = await api("/invoices", { method: "POST", body: JSON.stringify({
        contact_id: contactId ? Number(contactId) : null,
        deal_id: dealId ? Number(dealId) : null,
        gst_percent: Number(gst) || 0,
        due_date: dueDate || null,
        notes,
        items: items.filter((i) => i.description.trim()).map((i) => ({
          description: i.description, qty: Number(i.qty) || 1, rate: Number(i.rate) || 0 })),
      }) });
      router.replace(`/invoices/${inv.id}`);
    } catch (err) { setError(err.message); }
  }

  return (
    <Shell title="New invoice">
      {error && <p className="card mb-3 font-semibold text-red-700">{error}</p>}
      <form onSubmit={submit} className="card space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">From a won deal (optional)</label>
            <select className="input" value={dealId} onChange={(e) => pickDeal(e.target.value)}>
              <option value="">Standalone invoice</option>
              {deals.map((d) => <option key={d.id} value={d.id}>{d.title} · {inr(d.value)}</option>)}
            </select></div>
          <div><label className="label">Customer</label>
            <select className="input" value={contactId} onChange={(e) => setContactId(e.target.value)}>
              <option value="">No contact</option>
              {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` · ${c.company}` : ""}</option>)}
            </select></div>
        </div>

        <div>
          <h2 className="mb-2 font-black">Items</h2>
          <div className="space-y-2">
            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input className="input col-span-12 sm:col-span-6" required placeholder="Description"
                  value={item.description}
                  onChange={(e) => setItems(items.map((x, i) => i === idx ? { ...x, description: e.target.value } : x))} />
                <input className="input col-span-4 sm:col-span-2" type="number" min="0" step="any"
                  placeholder="Qty" value={item.qty}
                  onChange={(e) => setItems(items.map((x, i) => i === idx ? { ...x, qty: e.target.value } : x))} />
                <input className="input col-span-5 sm:col-span-3" type="number" min="0" step="any"
                  placeholder="Rate ₹" value={item.rate}
                  onChange={(e) => setItems(items.map((x, i) => i === idx ? { ...x, rate: e.target.value } : x))} />
                <button type="button" className="col-span-3 font-bold text-red-500 sm:col-span-1"
                  onClick={() => setItems(items.filter((_, i) => i !== idx))}>✕</button>
              </div>
            ))}
          </div>
          <button type="button" className="btn-ghost mt-2 !py-1.5 text-sm"
            onClick={() => setItems([...items, { description: "", qty: 1, rate: "" }])}>+ Add item</button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="label">GST %</label>
            <input className="input" type="number" min="0" step="any" value={gst}
              onChange={(e) => setGst(e.target.value)} /></div>
          <div><label className="label">Due date</label>
            <input className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></div>
          <div><label className="label">Notes</label>
            <input className="input" placeholder="e.g. Payment via UPI" value={notes}
              onChange={(e) => setNotes(e.target.value)} /></div>
        </div>

        <div className="rounded-2xl bg-violet-50 p-4 text-right">
          <p>Subtotal: <b>{inr(subtotal)}</b></p>
          <p>GST ({gst || 0}%): <b>{inr(gstAmount)}</b></p>
          <p className="text-xl font-black">Total: {inr(subtotal + gstAmount)}</p>
        </div>
        <button className="btn">Create invoice</button>
      </form>
    </Shell>
  );
}
