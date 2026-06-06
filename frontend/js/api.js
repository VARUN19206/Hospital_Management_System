// Shared API helper
const API_BASE = '/api';

function getToken() { return localStorage.getItem('hms_token'); }
function getUser()  { try { return JSON.parse(localStorage.getItem('hms_user') || 'null'); } catch { return null; } }
function setAuth(token, user) {
  localStorage.setItem('hms_token', token);
  localStorage.setItem('hms_user', JSON.stringify(user));
}
function clearAuth() {
  localStorage.removeItem('hms_token');
  localStorage.removeItem('hms_user');
}

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API_BASE + path, { ...opts, headers });
  if (!res.ok) {
    let msg = 'Request failed';
    try { msg = (await res.json()).error || msg; } catch {}
    throw new Error(msg);
  }
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : res;
}

function requireRole(role) {
  const u = getUser();
  if (!u || u.role !== role) { window.location.href = '/'; }
  return u;
}

function logout() { clearAuth(); window.location.href = '/'; }
