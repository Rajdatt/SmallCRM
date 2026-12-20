"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import AuthFrame from "@/components/AuthFrame";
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
    <AuthFrame>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-stone-900">Set a new password</h1>
          <p className="mt-1 text-sm text-stone-600">At least 6 characters.</p>
        </div>
        {!token && (
          <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
            This link is missing its reset token. Please request a new one.
          </p>
        )}
        {error && <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</p>}
        <div><label className="label">New password</label>
          <input className="input" type="password" required minLength={6} value={password}
            onChange={(e) => setPassword(e.target.value)} /></div>
        <div><label className="label">Confirm new password</label>
          <input className="input" type="password" required minLength={6} value={confirm}
            onChange={(e) => setConfirm(e.target.value)} /></div>
        <button className="btn w-full" disabled={busy || !token}>
          {busy ? "Saving…" : "Set new password"}
        </button>
        <p className="text-sm text-stone-600">
          Link expired? <Link className="font-semibold text-brand hover:underline" href="/forgot-password">Request a new one</Link>
        </p>
      </form>
    </AuthFrame>
  );
}

export default function ResetPassword() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  );
}
