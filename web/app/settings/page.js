"use client";
import { useEffect, useState } from "react";
import AiUsage from "@/components/AiUsage";
import Shell from "@/components/Shell";
import { api, assetUrl, getUser } from "@/lib/api";

export default function Settings() {
  const [workspace, setWorkspace] = useState(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [gstin, setGstin] = useState("");
  const [logoUrl, setLogoUrl] = useState(null);
  const [members, setMembers] = useState([]);
  const [invited, setInvited] = useState([]);
  const [maxMembers, setMaxMembers] = useState(25);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("member");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const me = typeof window !== "undefined" ? getUser() : null;
  const canManage = me && (me.role === "owner" || me.role === "admin");
  const feedbackLink = workspace && typeof window !== "undefined"
    ? `${window.location.origin}/f/${workspace.slug}` : "";

  async function load() {
    const ws = await api("/workspace");
    applyWorkspace(ws);
    const data = await api("/workspace/members");
    setMembers(data.members); setInvited(data.invited); setMaxMembers(data.max_members);
  }

  function applyWorkspace(ws) {
    setWorkspace(ws); setName(ws?.name || "");
    setAddress(ws?.address || ""); setPhone(ws?.phone || "");
    setGstin(ws?.gstin || ""); setLogoUrl(assetUrl(ws?.logo_url));
    localStorage.setItem("smallcrm_workspace", JSON.stringify(ws));
  }
  useEffect(() => { load().catch((e) => setError(e.message)); }, []);

  async function saveProfile(e) {
    e.preventDefault(); setError(""); setMessage("");
    try {
      const ws = await api("/workspace", {
        method: "PATCH",
        body: JSON.stringify({ name, address, phone, gstin }),
      });
      applyWorkspace(ws); setMessage("Business profile saved. It prints on your invoices.");
    } catch (err) { setError(err.message); }
  }

  async function uploadLogo(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(""); setMessage("");
    const form = new FormData();
    form.append("file", file);
    try {
      const ws = await api("/workspace/logo", { method: "POST", body: form });
      applyWorkspace(ws); setMessage("Logo saved. It prints on invoices and shows on the feedback page.");
    } catch (err) { setError(err.message); }
  }

  async function removeLogo() {
    if (!confirm("Remove your company logo?")) return;
    try {
      const ws = await api("/workspace/logo", { method: "DELETE" });
      applyWorkspace(ws); setMessage("Logo removed.");
    } catch (err) { setError(err.message); }
  }

  async function invite(e) {
    e.preventDefault(); setError(""); setMessage("");
    try {
      const r = await api("/workspace/members", {
        method: "POST", body: JSON.stringify({ email: inviteEmail, role: inviteRole }) });
      setMessage(r.message); setInviteEmail(""); load();
    } catch (err) { setError(err.message); }
  }

  async function changeRole(member, role) {
    try {
      await api(`/workspace/members/${member.id}/role`, {
        method: "PATCH", body: JSON.stringify({ role }) });
      load();
    } catch (err) { setError(err.message); }
  }

  async function remove(member) {
    if (!confirm(`Remove ${member.name} from the workspace?`)) return;
    try {
      await api(`/workspace/members/${member.id}`, { method: "DELETE" });
      load();
    } catch (err) { setError(err.message); }
  }

  return (
    <Shell title="Settings">
      {message && <p role="status" className="card mb-3 font-semibold text-emerald-700">{message}</p>}
      {error && <p role="alert" className="card mb-3 font-semibold text-rose-700">{error}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-1 font-display text-lg font-bold text-stone-900">Business profile</h2>
          <p className="mb-3 text-sm text-stone-600">
            Your company logo, address, phone and GSTIN print on every invoice
            and show on your feedback page.
          </p>
          <div className="mb-4 flex flex-wrap items-center gap-4">
            {logoUrl ? (
              <img src={logoUrl} alt="Company logo"
                className="max-h-20 max-w-[180px] rounded-md border border-stone-200 bg-white object-contain p-2" />
            ) : (
              <div className="flex h-20 w-[180px] items-center justify-center rounded-md border border-dashed border-stone-300 text-sm text-stone-500">
                No logo yet
              </div>
            )}
            {canManage ? (
              <div className="space-y-2">
                <label className="btn-ghost cursor-pointer">
                  {logoUrl ? "Replace logo" : "Upload logo"}
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden" onChange={uploadLogo} />
                </label>
                {logoUrl && (
                  <button className="block text-sm font-semibold text-rose-700 hover:underline" onClick={removeLogo}>
                    Remove logo
                  </button>
                )}
                <p className="text-xs text-stone-600">PNG, JPG, WebP or SVG, under 2 MB.</p>
              </div>
            ) : (
              <p className="text-sm text-stone-600">Ask your owner or an admin to change the logo.</p>
            )}
          </div>
          <form onSubmit={saveProfile} className="space-y-3">
            <div>
              <label className="label">Business name</label>
              <input className="input" value={name} disabled={!canManage}
                onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="label">Business address</label>
              <textarea className="input" rows={2} value={address} disabled={!canManage}
                placeholder="Shop no, street, city, PIN"
                onChange={(e) => setAddress(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Phone</label>
                <input className="input" value={phone} disabled={!canManage}
                  placeholder="9876543210" onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div>
                <label className="label">GSTIN</label>
                <input className="input uppercase" value={gstin} disabled={!canManage}
                  placeholder="27ABCDE1234F1Z5" maxLength={15}
                  onChange={(e) => setGstin(e.target.value)} />
              </div>
            </div>
            {canManage
              ? <button className="btn">Save business profile</button>
              : <p className="text-sm text-stone-600">Only the owner or an admin can edit the business profile.</p>}
          </form>
          {canManage && <AiUsage />}
          <div className="mt-6 border-t border-stone-200 pt-5">
            <h3 className="mb-1 font-display text-base font-bold text-stone-900">Feedback link</h3>
            <p className="break-all rounded-md bg-stone-100 px-3 py-2 text-sm font-medium text-stone-800">{feedbackLink}</p>
          </div>
          <p className="mt-4 text-sm text-stone-600">
            SmallCRM — the simple CRM for teams of 3 to 25.
            <span className="block">3 se 25 logo ki team ke liye simple CRM.</span>
          </p>
        </section>

        <section className="card">
          <h2 className="mb-1 font-display text-lg font-bold text-stone-900">Team</h2>
          <p className="text-sm font-medium tabular-nums text-stone-700">{members.length + invited.length} of {maxMembers} seats used</p>
          <p className="mb-3 text-sm text-stone-600">
            Owner and admins can invite, remove and change roles. Members use the CRM.
          </p>
          <ul className="divide-y divide-stone-200 border-y border-stone-200">
            {members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2 py-2.5">
                <span className="flex-1">
                  <span className="font-semibold text-stone-900">{m.name}</span>
                  <span className="block text-xs text-stone-600">{m.email}</span>
                </span>
                {canManage && m.role !== "owner" ? (
                  <>
                    <select className="input !w-auto !py-1 text-sm" value={m.role}
                      onChange={(e) => changeRole(m, e.target.value)}>
                      <option value="member">member</option>
                      <option value="admin">admin</option>
                    </select>
                    <button className="text-xs font-semibold text-rose-700 hover:underline" onClick={() => remove(m)}>Remove</button>
                  </>
                ) : (
                  <span className="chip">{m.role}</span>
                )}
              </li>
            ))}
            {invited.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                <span className="min-w-0 break-all text-stone-700">{i.email}</span>
                <span className="chip shrink-0 !bg-amber-100 !text-amber-900">Invited as {i.role}</span>
              </li>
            ))}
          </ul>

          {canManage ? (
            <form onSubmit={invite} className="mt-4 space-y-2">
              <label className="label">Invite a teammate by email</label>
              <div className="flex flex-wrap gap-2">
                <input className="input flex-1" type="email" required placeholder="teammate@example.com"
                  value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
                <select className="input !w-auto" value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}>
                  <option value="member">member</option>
                  <option value="admin">admin</option>
                </select>
                <button className="btn">Invite</button>
              </div>
              <p className="text-xs text-stone-600">
                We email them an invite — they sign up with that email and join automatically.
              </p>
            </form>
          ) : (
            <p className="mt-4 text-sm text-stone-600">Ask your owner or an admin to invite teammates.</p>
          )}
        </section>
      </div>
    </Shell>
  );
}
