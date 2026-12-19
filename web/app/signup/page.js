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
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-2.5">
          <img src="/logo.svg" alt="SmallCRM logo" className="h-10 w-10" />
          <span className="font-display text-xl font-bold tracking-tight text-stone-900">SmallCRM</span>
        </div>
        <form onSubmit={submit} className="card space-y-4 !p-6 shadow-lift sm:!p-8">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Start in 1 minute</h1>
            <p className="mt-1 text-sm text-stone-500">
              Simple CRM for teams of 3 to 25. Invited by a teammate? Sign up with that email to join automatically.
            </p>
          </div>
          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
              {error}
            </p>
          )}
          <div>
            <label className="label">Your name</label>
            <input className="input" required placeholder="e.g. Rajesh Kumar" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Business name</label>
            <input className="input" placeholder="e.g. Sharma Traders" value={form.business_name}
              onChange={(e) => setForm({ ...form, business_name: e.target.value })} />
          </div>
          <div>
            <label className="label">Email</label>
            <input className="input" type="email" required placeholder="you@company.com" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="label">Password (6+ characters)</label>
            <input className="input" type="password" required minLength={6} placeholder="••••••••" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <button className="btn w-full !py-2.5" disabled={busy}>{busy ? "Creating…" : "Create workspace"}</button>
          <p className="pt-1 text-center text-sm text-stone-500">
            Already have an account? <Link className="font-semibold text-brand hover:underline" href="/login">Log in</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
