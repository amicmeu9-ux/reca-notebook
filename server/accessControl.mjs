import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 días exactos
export const LIVE_QR_TTL_MS = 40_000; // Cada QR proyectado caduca a los 40s (anti-foto / anti-captura)
export const LIVE_QR_ROTATE_SEC = 25; // El proyector renueva el QR cada 25s
export const SINGLE_LINK_TTL_MS = 24 * 60 * 60 * 1000; // Enlace individual de 1 uso válido 24h hasta quemarse
export const PASS_COOKIE_NAME = 'reca_pass';
export const ADMIN_COOKIE_NAME = 'reca_admin';

const STORE_PATH = path.resolve(process.cwd(), 'data', 'access-store.json');

function b64urlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function b64urlDecode(input) {
  return Buffer.from(String(input || ''), 'base64url').toString('utf8');
}

export function getAccessSecret(env = process.env) {
  const raw =
    String(env.ACCESS_SECRET || '').trim() ||
    String(env.GEMINI_API_KEY || '').trim() ||
    String(env.ADMIN_PIN || '').trim() ||
    'reca-salesians-1r-comerc-secret-v1';
  return crypto.createHash('sha256').update(`reca-hmac:${raw}`).digest();
}

export function getAdminPin(env = process.env) {
  return String(env.ADMIN_PIN || '2026').trim();
}

export function signPayload(payload, env = process.env) {
  const encoded = b64urlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', getAccessSecret(env))
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySignedToken(token, env = process.env) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expected = crypto
    .createHmac('sha256', getAccessSecret(env))
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    return JSON.parse(b64urlDecode(encoded));
  } catch {
    return null;
  }
}

export function hashDeviceSignature(deviceFp, userAgent = '') {
  const normalizedUa = String(userAgent || '')
    .toLowerCase()
    .replace(/\d+(\.\d+)*/g, '')
    .slice(0, 120);
  const cleanFp = String(deviceFp || '').trim().slice(0, 180);
  return crypto
    .createHash('sha256')
    .update(`${cleanFp}|${normalizedUa}`)
    .digest('hex')
    .slice(0, 32);
}

export function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function buildSetCookieHeader(name, value, { maxAgeSec = 31536000, secure = false } = {}) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function createDefaultStore() {
  return {
    classSession: {
      id: `cls_${crypto.randomBytes(4).toString('hex')}`,
      label: 'Salesians 1r Comerç',
      open: true,
      maxSeats: 35,
      createdAt: Date.now(),
    },
    passes: {},
    claimedDevices: {},
    revokedPassIds: {},
    singleInvites: {},
    shortCodes: {},
  };
}

let memoryStore = null;

function loadStore() {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      memoryStore = {
        ...createDefaultStore(),
        ...raw,
        classSession: { ...createDefaultStore().classSession, ...(raw.classSession || {}) },
        passes: raw.passes || {},
        claimedDevices: raw.claimedDevices || {},
        revokedPassIds: raw.revokedPassIds || {},
        singleInvites: raw.singleInvites || {},
        shortCodes: raw.shortCodes || {},
      };
      return memoryStore;
    }
  } catch {
    // Fallback a memoria limpia si el archivo está corrupto
  }
  memoryStore = createDefaultStore();
  return memoryStore;
}

function persistStore() {
  if (!memoryStore) return;
  try {
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(memoryStore, null, 2), 'utf8');
  } catch {
    // En entornos de solo lectura seguimos funcionando en memoria + HMAC
  }
}

export function resetAccessStoreForTests() {
  memoryStore = createDefaultStore();
}

export function extractTokensFromRequest(req) {
  const cookies = parseCookies(req?.headers?.cookie);
  const headerPass = String(req?.headers?.['x-reca-pass'] || '').trim();
  const headerAdmin = String(req?.headers?.['x-reca-admin'] || '').trim();
  return {
    passToken: cookies[PASS_COOKIE_NAME] || headerPass || '',
    adminToken: cookies[ADMIN_COOKIE_NAME] || headerAdmin || '',
  };
}

