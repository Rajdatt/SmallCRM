"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, saveSession } from "@/lib/api";

export default function Signup() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", business_name: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const data = await api("/auth/signup", { method: "POST", body: JSON.stringify(form) });
      saveSession(data); router.replace("/dashboard");
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 !p-6">
        <div>
          <img src="/logo.svg" alt="SmallCRM logo" className="mb-2 h-12 w-12" />
          <h1 className="text-2xl font-black">Start in 1 minute 🚀</h1>
          <p className="text-sm text-slate-500">
            The simple CRM for teams of 3 to 25 — 3 se 25 logo ki team ke liye simple CRM. If a teammate invited you, sign up with that
            email and you will join their workspace automatically.
          </p>
        </div>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
        <div><label className="label">Your name</label>
          <input className="input" required value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><label className="label">Business name</label>
          <input className="input" placeholder="e.g. Sharma Traders" value={form.business_name}
            onChange={(e) => setForm({ ...form, business_name: e.target.value })} /></div>
        <div><label className="label">Email</label>
          <input className="input" type="email" required value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        <div><label className="label">Password (6+ characters)</label>
          <input className="input" type="password" required minLength={6} value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
        <button className="btn w-full" disabled={busy}>{busy ? "Creating…" : "Create workspace"}</button>
        <p className="text-center text-sm text-slate-500">
          Already have an account? <Link className="font-bold text-brand" href="/login">Log in</Link>
        </p>
      </form>
    </main>
  );
}
