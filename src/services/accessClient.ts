const PASS_STORAGE_KEY = 'reca_access_pass_token_v1';
const ADMIN_STORAGE_KEY = 'reca_access_admin_token_v1';
const DEVICE_FP_KEY = 'reca_device_fp_v1';

export interface AccessStatusResponse {
  authorized: boolean;
  role: 'admin' | 'student' | 'guest';
  status: 'admin' | 'active' | 'expired' | 'revoked' | 'required' | 'invalid';
  name?: string;
  passId?: string;
  issuedAt?: number;
  expiresAt: number | null;
  remainingMs: number | null;
}

export interface LiveQrResponse {
  code: string;
  shortCode: string;
  inviteUrl: string;
  expiresAt: number;
  rotateInSec: number;
  ttlSec: number;
  session: {
    id: string;
    label: string;
    open: boolean;
    maxSeats: number;
    claimedCount: number;
  };
}

export interface AdminStudentPass {
  passId: string;
  name: string;
  issuedAt: number;
  expiresAt: number;
  remainingMs: number;
  source: 'live_qr' | 'single_link';
  revoked: boolean;
  expired: boolean;
}

export interface AdminSingleInvite {
  jti: string;
  label: string;
  createdAt: number;
  expiresAt: number;
  used: boolean;
  usedAt: number | null;
}

export interface AdminSummaryResponse {
  session: {
    id: string;
    label: string;
    open: boolean;
    maxSeats: number;
    claimedCount: number;
  };
  passes: AdminStudentPass[];
  singleInvites: AdminSingleInvite[];
}

export function getStoredPassToken(): string {
  try {
    return localStorage.getItem(PASS_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredPassToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(PASS_STORAGE_KEY, token);
    else localStorage.removeItem(PASS_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getStoredAdminToken(): string {
  try {
    return localStorage.getItem(ADMIN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredAdminToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(ADMIN_STORAGE_KEY, token);
    else localStorage.removeItem(ADMIN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getAccessAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const pass = getStoredPassToken();
  const admin = getStoredAdminToken();
  if (pass) headers['x-reca-pass'] = pass;
  if (admin) headers['x-reca-admin'] = admin;
  return headers;
}

export function getOrCreateDeviceFingerprint(): string {
  try {
    const existing = localStorage.getItem(DEVICE_FP_KEY);
    if (existing) return existing;
  } catch {
    // ignore
  }

  const traits = [
    typeof navigator !== 'undefined' ? navigator.platform : '',
    typeof navigator !== 'undefined' ? navigator.language : '',
    typeof navigator !== 'undefined' ? String(navigator.hardwareConcurrency || '') : '',
    typeof screen !== 'undefined' ? `${screen.width}x${screen.height}x${screen.colorDepth}` : '',
    Intl.DateTimeFormat().resolvedOptions().timeZone || '',
  ].join('|');

  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

  const fp = `${traits}#${rand}`;
  try {
    localStorage.setItem(DEVICE_FP_KEY, fp);
  } catch {
    // ignore
  }
  return fp;
}

export function formatRemainingTrial(remainingMs: number | null | undefined): string {
  if (!remainingMs || remainingMs <= 0) return '0h';
  const totalHours = Math.floor(remainingMs / (60 * 60 * 1000));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days >= 1) return `${days}d ${hours}h`;
  const mins = Math.max(1, Math.floor((remainingMs % (60 * 60 * 1000)) / 60000));
  return `${hours}h ${mins}m`;
}

export async function fetchAccessStatus(): Promise<AccessStatusResponse> {
  const res = await fetch('/api/access/status', {
    credentials: 'same-origin',
    headers: getAccessAuthHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      authorized: false,
      role: 'guest',
      status: 'required',
      expiresAt: null,
      remainingMs: 0,
    };
  }
  return data as AccessStatusResponse;
}

export async function redeemInvite(params: {
  code: string;
  studentName: string;
}): Promise<{
  alreadyActive: boolean;
  token: string;
  pass: { passId: string; name: string; issuedAt: number; expiresAt: number; remainingMs: number };
}> {
  const res = await fetch('/api/access/redeem', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...getAccessAuthHeaders(),
    },
    body: JSON.stringify({
      code: params.code,
      studentName: params.studentName,
      deviceFp: getOrCreateDeviceFingerprint(),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'No se pudo activar la invitación.') as Error & { code?: string };
    err.code = data.code;
    throw err;
  }
  if (data.token) {
    setStoredPassToken(data.token);
  }
  return data;
}

export async function adminLogin(pin: string): Promise<{ token: string; name: string }> {
  const res = await fetch('/api/access/admin/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'PIN incorrecto.');
  }
  if (data.token) {
    setStoredAdminToken(data.token);
    setStoredPassToken(data.token);
  }
  return data;
}

export async function adminLogout(): Promise<void> {
  setStoredAdminToken(null);
  setStoredPassToken(null);
  await fetch('/api/access/admin/logout', {
    method: 'POST',
    credentials: 'same-origin',
  }).catch(() => {});
}

export async function fetchLiveQr(): Promise<LiveQrResponse> {
  const res = await fetch('/api/access/admin/qr', {
    credentials: 'same-origin',
    headers: getAccessAuthHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'No se pudo generar el QR en directo.');
  }
  return data as LiveQrResponse;
}

export async function fetchAdminSummary(): Promise<AdminSummaryResponse> {
  const res = await fetch('/api/access/admin/summary', {
    credentials: 'same-origin',
    headers: getAccessAuthHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'No se pudo cargar el resumen de clase.');
  }
  return data as AdminSummaryResponse;
}

export async function updateAdminSession(payload: {
  open?: boolean;
  maxSeats?: number;
  rotateSession?: boolean;
}): Promise<void> {
  const res = await fetch('/api/access/admin/session', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...getAccessAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'No se pudo actualizar la sesión de clase.');
  }
}

export async function createSingleInvite(label: string): Promise<{
  jti: string;
  label: string;
  inviteUrl: string;
  expiresAt: number;
}> {
  const res = await fetch('/api/access/admin/single-invite', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...getAccessAuthHeaders(),
    },
    body: JSON.stringify({ label }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'No se pudo crear el enlace de un solo uso.');
  }
  return data.invite;
}

export async function revokePass(passId: string): Promise<void> {
  const res = await fetch('/api/access/admin/revoke', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...getAccessAuthHeaders(),
    },
    body: JSON.stringify({ passId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'No se pudo revocar el acceso.');
  }
}
