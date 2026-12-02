import {
  ADMIN_COOKIE_NAME,
  PASS_COOKIE_NAME,
  buildSetCookieHeader,
  createSingleUseInvite,
  extractTokensFromRequest,
  generateLiveQrInvite,
  getAdminDashboardSummary,
  issueAdminSession,
  redeemInviteCode,
  revokeStudentPass,
  updateClassSessionSettings,
  verifyAccessStatus,
  verifyAdminRequest,
} from './accessControl.mjs';
import {
  handleBrainDumpRequest,
  handleQuickVoiceRequest,
  handleScanImageRequest,
} from './geminiHandler.mjs';
import { isFirebaseAdminConfigured } from './firestoreAdminRest.mjs';
import {
  getPaymentsStatus,
  handleCreateCheckoutSession,
  handleRedeemReferral,
  handleStripeWebhook,
  handleVerifyCheckoutSession,
} from './paymentsHandler.mjs';

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_PER_STUDENT = 30;
const RATE_MAX_PER_IP = 240; // Wi-Fi de clase compartido (25-35 alumnos bajo la misma IP NAT)
const aiStudentBuckets = new Map();
const aiIpBuckets = new Map();

function checkBucket(map, key, maxRequests) {
  const now = Date.now();
  const prev = map.get(key) || [];
  const active = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (active.length >= maxRequests) {
    map.set(key, active);
    return false;
  }
  active.push(now);
  map.set(key, active);
  return true;
}

function checkAiRateLimit(req) {
  const ip = getClientIp(req);
  if (!checkBucket(aiIpBuckets, ip, RATE_MAX_PER_IP)) {
    return false;
  }
  const { passToken } = extractTokensFromRequest(req);
  const fp = String(req.headers?.['x-reca-device-fp'] || '').trim().slice(0, 64);
  const studentKey = passToken ? `pass:${passToken.slice(-24)}` : fp ? `fp:${fp}` : `ip:${ip}`;
  return checkBucket(aiStudentBuckets, studentKey, RATE_MAX_PER_STUDENT);
}

export function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function readRawBody(req, maxBytes = 22 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('El archivo enviado supera el límite de 20 MB.'));
        req.destroy();
        return;
      }
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on('end', () => {
      resolve(Buffer.concat(chunks));
    });
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const raw = (await readRawBody(req)).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const err = new Error('JSON inválido en el cuerpo de la petición.');
    err.statusCode = 400;
    throw err;
  }
}

function extractBearerToken(req) {
  const auth = String(req.headers?.authorization || '').trim();
  if (/^Bearer\s+/i.test(auth)) {
    return auth.replace(/^Bearer\s+/i, '').trim();
  }
  return '';
}

function resolveRequestOrigin(req, env) {
  const configured = String(env.PUBLIC_APP_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  const proto =
    String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim() ||
    (req.socket?.encrypted ? 'https' : 'http');
  const host = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '')
    .split(',')[0]
    .trim();
  return host ? `${proto}://${host}` : 'http://localhost:5173';
}

