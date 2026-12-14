"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, assetUrl } from "@/lib/api";

const OPTIONS = [
  { rating: "happy", emoji: "😀", label: "Great" },
  { rating: "okay", emoji: "😐", label: "Okay" },
  { rating: "sad", emoji: "😞", label: "Not good" },
];

export default function PublicFeedback() {
  const { slug } = useParams();
  const [business, setBusiness] = useState("");
  const [logoUrl, setLogoUrl] = useState(null);
  const [rating, setRating] = useState("");
  const [comment, setComment] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/public/feedback/${slug}`)
      .then((d) => { setBusiness(d.business_name); setLogoUrl(assetUrl(d.logo_url)); })
      .catch((e) => setError(e.message));
  }, [slug]);

  async function submit(e) {
    e.preventDefault(); setError("");
    if (!rating) { setError("Please tap one emoji first"); return; }
    try {
      await api(`/public/feedback/${slug}`, {
        method: "POST",
        body: JSON.stringify({ rating, comment, name, phone }),
      });
      setDone(true);
    } catch (err) { setError(err.message); }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="card w-full max-w-md !p-6">
        {done ? (
          <div className="py-8 text-center">
            <p className="text-6xl">🙏</p>
            <h1 className="mt-3 text-2xl font-black">Thank you!</h1>
            <p className="mt-1 text-slate-500">Your feedback reached {business || "the team"}.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="text-center">
              {logoUrl && (
                <img src={logoUrl} alt={`${business} logo`}
                  className="mx-auto max-h-20 max-w-[200px] object-contain" />
              )}
              {business && <p className="mt-2 text-lg font-black">{business}</p>}
              <h1 className="mt-2 text-2xl font-black">How was your experience?</h1>
              <p className="text-sm text-slate-500">{business ? `with ${business}` : "Loading…"}</p>
            </div>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
            <div className="grid grid-cols-3 gap-2">
              {OPTIONS.map((o) => (
                <button key={o.rating} type="button" onClick={() => setRating(o.rating)}
                  className={`rounded-2xl border-2 py-4 text-center transition ${
                    rating === o.rating
                      ? "border-brand bg-violet-100 scale-105"
                      : "border-slate-200 bg-white hover:border-violet-300"}`}>
                  <span className="block text-4xl">{o.emoji}</span>
                  <span className="mt-1 block text-sm font-bold">{o.label}</span>
                </button>
              ))}
            </div>
            <div>
              <label className="label">Anything you want to tell us? (optional)</label>
              <textarea className="input" rows={3} value={comment}
                onChange={(e) => setComment(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">Your name (optional)</label>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
              <div><label className="label">Phone (optional)</label>
                <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
            </div>
            <button className="btn w-full">Send feedback</button>
          </form>
        )}
        <p className="mt-6 text-center text-xs text-slate-400">
          Powered by <span className="font-bold">SmallCRM</span> · The simple CRM for teams of 3 to 25
        </p>
      </div>
    </main>
  );
}