export function verifyAdminRequest(req, env = process.env) {
  const { adminToken } = extractTokensFromRequest(req);
  const payload = verifySignedToken(adminToken, env);
  if (!payload || payload.role !== 'admin') return null;
  if (typeof payload.exp === 'number' && Date.now() > payload.exp) return null;
  return payload;
}

export function verifyAccessStatus(req, env = process.env, now = Date.now()) {
  const store = loadStore();

  // 1. Si es el creador/admin autenticado, acceso total permanente
  const admin = verifyAdminRequest(req, env);
  if (admin) {
    return {
      authorized: true,
      role: 'admin',
      status: 'admin',
      name: admin.name || 'David (Creador)',
      passId: admin.passId || 'admin',
      expiresAt: null,
      remainingMs: null,
    };
  }

  // 2. Comprobar pase firmado de alumno (cookie HttpOnly o cabecera)
  const { passToken } = extractTokensFromRequest(req);
  if (!passToken) {
    return {
      authorized: false,
      role: 'guest',
      status: 'required',
      expiresAt: null,
      remainingMs: 0,
    };
  }

  const payload = verifySignedToken(passToken, env);
  if (!payload || !payload.passId) {
    return {
      authorized: false,
      role: 'guest',
      status: 'invalid',
      expiresAt: null,
      remainingMs: 0,
    };
  }

  if (payload.role === 'admin') {
    return {
      authorized: true,
      role: 'admin',
      status: 'admin',
      name: payload.name || 'David (Creador)',
      passId: payload.passId,
      expiresAt: null,
      remainingMs: null,
    };
  }

  if (store.revokedPassIds[payload.passId]) {
    return {
      authorized: false,
      role: 'student',
      status: 'revoked',
      name: payload.name || 'Alumno',
      passId: payload.passId,
      expiresAt: payload.expiresAt || null,
      remainingMs: 0,
    };
  }

  const expiresAt = Number(payload.expiresAt || 0);
  if (!expiresAt || now > expiresAt) {
    return {
      authorized: false,
      role: 'student',
      status: 'expired',
      name: payload.name || 'Alumno',
      passId: payload.passId,
      expiresAt,
      remainingMs: 0,
    };
  }

  // Asegurar que el pase aparezca en memoria si el servidor reinició
  if (!store.passes[payload.passId]) {
    store.passes[payload.passId] = {
      passId: payload.passId,
      name: payload.name || 'Alumno',
      deviceHash: payload.deviceHash || '',
      issuedAt: payload.issuedAt || now,
      expiresAt,
      source: payload.source || 'live_qr',
    };
    if (payload.deviceHash) {
      store.claimedDevices[payload.deviceHash] = payload.passId;
    }
    persistStore();
  }

  return {
    authorized: true,
    role: 'student',
    status: 'active',
    name: payload.name || 'Alumno',
    passId: payload.passId,
    issuedAt: payload.issuedAt,
    expiresAt,
    remainingMs: Math.max(0, expiresAt - now),
  };
}

export function issueAdminSession(pin, env = process.env, now = Date.now()) {
  const expectedPin = getAdminPin(env);
  if (String(pin || '').trim() !== expectedPin) {
    const err = new Error('PIN de creador incorrecto.');
    err.statusCode = 401;
    err.code = 'INVALID_PIN';
    throw err;
  }
  const payload = {
    role: 'admin',
    passId: 'admin_owner',
    name: 'David (Creador)',
    iat: now,
    exp: now + 90 * 24 * 60 * 60 * 1000, // 90 días
  };
  const token = signPayload(payload, env);
  return { token, payload };
}

