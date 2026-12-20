"use client";
import { useState } from "react";
import { PencilIcon } from "@/components/Slip";
import { api, waLink } from "@/lib/api";

// "AI draft" button + panel. Draft-only: shows WhatsApp/email drafts with
// Copy buttons and a prefilled WhatsApp link. Nothing is sent from here.
export default function AiDraft({ endpoint, payload, phone, label = "Draft a message" }) {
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
    <span className={open ? "contents" : "inline-block"}>
      <button type="button" className="btn-draft" onClick={generate} disabled={loading}>
        <PencilIcon />
        {label}
      </button>
      {open && (
        <span className="slip order-last mt-1 block w-full basis-full text-left">
          {loading && <span className="block">Writing a draft…</span>}
          {error && <span role="alert" className="block font-semibold text-rose-800">{error}</span>}
          {draft && (
            <span className="block max-w-[70ch] space-y-4">
              <span className="block">
                <span className="block text-xs font-bold">WhatsApp</span>
                <span className="mt-0.5 block whitespace-pre-wrap">{draft.whatsapp}</span>
                <span className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost !px-2.5 !py-1 text-xs"
                    onClick={() => copy(draft.whatsapp, "wa")}>
                    {copied === "wa" ? "Copied" : "Copy"}
                  </button>
                  {wa && (
                    <a className="btn !bg-emerald-700 !px-2.5 !py-1 text-xs hover:!bg-emerald-800"
                      href={wa} target="_blank" rel="noreferrer">Open in WhatsApp</a>
                  )}
                </span>
              </span>
              <span className="block border-t border-dashed border-slip-edge pt-3">
                <span className="block text-xs font-bold">Email</span>
                {draft.email_subject && (
                  <span className="mt-0.5 block font-semibold">{draft.email_subject}</span>
                )}
                <span className="mt-0.5 block whitespace-pre-wrap">{draft.email_body}</span>
                <button type="button" className="btn-ghost mt-2 !px-2.5 !py-1 text-xs"
                  onClick={() => copy(
                    (draft.email_subject ? `Subject: ${draft.email_subject}\n\n` : "") + draft.email_body,
                    "email")}>
                  {copied === "email" ? "Copied" : "Copy"}
                </button>
              </span>
              <span className="slip-note block">Draft only. Nothing is sent until you send it.</span>
            </span>
          )}
        </span>
      )}
    </span>
  );
}
