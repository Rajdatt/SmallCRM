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
      applyWorkspace(ws); setMessage("Business profile saved ✅ — this prints on your invoices.");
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
      applyWorkspace(ws); setMessage("Logo saved ✅ — it will print on invoices and the feedback page.");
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
      {message && <p className="card mb-3 font-semibold text-green-700">{message}</p>}
      {error && <p className="card mb-3 font-semibold text-red-700">{error}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-1 font-black">Business profile</h2>
          <p className="mb-3 text-sm text-slate-500">
            Your company logo, address, phone and GSTIN print on every invoice
            and show on your feedback page.
          </p>
          <div className="mb-4 flex flex-wrap items-center gap-4">
            {logoUrl ? (
              <img src={logoUrl} alt="Company logo"
                className="max-h-20 max-w-[180px] rounded-xl border border-violet-100 bg-white object-contain p-2" />
            ) : (
              <div className="flex h-20 w-[180px] items-center justify-center rounded-xl border border-dashed border-violet-200 text-sm text-slate-400">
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
                  <button className="block text-sm font-bold text-red-500" onClick={removeLogo}>
                    Remove logo
                  </button>
                )}
                <p className="text-xs text-slate-500">PNG, JPG, WebP or SVG, under 2 MB.</p>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Ask your owner or an admin to change the logo.</p>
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
              : <p className="text-sm text-slate-500">Only the owner or an admin can edit the business profile.</p>}
          </form>
          {canManage && <AiUsage />}
          <h3 className="mb-1 mt-5 font-black">Feedback link</h3>
          <p className="break-all rounded-xl bg-violet-50 p-3 text-sm font-semibold">{feedbackLink}</p>
          <p className="mt-4 text-sm text-slate-500">
            SmallCRM — the simple CRM for teams of 3 to 25.
            <span className="block">3 se 25 logo ki team ke liye simple CRM.</span>
          </p>
        </section>

        <section className="card">
          <h2 className="mb-1 font-black">Team ({members.length + invited.length}/{maxMembers})</h2>
          <p className="mb-3 text-sm text-slate-500">
            Owner and admins can invite, remove and change roles. Members use the CRM.
          </p>
          <ul className="space-y-2">
            {members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-violet-50 px-3 py-2">
                <span className="flex-1">
                  <span className="font-bold">{m.name}</span>
                  <span className="block text-xs text-slate-500">{m.email}</span>
                </span>
                {canManage && m.role !== "owner" ? (
                  <>
                    <select className="input !w-auto !py-1 text-sm" value={m.role}
                      onChange={(e) => changeRole(m, e.target.value)}>
                      <option value="member">member</option>
                      <option value="admin">admin</option>
                    </select>
                    <button className="text-sm font-bold text-red-500" onClick={() => remove(m)}>Remove</button>
                  </>
                ) : (
                  <span className="chip">{m.role}</span>
                )}
              </li>
            ))}
            {invited.map((i) => (
              <li key={i.id} className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-sm">
                <span>{i.email}</span>
                <span className="chip !bg-amber-100 !text-amber-800">invited · {i.role}</span>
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
              <p className="text-xs text-slate-500">
                We email them an invite — they sign up with that email and join automatically.
              </p>
            </form>
          ) : (
            <p className="mt-4 text-sm text-slate-500">Ask your owner or an admin to invite teammates.</p>
          )}
        </section>
      </div>
    </Shell>
  );
}
