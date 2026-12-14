export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// Logo URLs come back relative to the API (e.g. /uploads/ws1-abc.png).
export function assetUrl(path) {
  if (!path) return null;
  return path.startsWith("http") ? path : `${API_URL}${path}`;
}

export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("smallcrm_token");
}

export function saveSession(data) {
  localStorage.setItem("smallcrm_token", data.token);
  localStorage.setItem("smallcrm_user", JSON.stringify(data.user));
  localStorage.setItem("smallcrm_workspace", JSON.stringify(data.workspace));
}

export function clearSession() {
  localStorage.removeItem("smallcrm_token");
  localStorage.removeItem("smallcrm_user");
  localStorage.removeItem("smallcrm_workspace");
}

export function getUser() {
  try { return JSON.parse(localStorage.getItem("smallcrm_user")); } catch { return null; }
}
export function getWorkspace() {
  try { return JSON.parse(localStorage.getItem("smallcrm_workspace")); } catch { return null; }
}

export async function api(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/auth")) {
    clearSession();
    window.location.href = "/login";
    throw new Error("Please log in again");
  }
  if (!res.ok) {
    let msg = "Something went wrong";
    try { msg = (await res.json()).detail || msg; } catch {}
    throw new Error(msg);
  }
  const type = res.headers.get("content-type") || "";
  return type.includes("application/json") ? res.json() : res.text();
}

export async function downloadCsv(path, filename) {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error("Download failed");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export function inr(n) {
  return "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export function waLink(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return null;
  const full = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${full}`;
}
