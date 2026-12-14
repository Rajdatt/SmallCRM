"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";

function ResetForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setError("");
    if (password !== confirm) { setError("Passwords do not match"); return; }
    setBusy(true);
    try {
      await api("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, new_password: password }) });
      router.replace("/login");
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 !p-6">
        <div>
          <img src="/logo.svg" alt="SmallCRM logo" className="mb-2 h-12 w-12" />
          <h1 className="text-2xl font-black">Set a new password</h1>
          <p className="text-sm text-slate-500">At least 6 characters.</p>
        </div>
        {!token && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
            This link is missing its reset token. Please request a new one.
          </p>
        )}
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
        <div><label className="label">New password</label>
          <input className="input" type="password" required minLength={6} value={password}
            onChange={(e) => setPassword(e.target.value)} /></div>
        <div><label className="label">Confirm new password</label>
          <input className="input" type="password" required minLength={6} value={confirm}
            onChange={(e) => setConfirm(e.target.value)} /></div>
        <button className="btn w-full" disabled={busy || !token}>
          {busy ? "Saving…" : "Set new password"}
        </button>
        <p className="text-center text-sm text-slate-500">
          Link expired? <Link className="font-bold text-brand" href="/forgot-password">Request a new one</Link>
        </p>
      </form>
    </main>
  );
}

export default function ResetPassword() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  );
}
