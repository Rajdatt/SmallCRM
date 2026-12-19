"use client";
import { useState } from "react";
import { api, waLink } from "@/lib/api";

// "AI draft" button + panel. Draft-only: shows WhatsApp/email drafts with
// Copy buttons and a prefilled WhatsApp link. Nothing is sent from here.
export default function AiDraft({ endpoint, payload, phone, label = "✨ AI draft" }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  async function generate() {
    setOpen(true); setLoading(true); setError(""); setDraft(null);
    try {
      setDraft(await api(endpoint, { method: "POST", body: JSON.stringify(payload) }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function copy(text, which) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      setTimeout(() => setCopied(""), 1500);
    } catch {}
  }

  const wa = draft && waLink(phone)
    ? `${waLink(phone)}?text=${encodeURIComponent(draft.whatsapp)}`
    : null;

  return (
    <span className="inline-block">
      <button type="button" className="btn-ghost !px-2.5 !py-1 text-xs" onClick={generate}>
        {label}
      </button>
      {open && (
        <span className="mt-2 block rounded-xl border border-violet-200 bg-violet-50 p-3 text-left">
          {loading && <span className="text-sm text-slate-500">Writing draft…</span>}
          {error && <span className="text-sm font-semibold text-red-700">{error}</span>}
          {draft && (
            <span className="block space-y-3">
              <span className="block">
                <span className="label">WhatsApp</span>
                <span className="block whitespace-pre-wrap text-sm text-stone-800">{draft.whatsapp}</span>
                <span className="mt-1 flex gap-2">
                  <button type="button" className="btn-ghost !px-2.5 !py-1 text-xs"
                    onClick={() => copy(draft.whatsapp, "wa")}>
                    {copied === "wa" ? "Copied ✓" : "Copy"}
                  </button>
                  {wa && (
                    <a className="btn !bg-emerald-600 !px-2.5 !py-1 text-xs hover:!bg-emerald-700"
                      href={wa} target="_blank" rel="noreferrer">Open in WhatsApp</a>
                  )}
                </span>
              </span>
              <span className="block">
                <span className="label">Email{draft.email_subject ? ` — ${draft.email_subject}` : ""}</span>
                <span className="block whitespace-pre-wrap text-sm text-stone-800">{draft.email_body}</span>
                <button type="button" className="btn-ghost mt-1 !px-2.5 !py-1 text-xs"
                  onClick={() => copy(
                    (draft.email_subject ? `Subject: ${draft.email_subject}\n\n` : "") + draft.email_body,
                    "email")}>
                  {copied === "email" ? "Copied ✓" : "Copy"}
                </button>
              </span>
            </span>
          )}
        </span>
      )}
    </span>
  );
}
