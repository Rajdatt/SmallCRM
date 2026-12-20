"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

// AI usage readout for owner/admin (Settings → Business profile).
export default function AiUsage() {
  const [usage, setUsage] = useState(null);

  useEffect(() => {
    api("/agents/usage").then(setUsage).catch(() => setUsage(null));
  }, []);

  if (!usage) return null;
  return (
    <div className="mt-6 border-t border-stone-200 pt-5">
      <h3 className="mb-1 font-display text-base font-bold text-stone-900">AI drafts this month</h3>
      {usage.configured ? (
        usage.agents.length > 0 ? (
          <table className="w-full max-w-xs text-sm">
            <tbody className="divide-y divide-stone-100">
              {usage.agents.map((a) => (
                <tr key={a.agent}>
                  <td className="py-1.5 capitalize text-stone-700">{String(a.agent).replace(/_/g, " ")}</td>
                  <td className="py-1.5 text-right text-stone-900">{a.calls}</td>
                </tr>
              ))}
              <tr>
                <td className="py-1.5 font-semibold text-stone-900">Total</td>
                <td className="py-1.5 text-right font-semibold text-stone-900">{usage.total_calls}</td>
              </tr>
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-stone-600">No drafts written yet this month.</p>
        )
      ) : (
        <p className="text-sm text-stone-600">
          AI is switched off. Set <code>ANTHROPIC_API_KEY</code> in the
          server <code>.env</code> to turn on drafts, summaries, reminders
          and the morning brief.
        </p>
      )}
    </div>
  );
}
