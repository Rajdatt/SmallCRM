"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import AuthFrame from "@/components/AuthFrame";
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
    <AuthFrame>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-stone-900">Log in</h1>
            <p className="mt-1 text-sm text-stone-600">Open your team&apos;s workspace.</p>
          </div>
          {error && (
            <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
              {error}
            </p>
          )}
          <div>
            <label className="label">Email</label>
            <input className="input" type="email" required placeholder="you@company.com" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="label !mb-0">Password</label>
              <Link className="text-xs font-semibold text-brand hover:underline" href="/forgot-password">
                Forgot password?
              </Link>
            </div>
            <input className="input" type="password" required placeholder="••••••••" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <button className="btn w-full !py-2.5" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
          <p className="pt-1 text-sm text-stone-600">
            New here? <Link className="font-semibold text-brand hover:underline" href="/signup">Create your workspace</Link>
          </p>
        </form>
    </AuthFrame>
  );
}
