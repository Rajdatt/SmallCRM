"use client";
import Link from "next/link";
import { useState } from "react";
import AuthFrame from "@/components/AuthFrame";
import { api } from "@/lib/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      await api("/auth/forgot-password", {
        method: "POST", body: JSON.stringify({ email }) });
      setSent(true);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <AuthFrame>
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-stone-900">Reset your password</h1>
          <p className="mt-1 text-sm text-stone-600">
            Enter your email and we will send you a link to set a new password.
          </p>
        </div>
        {sent ? (
          <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm font-medium text-emerald-800">
            📬 Check your inbox — if an account exists for {email}, a reset
            link is on its way. It works for 1 hour.
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {error && <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</p>}
            <div><label className="label">Email</label>
              <input className="input" type="email" required value={email}
                onChange={(e) => setEmail(e.target.value)} /></div>
            <button className="btn w-full" disabled={busy}>
              {busy ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )}
        <p className="text-sm text-stone-600">
          Remembered it? <Link className="font-semibold text-brand hover:underline" href="/login">Log in</Link>
        </p>
      </div>
    </AuthFrame>
  );
}
