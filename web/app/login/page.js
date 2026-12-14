"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, saveSession } from "@/lib/api";

export default function Login() {
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const data = await api("/auth/login", { method: "POST", body: JSON.stringify(form) });
      saveSession(data); router.replace("/dashboard");
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 !p-6">
        <div>
          <img src="/logo.svg" alt="SmallCRM logo" className="mb-2 h-12 w-12" />
          <h1 className="text-2xl font-black">Welcome back 👋</h1>
          <p className="text-sm text-slate-500">Log in to your SmallCRM workspace.</p>
        </div>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
        <div><label className="label">Email</label>
          <input className="input" type="email" required value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        <div><label className="label">Password</label>
          <input className="input" type="password" required value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
        <button className="btn w-full" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
        <p className="text-center text-sm">
          <Link className="font-bold text-brand" href="/forgot-password">Forgot password?</Link>
        </p>
        <p className="text-center text-sm text-slate-500">
          New here? <Link className="font-bold text-brand" href="/signup">Create your workspace</Link>
        </p>
      </form>
    </main>
  );
}
