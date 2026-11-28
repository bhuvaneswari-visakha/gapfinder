// In dev, Vite proxies /api to the backend. In production set VITE_API_URL to the deployed backend URL.
const BASE = import.meta.env.VITE_API_URL || "";

export async function api(path, { method = "GET", body, form } = {}) {
  const headers = {};
  const token = localStorage.getItem("gf_token");
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers["Content-Type"] = "application/json";
  const res = await fetch(BASE + path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) {
      localStorage.removeItem("gf_token");
      window.dispatchEvent(new Event("gf-logout"));
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
