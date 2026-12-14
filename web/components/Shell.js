"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearSession, getToken, getUser, getWorkspace } from "@/lib/api";

const NAV = [
  { href: "/dashboard", label: "Home", icon: "🏠" },
  { href: "/contacts", label: "Contacts", icon: "👥" },
  { href: "/pipeline", label: "Deals", icon: "💼" },
  { href: "/tasks", label: "Follow-ups", icon: "✅" },
  { href: "/invoices", label: "Invoices", icon: "🧾" },
  { href: "/feedback", label: "Feedback", icon: "💬" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
];

export default function Shell({ title, children, action }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);

  useEffect(() => {
    if (!getToken()) { router.replace("/login"); return; }
    setUser(getUser());
    setWorkspace(getWorkspace());
  }, [router]);

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-10 border-b border-violet-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/dashboard" className="flex items-center gap-2">
            <img src="/logo.svg" alt="SmallCRM logo" className="h-9 w-9" />
            <span className="leading-tight">
              <span className="block font-black text-slate-900">SmallCRM</span>
              <span className="block text-xs text-slate-500">{workspace?.name || ""}</span>
            </span>
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-slate-600 sm:block">
              {user?.name} <span className="chip ml-1">{user?.role}</span>
            </span>
            <button className="font-semibold text-brand" onClick={() => { clearSession(); router.replace("/login"); }}>
              Log out
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold ${
                pathname.startsWith(item.href) ? "bg-brand text-white" : "text-slate-600 hover:bg-violet-100"}`}>
              {item.icon} {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-black text-slate-900">{title}</h1>
          {action}
        </div>
        {children}
      </main>
    </div>
  );
}

export function AssigneeFilter({ members, value, onChange }) {
  return (
    <select className="input !w-auto" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Everyone</option>
      <option value="mine">Mine</option>
      {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
    </select>
  );
}

export function assigneeQuery(value) {
  if (value === "mine") return "mine=true";
  if (value) return `assignee_id=${value}`;
  return "";
}

export async function loadMembers(api) {
  try {
    const data = await api("/workspace/members");
    return data.members || [];
  } catch { return []; }
}
