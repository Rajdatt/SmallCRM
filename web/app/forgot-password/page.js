"use client";
import Link from "next/link";
import { useState } from "react";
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
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="card w-full max-w-sm space-y-4 !p-6">
        <div>
          <img src="/logo.svg" alt="SmallCRM logo" className="mb-2 h-12 w-12" />
          <h1 className="text-2xl font-black">Forgot password?</h1>
          <p className="text-sm text-slate-500">
            Enter your email and we will send you a link to set a new password.
          </p>
        </div>
        {sent ? (
          <div className="rounded-xl bg-green-50 px-3 py-3 text-sm font-semibold text-green-800">
            📬 Check your inbox — if an account exists for {email}, a reset
            link is on its way. It works for 1 hour.
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
            <div><label className="label">Email</label>
              <input className="input" type="email" required value={email}
                onChange={(e) => setEmail(e.target.value)} /></div>
            <button className="btn w-full" disabled={busy}>
              {busy ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )}
        <p className="text-center text-sm text-slate-500">
          Remembered it? <Link className="font-bold text-brand" href="/login">Log in</Link>
        </p>
      </div>
    </main>
  );
}