function isSecureRequest(req) {
  const proto = String(req.headers?.['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return proto === 'https' || Boolean(req.socket?.encrypted);
}

function getClientIp(req) {
  return String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'local')
    .split(',')[0]
    .trim();
}

/**
 * Enrutador unificado `/api/*` compartido entre el servidor Node de producción y el middleware de Vite.
 */
export async function handleApiRequest(req, res, options = {}) {
  const env = options.env || process.env;
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;

  if (!pathname.startsWith('/api/')) {
    return false;
  }

  try {
    if (req.method === 'GET' && pathname === '/api/health') {
      const paymentStatus = getPaymentsStatus(env);
      sendJson(res, 200, {
        ok: true,
        service: 'reca',
        geminiConfigured: Boolean(String(env.GEMINI_API_KEY || '').trim()),
        stripeConfigured: paymentStatus.stripeConfigured,
        webhookConfigured: paymentStatus.webhookConfigured,
        firebaseAdminConfigured: isFirebaseAdminConfigured(env),
      });
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/ai/status') {
      sendJson(res, 200, {
        geminiConfigured: Boolean(String(env.GEMINI_API_KEY || '').trim()),
        model: 'gemini-3.1-flash-lite',
      });
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/payments/status') {
      sendJson(res, 200, getPaymentsStatus(env));
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/access/status') {
      const status = verifyAccessStatus(req, env);
      sendJson(res, 200, status);
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/access/admin/qr') {
      if (!verifyAdminRequest(req, env)) {
        sendJson(res, 401, { code: 'ADMIN_REQUIRED', error: 'Acceso solo para el creador.' });
        return true;
      }
      const qr = generateLiveQrInvite(resolveRequestOrigin(req, env), env);
      sendJson(res, 200, qr);
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/access/admin/summary') {
      if (!verifyAdminRequest(req, env)) {
        sendJson(res, 401, { code: 'ADMIN_REQUIRED', error: 'Acceso solo para el creador.' });
        return true;
      }
      sendJson(res, 200, getAdminDashboardSummary());
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/payments/webhook') {
      const rawBody = await readRawBody(req, 2 * 1024 * 1024);
      const signatureHeader = String(req.headers?.['stripe-signature'] || '');
      const result = await handleStripeWebhook({ rawBody, signatureHeader }, env);
      sendJson(res, 200, result);
      return true;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Método no permitido' });
      return true;
    }

    if (pathname === '/api/access/redeem') {
      const body = await readJsonBody(req);
      const { passToken } = extractTokensFromRequest(req);
      const result = redeemInviteCode(
        {
          code: body.code,
          studentName: body.studentName,
          deviceFp: body.deviceFp,
          userAgent: req.headers?.['user-agent'] || '',
          existingPassToken: passToken,
        },
        env
      );
      res.setHeader(
        'Set-Cookie',
        buildSetCookieHeader(PASS_COOKIE_NAME, result.token, {
          maxAgeSec: 365 * 24 * 60 * 60,
          secure: isSecureRequest(req),
        })
      );
      sendJson(res, 200, { ok: true, ...result });
      return true;
    }

    if (pathname === '/api/access/admin/login') {
      const body = await readJsonBody(req);
      const { token, payload } = issueAdminSession(body.pin, env);
      const secure = isSecureRequest(req);
      res.setHeader('Set-Cookie', [
        buildSetCookieHeader(ADMIN_COOKIE_NAME, token, { maxAgeSec: 90 * 24 * 60 * 60, secure }),
        buildSetCookieHeader(PASS_COOKIE_NAME, token, { maxAgeSec: 90 * 24 * 60 * 60, secure }),
      ]);
      sendJson(res, 200, { ok: true, token, role: 'admin', name: payload.name });
      return true;
    }

    if (pathname === '/api/access/admin/logout') {
      const secure = isSecureRequest(req);
      res.setHeader('Set-Cookie', [
        buildSetCookieHeader(ADMIN_COOKIE_NAME, '', { maxAgeSec: 0, secure }),
        buildSetCookieHeader(PASS_COOKIE_NAME, '', { maxAgeSec: 0, secure }),
      ]);
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (pathname === '/api/access/admin/session') {
      if (!verifyAdminRequest(req, env)) {
        sendJson(res, 401, { code: 'ADMIN_REQUIRED', error: 'Acceso solo para el creador.' });
        return true;
      }
      const body = await readJsonBody(req);
      const session = updateClassSessionSettings({
        open: typeof body.open === 'boolean' ? body.open : undefined,
        maxSeats: typeof body.maxSeats === 'number' ? body.maxSeats : undefined,
        rotateSession: Boolean(body.rotateSession),
      });
      sendJson(res, 200, { ok: true, session });
      return true;
    }

    if (pathname === '/api/access/admin/single-invite') {
      if (!verifyAdminRequest(req, env)) {
        sendJson(res, 401, { code: 'ADMIN_REQUIRED', error: 'Acceso solo para el creador.' });
        return true;
      }
      const body = await readJsonBody(req);
      const invite = createSingleUseInvite(body.label, resolveRequestOrigin(req, env), env);
      sendJson(res, 200, { ok: true, invite });
      return true;
    }

    if (pathname === '/api/access/admin/revoke') {
      if (!verifyAdminRequest(req, env)) {
        sendJson(res, 401, { code: 'ADMIN_REQUIRED', error: 'Acceso solo para el creador.' });
        return true;
      }
      const body = await readJsonBody(req);
      revokeStudentPass(body.passId);
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (pathname.startsWith('/api/ai/')) {
      const access = verifyAccessStatus(req, env);
      if (!access.authorized) {
        sendJson(res, 403, {
          code: access.status === 'expired' ? 'TRIAL_EXPIRED' : 'ACCESS_REQUIRED',
          error:
            access.status === 'expired'
              ? 'Tu prueba gratuita de 7 días ha finalizado.'
              : 'Necesitas escanear la invitación de clase para usar Reca.',
        });
        return true;
      }

      if (!checkAiRateLimit(req)) {
        sendJson(res, 429, {
          code: 'RATE_LIMIT',
          error: 'Demasiadas peticiones de IA en poco tiempo. Espera unos segundos.',
        });
        return true;
      }

      const body = await readJsonBody(req);
      const headerKey = req.headers?.['x-gemini-key'];
      const apiKeyOverride =
        typeof headerKey === 'string' && headerKey.trim() ? headerKey.trim() : undefined;
      const payload = { ...body, apiKeyOverride };
      const serverKey = String(env.GEMINI_API_KEY || '').trim();

      let result;
      if (pathname === '/api/ai/quick-voice') {
        result = await handleQuickVoiceRequest(payload, serverKey);
      } else if (pathname === '/api/ai/brain-dump') {
        result = await handleBrainDumpRequest(payload, serverKey);
      } else if (pathname === '/api/ai/scan-image') {
        result = await handleScanImageRequest(payload, serverKey);
      } else {
        sendJson(res, 404, { error: 'Endpoint de IA desconocido' });
        return true;
      }

      sendJson(res, 200, result);
      return true;
    }

    if (pathname === '/api/payments/checkout-session') {
      const body = await readJsonBody(req);
      const result = await handleCreateCheckoutSession(
        {
          ...body,
          idToken: extractBearerToken(req),
          origin: resolveRequestOrigin(req, env),
        },
        env
      );
      sendJson(res, 200, result);
      return true;
    }

    if (pathname === '/api/payments/verify-session') {
      const body = await readJsonBody(req);
      const result = await handleVerifyCheckoutSession(
        {
          ...body,
          idToken: extractBearerToken(req),
        },
        env
      );
      sendJson(res, 200, result);
      return true;
    }

    if (pathname === '/api/referrals/redeem') {
      const body = await readJsonBody(req);
      const result = await handleRedeemReferral(
        {
          ...body,
          idToken: extractBearerToken(req),
        },
        env
      );
      sendJson(res, 200, result);
      return true;
    }

    sendJson(res, 404, { error: 'Ruta de API no encontrada' });
    return true;
  } catch (err) {
    const statusCode = Number(err?.statusCode) || (err?.code === 'NO_API_KEY' ? 400 : 500);
    sendJson(res, statusCode, {
      code: err?.code || 'API_ERROR',
      error: err instanceof Error ? err.message : 'Error procesando la petición en el servidor.',
    });
    return true;
  }
}