export function generateLiveQrInvite(origin, env = process.env, now = Date.now()) {
  const store = loadStore();
  const session = store.classSession;
  const activePassesCount = Object.values(store.passes).filter(
    (p) => !store.revokedPassIds[p.passId]
  ).length;

  const invitePayload = {
    t: 'live',
    sid: session.id,
    iat: now,
    exp: now + LIVE_QR_TTL_MS,
    n: crypto.randomBytes(4).toString('hex'),
  };
  const code = signPayload(invitePayload, env);
  const shortCode = String(crypto.randomInt(100000, 1000000));
  if (!store.shortCodes) store.shortCodes = {};
  // Limpiar códigos cortos caducados para mantener ligero el almacén
  for (const [k, v] of Object.entries(store.shortCodes)) {
    if (!v || now > v.exp) delete store.shortCodes[k];
  }
  store.shortCodes[shortCode] = { code, sid: session.id, exp: invitePayload.exp };
  persistStore();

  const cleanOrigin = String(origin || 'http://localhost:8787').replace(/\/+$/, '');
  const inviteUrl = `${cleanOrigin}/?invite=${encodeURIComponent(code)}`;

  return {
    code,
    shortCode,
    inviteUrl,
    expiresAt: invitePayload.exp,
    rotateInSec: LIVE_QR_ROTATE_SEC,
    ttlSec: Math.round(LIVE_QR_TTL_MS / 1000),
    session: {
      ...session,
      claimedCount: activePassesCount,
    },
  };
}

export function createSingleUseInvite(label, origin, env = process.env, now = Date.now()) {
  const store = loadStore();
  const jti = `inv_${crypto.randomBytes(6).toString('hex')}`;
  const exp = now + SINGLE_LINK_TTL_MS;
  const cleanLabel = String(label || 'Alumno invitado').trim().slice(0, 40) || 'Alumno invitado';

  const payload = {
    t: 'single',
    jti,
    label: cleanLabel,
    iat: now,
    exp,
  };

  store.singleInvites[jti] = {
    jti,
    label: cleanLabel,
    createdAt: now,
    expiresAt: exp,
    used: false,
    usedByPassId: null,
    usedAt: null,
  };
  persistStore();

  const code = signPayload(payload, env);
  const cleanOrigin = String(origin || 'http://localhost:8787').replace(/\/+$/, '');
  return {
    jti,
    label: cleanLabel,
    code,
    inviteUrl: `${cleanOrigin}/?invite=${encodeURIComponent(code)}`,
    expiresAt: exp,
  };
}

export function updateClassSessionSettings({ open, maxSeats, rotateSession }, now = Date.now()) {
  const store = loadStore();
  if (typeof open === 'boolean') {
    store.classSession.open = open;
  }
  if (typeof maxSeats === 'number' && Number.isFinite(maxSeats)) {
    store.classSession.maxSeats = Math.max(1, Math.min(200, Math.round(maxSeats)));
  }
  if (rotateSession) {
    // Cambiar sid invalida al instante cualquier QR o código manual previo en circulación
    store.classSession.id = `cls_${crypto.randomBytes(4).toString('hex')}`;
    store.classSession.createdAt = now;
    store.shortCodes = {};
  }
  persistStore();
  return store.classSession;
}

export function revokeStudentPass(passId) {
  const store = loadStore();
  if (!passId) return false;
  store.revokedPassIds[passId] = Date.now();
  persistStore();
  return true;
}

export function getAdminDashboardSummary(now = Date.now()) {
  const store = loadStore();
  const passes = Object.values(store.passes)
    .map((p) => ({
      ...p,
      revoked: Boolean(store.revokedPassIds[p.passId]),
      expired: now > p.expiresAt,
      remainingMs: Math.max(0, p.expiresAt - now),
    }))
    .sort((a, b) => b.issuedAt - a.issuedAt);

  const singleInvites = Object.values(store.singleInvites)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 20);

  return {
    session: {
      ...store.classSession,
      claimedCount: passes.filter((p) => !p.revoked).length,
    },
    passes,
    singleInvites,
  };
}

