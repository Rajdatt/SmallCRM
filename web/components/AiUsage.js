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
    <div className="mt-5">
      <h3 className="mb-1 font-black">✨ AI agents</h3>
      {usage.configured ? (
        <p className="text-sm text-slate-500">
          {usage.total_calls} AI calls this month
          {usage.agents.length > 0 && (
            <> — {usage.agents.map((a) => `${a.agent}: ${a.calls}`).join(", ")}</>
          )}
          .
        </p>
      ) : (
        <p className="text-sm text-slate-500">
          Not configured yet. Set <code>ANTHROPIC_API_KEY</code> in the server
          <code> .env</code> to switch the AI draft, summary, reminder and
          morning brief buttons on.
        </p>
      )}
    </div>
  );
}