export function redeemInviteCode(
  { code, studentName, deviceFp, userAgent, existingPassToken },
  env = process.env,
  now = Date.now()
) {
  const store = loadStore();

  // Normalizar entrada: acepta enlace completo (?invite=...), código corto de 6 dígitos o token directo
  let resolvedCode = String(code || '').trim();
  if (/^https?:\/\//i.test(resolvedCode) || resolvedCode.includes('invite=')) {
    try {
      const parsedUrl = new URL(
        resolvedCode.startsWith('http') ? resolvedCode : `https://reca.local/${resolvedCode.replace(/^\/+/, '')}`
      );
      const extracted = parsedUrl.searchParams.get('invite');
      if (extracted) resolvedCode = extracted.trim();
    } catch {
      // Continuar con el valor original
    }
  }

  const digitsOnly = resolvedCode.replace(/[\s-]+/g, '');
  if (/^\d{6}$/.test(digitsOnly)) {
    const entry = store.shortCodes?.[digitsOnly];
    if (!entry) {
      const err = new Error('Código manual no válido o caducado. Mira el nuevo código en pantalla.');
      err.statusCode = 410;
      err.code = 'INVITE_EXPIRED';
      throw err;
    }
    if (now > entry.exp) {
      delete store.shortCodes[digitsOnly];
      const err = new Error('Ese código ya caducó. Introduce el código actual de la pantalla.');
      err.statusCode = 410;
      err.code = 'INVITE_EXPIRED';
      throw err;
    }
    resolvedCode = entry.code;
  }

  // 1. Verificar firma del código QR / enlace
  const invite = verifySignedToken(resolvedCode, env);
  if (!invite || (invite.t !== 'live' && invite.t !== 'single')) {
    const err = new Error('Enlace de invitación no válido.');
    err.statusCode = 400;
    err.code = 'INVITE_INVALID';
    throw err;
  }

  // 2. Comprobar caducidad estricta del QR (anti-foto / anti-captura)
  if (!invite.exp || now > invite.exp) {
    const err = new Error(
      invite.t === 'live'
        ? 'Este código QR ya ha caducado (las fotos no sirven). Escanea el QR en directo en la pantalla.'
        : 'Este enlace de invitación ya ha caducado.'
    );
    err.statusCode = 410;
    err.code = 'INVITE_EXPIRED';
    throw err;
  }

  // 3. Si el navegador YA tenía un pase (cookie o token), impedir reiniciar los 7 días
  if (existingPassToken) {
    const existing = verifySignedToken(existingPassToken, env);
    if (existing && existing.role === 'student' && existing.passId) {
      if (store.revokedPassIds[existing.passId]) {
        const err = new Error('Tu acceso fue revocado por el administrador.');
        err.statusCode = 403;
        err.code = 'ACCESS_REVOKED';
        throw err;
      }
      if (now <= Number(existing.expiresAt || 0)) {
        return {
          alreadyActive: true,
          token: existingPassToken,
          pass: {
            passId: existing.passId,
            name: existing.name,
            issuedAt: existing.issuedAt,
            expiresAt: existing.expiresAt,
            remainingMs: Math.max(0, existing.expiresAt - now),
          },
        };
      }
      const err = new Error(
        'Ya usaste tu prueba gratuita de 7 días en este dispositivo. No se puede reactivar escaneando otro QR.'
      );
      err.statusCode = 403;
      err.code = 'ALREADY_CLAIMED';
      throw err;
    }
  }

  // 4. Comprobar huella del dispositivo (bloquea borrado de cookies o doble escaneo)
  const deviceHash = hashDeviceSignature(deviceFp, userAgent);
  const previousPassId = store.claimedDevices[deviceHash];
  if (previousPassId) {
    const prevPass = store.passes[previousPassId];
    if (prevPass && !store.revokedPassIds[previousPassId] && now <= prevPass.expiresAt) {
      // Mismo móvil escaneando de nuevo dentro de sus 7 días: le devolvemos SU pase original sin alargar fecha
      const originalToken = signPayload(
        {
          role: 'student',
          passId: prevPass.passId,
          name: prevPass.name,
          deviceHash: prevPass.deviceHash,
          issuedAt: prevPass.issuedAt,
          expiresAt: prevPass.expiresAt,
          source: prevPass.source,
        },
        env
      );
      return {
        alreadyActive: true,
        token: originalToken,
        pass: {
          passId: prevPass.passId,
          name: prevPass.name,
          issuedAt: prevPass.issuedAt,
          expiresAt: prevPass.expiresAt,
          remainingMs: Math.max(0, prevPass.expiresAt - now),
        },
      };
    }
    const err = new Error(
      'Este dispositivo ya disfrutó de la prueba gratuita de 7 días. No se puede repetir.'
    );
    err.statusCode = 403;
    err.code = 'ALREADY_CLAIMED';
    throw err;
  }

  // 5. Reglas específicas según tipo de invitación
  if (invite.t === 'live') {
    if (!store.classSession.open) {
      const err = new Error('El acceso de clase está cerrado en este momento. Pide a David que abra el QR.');
      err.statusCode = 403;
      err.code = 'SESSION_CLOSED';
      throw err;
    }
    if (invite.sid !== store.classSession.id) {
      const err = new Error('Este QR pertenece a una sesión anterior y ya no es válido.');
      err.statusCode = 410;
      err.code = 'INVITE_EXPIRED';
      throw err;
    }
    const currentSeats = Object.values(store.passes).filter(
      (p) => !store.revokedPassIds[p.passId]
    ).length;
    if (currentSeats >= store.classSession.maxSeats) {
      const err = new Error(
        `Se ha alcanzado el cupo máximo de la clase (${store.classSession.maxSeats} alumnos).`
      );
      err.statusCode = 403;
      err.code = 'SEATS_FULL';
      throw err;
    }
  } else if (invite.t === 'single') {
    const record = store.singleInvites[invite.jti];
    if (!record) {
      const err = new Error('Este enlace de un solo uso ya no está activo.');
      err.statusCode = 410;
      err.code = 'INVITE_EXPIRED';
      throw err;
    }
    if (record.used) {
      const err = new Error('Este enlace era de 1 solo uso y ya fue canjeado en otro dispositivo.');
      err.statusCode = 409;
      err.code = 'INVITE_USED';
      throw err;
    }
  }

  // 6. Emitir pase firmado inalterable de 7 días exactos
  const passId = `pass_${crypto.randomBytes(6).toString('hex')}`;
  const cleanName =
    String(studentName || invite.label || 'Alumno 1r Comerç')
      .trim()
      .slice(0, 32) || 'Alumno 1r Comerç';
  const issuedAt = now;
  const expiresAt = now + TRIAL_DURATION_MS;

  const passPayload = {
    role: 'student',
    passId,
    name: cleanName,
    deviceHash,
    issuedAt,
    expiresAt,
    source: invite.t === 'single' ? 'single_link' : 'live_qr',
  };

  const token = signPayload(passPayload, env);

  store.passes[passId] = {
    passId,
    name: cleanName,
    deviceHash,
    issuedAt,
    expiresAt,
    source: passPayload.source,
  };
  store.claimedDevices[deviceHash] = passId;

  if (invite.t === 'single' && store.singleInvites[invite.jti]) {
    store.singleInvites[invite.jti].used = true;
    store.singleInvites[invite.jti].usedByPassId = passId;
    store.singleInvites[invite.jti].usedAt = now;
  }

  persistStore();

  return {
    alreadyActive: false,
    token,
    pass: {
      passId,
      name: cleanName,
      issuedAt,
      expiresAt,
      remainingMs: TRIAL_DURATION_MS,
    },
  };
}
