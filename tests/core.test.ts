import { describe, expect, it } from 'vitest';
import { BRAND_CONFIG, formatCurrencyAmount } from '../src/config/brand';
import {
  detectModuleForTask,
  getDayBeforeNextClassISO,
  getTodayUniqueModules,
  resolveDefaultScheduleDay,
} from '../src/config/classroomData';
import { parseTextToTasksLocally } from '../src/utils/localTaskParser';
import { formatShortDateEs, getTomorrowUrgencyInfo } from '../src/utils/taskPriority';
import type { NotebookTask } from '../src/types/notebook';
import { addDaysISO, formatDueDateEs, getDailyCooldownStatus, getTodayISO } from '../src/utils/dateUtils';
import { buildBackupJson, parseBackupJson } from '../src/utils/backupUtils';
import { buildIcsContent } from '../src/utils/icsUtils';
import {
  buildReminderKey,
  findDueReminders,
  formatReminderMessage,
} from '../src/utils/reminderUtils';
import { summarizeTaskTitle } from '../src/utils/taskTitleUtils';
import { canRedeemPendingReferral, normalizeReferralCode } from '../src/utils/referralUtils';
import {
  handleBrainDumpRequest,
  handleQuickVoiceRequest,
  handleScanImageRequest,
  parseStructuredInteractionOutput,
  shouldFallbackModelError,
  stripBase64Prefix,
} from '../server/geminiHandler.mjs';
import {
  decodeFirestoreFields,
  encodeFirestoreValue,
  parseServiceAccountInput,
} from '../server/firestoreAdminRest.mjs';
import {
  getPaymentsStatus,
  handleCreateCheckoutSession,
  verifyStripeSignature,
} from '../server/paymentsHandler.mjs';
import {
  LIVE_QR_TTL_MS,
  TRIAL_DURATION_MS,
  createSingleUseInvite,
  generateLiveQrInvite,
  redeemInviteCode,
  resetAccessStoreForTests,
  revokeStudentPass,
  updateClassSessionSettings,
  verifyAccessStatus,
} from '../server/accessControl.mjs';
import crypto from 'node:crypto';

describe('Brand & Currency', () => {
  it('usa Reca y Tomas como identidad configurada', () => {
    expect(BRAND_CONFIG.appName).toBe('Reca');
    expect(BRAND_CONFIG.wakePhraseDisplay).toBe('Oye Reca');
    expect(BRAND_CONFIG.currency.nameSingular).toBe('Toma');
    expect(BRAND_CONFIG.currency.namePlural).toBe('Tomas');
  });

  it('formatea cantidades en singular y plural correctamente', () => {
    expect(formatCurrencyAmount(0)).toBe('0 tomas');
    expect(formatCurrencyAmount(1)).toBe('1 toma');
    expect(formatCurrencyAmount(20)).toBe('20 tomas');
  });
});

describe('summarizeTaskTitle', () => {
  it('limpia muletillas y frase de activación Oye Reca / Oye Notebook', () => {
    expect(summarizeTaskTitle('Oye Reca tengo que estudiar álgebra hoy')).toBe('Estudiar álgebra');
    expect(summarizeTaskTitle('Oye notebook recuérdame comprar café el viernes a las 10')).toBe('Comprar café');
  });

  it('usa fallback cuando la entrada queda vacía', () => {
    expect(summarizeTaskTitle('   ')).toBe('Nueva tarea');
  });
});

describe('dateUtils', () => {
  it('formatea fechas relativas respecto a hoy', () => {
    const today = getTodayISO();
    const tomorrow = addDaysISO(today, 1);

    expect(formatDueDateEs(null)).toEqual({ label: 'Sin fecha', tone: 'none' });
    expect(formatDueDateEs(today, '18:00')).toEqual({ label: 'Hoy · 18:00', tone: 'today' });
    expect(formatDueDateEs(tomorrow)).toEqual({ label: 'Mañana', tone: 'soon' });
  });

  it('calcula correctamente el cooldown diario de 24h', () => {
    const now = Date.UTC(2026, 10, 11, 15, 0, 0);
    expect(getDailyCooldownStatus(null, now).canClaim).toBe(true);

    const recent = new Date(now - 2 * 60 * 60 * 1000).toISOString();
    const blocked = getDailyCooldownStatus(recent, now);
    expect(blocked.canClaim).toBe(false);
    expect(blocked.label).toBe('22h 00m 00s');

    const expired = new Date(now - 25 * 60 * 60 * 1000).toISOString();
    expect(getDailyCooldownStatus(expired, now).canClaim).toBe(true);
  });
});

describe('buildIcsContent', () => {
  const sampleTasks: NotebookTask[] = [
    {
      id: 'task_exam_1',
      title: 'Parcial de Física',
      category: 'Estudios',
      dueDate: '2026-11-18',
      dueTime: '10:30',
      isExam: true,
      completed: false,
      completedAt: null,
      source: 'scanner',
      notes: 'Aula 204, Temas 1;2',
      createdAt: '2026-11-11T10:00:00Z',
    },
    {
      id: 'task_all_day_2',
      title: 'Café y cuaderno',
      category: 'Casa',
      dueDate: '2026-11-12',
      dueTime: null,
      isExam: false,
      completed: false,
      completedAt: null,
      source: 'voice_quick',
      notes: null,
      createdAt: '2026-11-11T10:00:00Z',
    },
    {
      id: 'task_nodate_3',
      title: 'Sin fecha',
      category: 'Personal',
      dueDate: null,
      dueTime: null,
      isExam: false,
      completed: false,
      completedAt: null,
      source: 'manual',
      notes: null,
      createdAt: '2026-11-11T10:00:00Z',
    },
  ];

  it('genera VEVENT con hora para exámenes, todo el día sin hora, y omite tareas sin fecha', () => {
    const ics = buildIcsContent(sampleTasks, 'Reca');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('X-WR-CALNAME:Reca');
    expect(ics).toContain('SUMMARY:[Examen] Parcial de Física');
    expect(ics).toContain('DTSTART:20261118T103000');
    expect(ics).toContain('DTEND:20261118T113000');
    expect(ics).toContain('TRIGGER:-PT2H');
    expect(ics).toContain('Notas: Aula 204\\, Temas 1\\;2');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261112');
    expect(ics).toContain('DTEND;VALUE=DATE:20261113');
    expect(ics).not.toContain('task_nodate_3');
    expect(ics).toContain('END:VCALENDAR');
  });
});

describe('server/geminiHandler local fallback', () => {
  it('extrae una nota rápida en modo demo', async () => {
    const res = (await handleQuickVoiceRequest({
      text: 'Oye Reca examen de Historia mañana a las 09:00',
      todayISO: '2026-11-11',
    })) as { mode: string; tasks: Array<{ title: string; dueDate: string | null; dueTime: string | null; isExam: boolean }> };

    expect(res.mode).toBe('demo');
    expect(res.tasks).toHaveLength(1);
    expect(res.tasks[0].isExam).toBe(true);
    expect(res.tasks[0].dueDate).toBe('2026-11-12');
    expect(res.tasks[0].dueTime).toBe('09:00');
  });

  it('separa varias tareas en vaciado mental local', async () => {
    const res = (await handleBrainDumpRequest({
      transcript: 'Comprar café hoy, también repasar cálculo mañana y pedir cita médica',
      todayISO: '2026-11-11',
    })) as { mode: string; tasks: Array<{ category: string }> };

    expect(res.mode).toBe('demo');
    expect(res.tasks.length).toBeGreaterThanOrEqual(3);
  });

  it('permite pizarra de ejemplo sin clave y exige API key para fotos reales', async () => {
    const demo = (await handleScanImageRequest({
      imageBase64: 'ZmFrZQ==',
      mimeType: 'image/jpeg',
      isSampleWhiteboard: true,
      todayISO: '2026-11-11',
    })) as { mode: string; tasks: unknown[] };

    expect(demo.mode).toBe('demo');
    expect(demo.tasks.length).toBeGreaterThan(0);

    await expect(
      handleScanImageRequest({
        imageBase64: 'ZmFrZQ==',
        mimeType: 'image/jpeg',
        isSampleWhiteboard: false,
        todayISO: '2026-11-11',
      })
    ).rejects.toMatchObject({ code: 'NO_API_KEY' });
  });
});

describe('findDueReminders', () => {
  const nowLocal = new Date(2026, 10, 11, 10, 0, 0, 0).getTime();

  const tasks: NotebookTask[] = [
    {
      id: 't_soon',
      title: 'Entregar práctica',
      category: 'Estudios',
      dueDate: '2026-11-11',
      dueTime: '10:25',
      isExam: false,
      completed: false,
      completedAt: null,
      source: 'manual',
      notes: null,
      createdAt: '2026-11-11T08:00:00Z',
    },
    {
      id: 't_too_far',
      title: 'Comprar pan',
      category: 'Casa',
      dueDate: '2026-11-11',
      dueTime: '10:45',
      isExam: false,
      completed: false,
      completedAt: null,
      source: 'manual',
      notes: null,
      createdAt: '2026-11-11T08:00:00Z',
    },
    {
      id: 't_exam_window',
      title: 'Parcial de Física',
      category: 'Estudios',
      dueDate: '2026-11-11',
      dueTime: '11:30',
      isExam: true,
      completed: false,
      completedAt: null,
      source: 'scanner',
      notes: null,
      createdAt: '2026-11-11T08:00:00Z',
    },
    {
      id: 't_done',
      title: 'Ya completada',
      category: 'Personal',
      dueDate: '2026-11-11',
      dueTime: '10:10',
      isExam: false,
      completed: true,
      completedAt: '2026-11-11T09:00:00Z',
      source: 'manual',
      notes: null,
      createdAt: '2026-11-11T08:00:00Z',
    },
  ];

  it('detecta ventanas de 30 min para tareas, 2 h para exámenes e ignora completadas o lejanas', () => {
    const due = findDueReminders(tasks, nowLocal, new Set());
    expect(due.map((item) => item.task.id)).toEqual(['t_soon', 't_exam_window']);
    expect(due[0].minutesLeft).toBe(25);
    expect(formatReminderMessage(due[1])).toBe('Examen en 90 min: «Parcial de Física»');
  });

  it('evita duplicados usando las claves ya notificadas', () => {
    const sent = new Set([buildReminderKey(tasks[0])]);
    const due = findDueReminders(tasks, nowLocal, sent);
    expect(due.map((item) => item.task.id)).toEqual(['t_exam_window']);
  });
});

describe('backupUtils (Zod)', () => {
  it('exporta e importa copias JSON válidas conservando los datos clave', () => {
    const source: NotebookTask[] = [
      {
        id: 't_1',
        title: 'Examen Álgebra',
        category: 'Estudios',
        dueDate: '2026-11-15',
        dueTime: '09:30',
        isExam: true,
        completed: false,
        completedAt: null,
        source: 'scanner',
        notes: 'Aula 12',
        createdAt: '2026-11-11T09:00:00Z',
      },
    ];

    const json = buildBackupJson(source);
    const parsed = parseBackupJson(json);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.tasks).toEqual([
        {
          title: 'Examen Álgebra',
          category: 'Estudios',
          dueDate: '2026-11-15',
          dueTime: '09:30',
          isExam: true,
          notes: 'Aula 12',
        },
      ]);
    }
  });

  it('rechaza JSON corrupto o esquemas incompatibles con mensajes claros', () => {
    expect(parseBackupJson('{no-valido').ok).toBe(false);
    expect(parseBackupJson(JSON.stringify({ version: 2, app: 'Reca', tasks: [] })).ok).toBe(false);
    expect(
      parseBackupJson(
        JSON.stringify({
          version: 1,
          app: 'Reca',
          exportedAt: '2026-11-11T10:00:00Z',
          tasks: [{ title: 'Mal formato', dueDate: '15/11/2026' }],
        })
      ).ok
    ).toBe(false);
  });
});

describe('referralUtils', () => {
  it('valida códigos de invitación RC y NB normalizados', () => {
    expect(normalizeReferralCode(' rc-9a2f ')).toBe('RC-9A2F');
    expect(normalizeReferralCode('NB-AB12')).toBe('NB-AB12');
    expect(normalizeReferralCode('invalid')).toBeNull();
  });

  it('permite canjear códigos ajenos una vez y bloquea autoinvitación o duplicados', () => {
    expect(
      canRedeemPendingReferral({
        pendingCode: 'rc-amig9',
        ownReferralCode: 'RC-PROPIO',
        alreadyRedeemedCode: null,
      })
    ).toEqual({ eligible: true, code: 'RC-AMIG9' });

    expect(
      canRedeemPendingReferral({
        pendingCode: 'RC-PROPIO',
        ownReferralCode: 'RC-PROPIO',
        alreadyRedeemedCode: null,
      }).reason
    ).toBe('self');

    expect(
      canRedeemPendingReferral({
        pendingCode: 'RC-AMIG9',
        ownReferralCode: 'RC-PROPIO',
        alreadyRedeemedCode: 'RC-OTRO1',
      }).reason
    ).toBe('already_redeemed');
  });
});

describe('geminiHandler helpers', () => {
  it('limpia prefijos data URL en base64 y valida salidas estructuradas', () => {
    expect(stripBase64Prefix('data:image/jpeg;base64, /9j/4AAQ ')).toBe('/9j/4AAQ');
    expect(stripBase64Prefix('AQID')).toBe('AQID');

    expect(
      parseStructuredInteractionOutput({
        output_text: '```json\n{"summary":"Ok","transcript":"Hola","tasks":[]}\n```',
      })
    ).toEqual({ summary: 'Ok', transcript: 'Hola', tasks: [] });

    expect(
      parseStructuredInteractionOutput({
        outputs: [{ type: 'text', text: '{"summary":"S","transcript":"T","tasks":[]}' }],
      })
    ).toEqual({ summary: 'S', transcript: 'T', tasks: [] });

    expect(() =>
      parseStructuredInteractionOutput({ errors: [{ message: 'Cuota excedida' }] })
    ).toThrow('Cuota excedida');
    expect(() => parseStructuredInteractionOutput({ output_text: '' })).toThrow('respuesta vacía');
  });

  it('decide correctamente cuándo hacer fallback a otro modelo Flash', () => {
    expect(shouldFallbackModelError({ status: 503, message: 'high demand' })).toBe(true);
    expect(shouldFallbackModelError({ status: 429, message: 'rate limit' })).toBe(true);
    expect(shouldFallbackModelError({ name: 'APIConnectionTimeoutError', message: 'Request timed out' })).toBe(true);
    expect(shouldFallbackModelError({ status: 401, message: 'API key not valid' })).toBe(false);
    expect(shouldFallbackModelError({ status: 403, message: 'Forbidden' })).toBe(false);
  });
});

describe('firestoreAdminRest helpers', () => {
  it('parsea credenciales de servicio JSON planas o en base64 y normaliza private_key', () => {
    const sample = {
      project_id: 'reca-demo',
      client_email: 'sa@reca-demo.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n',
    };
    const rawJson = JSON.stringify(sample);
    const parsedDirect = parseServiceAccountInput(rawJson);
    expect(parsedDirect?.project_id).toBe('reca-demo');
    expect(parsedDirect?.private_key).toContain('\nABC\n');

    const b64 = Buffer.from(rawJson, 'utf8').toString('base64');
    const parsedB64 = parseServiceAccountInput(b64);
    expect(parsedB64?.client_email).toBe(sample.client_email);

    expect(parseServiceAccountInput('{"project_id":"incompleto"}')).toBeNull();
    expect(parseServiceAccountInput('')).toBeNull();
  });

  it('codifica y decodifica tipos de valor Firestore REST correctamente', () => {
    const encoded = {
      uid: encodeFirestoreValue('user-1'),
      sparkBalance: encodeFirestoreValue(150),
      ratio: encodeFirestoreValue(1.5),
      active: encodeFirestoreValue(true),
      deletedAt: encodeFirestoreValue(null),
      tags: encodeFirestoreValue(['a', 'b']),
      meta: encodeFirestoreValue({ tier: 'pro' }),
    };

    expect(decodeFirestoreFields(encoded)).toEqual({
      uid: 'user-1',
      sparkBalance: 150,
      ratio: 1.5,
      active: true,
      deletedAt: null,
      tags: ['a', 'b'],
      meta: { tier: 'pro' },
    });
  });
});

describe('paymentsHandler helpers', () => {
  it('verifica Stripe-Signature HMAC-SHA256 válida, rechaza manipulaciones y expiradas', () => {
    const webhookSecret = 'whsec_test_secret_123';
    const rawBody = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });
    const nowSec = 1_800_000_000;
    const sig = crypto
      .createHmac('sha256', webhookSecret)
      .update(`${nowSec}.${rawBody}`)
      .digest('hex');

    expect(
      verifyStripeSignature({
        rawBody,
        signatureHeader: `t=${nowSec},v1=${sig}`,
        webhookSecret,
        nowSeconds: nowSec + 10,
      })
    ).toBe(true);

    expect(
      verifyStripeSignature({
        rawBody: `${rawBody} `,
        signatureHeader: `t=${nowSec},v1=${sig}`,
        webhookSecret,
        nowSeconds: nowSec + 10,
      })
    ).toBe(false);

    expect(
      verifyStripeSignature({
        rawBody,
        signatureHeader: `t=${nowSec},v1=${sig}`,
        webhookSecret,
        nowSeconds: nowSec + 600,
      })
    ).toBe(false);
  });

  it('reporta estado demo sin Stripe y valida packId en checkout', async () => {
    const status = getPaymentsStatus({});
    expect(status.mode).toBe('demo');
    expect(status.stripeConfigured).toBe(false);
    expect(status.packs.length).toBeGreaterThanOrEqual(2);

    const demoCheckout = await handleCreateCheckoutSession({ packId: 'pack_500' }, {});
    expect(demoCheckout.mode).toBe('demo');

    await expect(handleCreateCheckoutSession({ packId: 'inexistente' }, {})).rejects.toThrow(
      'Paquete de recarga no válido'
    );
  });
});

describe('server/accessControl (QR anti-foto y prueba de 7 días)', () => {
  const testEnv = { ACCESS_SECRET: 'test-salesians-secret', ADMIN_PIN: '2026' };

  it('activa pase de 7 días con QR en directo y rechaza fotos caducadas tras 40s', () => {
    resetAccessStoreForTests();
    const t0 = Date.UTC(2026, 11, 1, 10, 0, 0);
    const qr = generateLiveQrInvite('https://reca.test', testEnv, t0);

    // Alumno 1 escanea en directo (5s después) -> OK, 7 días exactos
    const res = redeemInviteCode(
      {
        code: qr.code,
        studentName: 'Marc',
        deviceFp: 'iphone-marc-1',
        userAgent: 'Safari/18',
      },
      testEnv,
      t0 + 5_000
    );
    expect(res.alreadyActive).toBe(false);
    expect(res.pass.expiresAt - res.pass.issuedAt).toBe(TRIAL_DURATION_MS);

    // Alguien hizo foto del QR y la intenta escanear 45s después -> RECHAZADO
    expect(() =>
      redeemInviteCode(
        {
          code: qr.code,
          studentName: 'FotoAmigo',
          deviceFp: 'android-amigo-2',
          userAgent: 'Chrome/130',
        },
        testEnv,
        t0 + LIVE_QR_TTL_MS + 5_000
      )
    ).toThrow(/caducado/i);
  });

  it('impide que un mismo dispositivo reinicie los 7 días tras caducar o volver a escanear', () => {
    resetAccessStoreForTests();
    const t0 = Date.UTC(2026, 11, 1, 10, 0, 0);
    const qr1 = generateLiveQrInvite('https://reca.test', testEnv, t0);

    const first = redeemInviteCode(
      { code: qr1.code, studentName: 'Lucía', deviceFp: 'pixel-lucia', userAgent: 'Chrome' },
      testEnv,
      t0 + 1_000
    );

    // 8 días después su pase está caducado y escanea un QR nuevo en directo -> BLOQUEADO
    const tAfter8Days = t0 + TRIAL_DURATION_MS + 24 * 60 * 60 * 1000;
    const statusExpired = verifyAccessStatus(
      { headers: { 'x-reca-pass': first.token } },
      testEnv,
      tAfter8Days
    );
    expect(statusExpired.authorized).toBe(false);
    expect(statusExpired.status).toBe('expired');

    const qr2 = generateLiveQrInvite('https://reca.test', testEnv, tAfter8Days);
    expect(() =>
      redeemInviteCode(
        {
          code: qr2.code,
          studentName: 'Lucía otra vez',
          deviceFp: 'pixel-lucia',
          userAgent: 'Chrome',
          existingPassToken: first.token,
        },
        testEnv,
        tAfter8Days + 1_000
      )
    ).toThrow(/7 días/i);
  });

  it('quema enlaces de 1 solo uso tras el primer dispositivo y respeta puerta cerrada / revocación', () => {
    resetAccessStoreForTests();
    const t0 = Date.UTC(2026, 11, 1, 10, 0, 0);
    const single = createSingleUseInvite('Profe', 'https://reca.test', testEnv, t0);

    const claimed = redeemInviteCode(
      { code: single.code, studentName: 'Profe', deviceFp: 'ipad-profe', userAgent: 'Safari' },
      testEnv,
      t0 + 2_000
    );
    expect(claimed.pass.name).toBe('Profe');

    // Segundo dispositivo con el mismo enlace de 1 uso -> BLOQUEADO
    expect(() =>
      redeemInviteCode(
        { code: single.code, studentName: 'Intruso', deviceFp: 'pc-intruso', userAgent: 'Edge' },
        testEnv,
        t0 + 3_000
      )
    ).toThrow(/1 solo uso/i);

    // Revocar pase -> deja de estar autorizado inmediatamente
    revokeStudentPass(claimed.pass.passId);
    const revokedStatus = verifyAccessStatus(
      { headers: { 'x-reca-pass': claimed.token } },
      testEnv,
      t0 + 5_000
    );
    expect(revokedStatus.authorized).toBe(false);
    expect(revokedStatus.status).toBe('revoked');

    // Cerrar puerta de clase -> bloquea QRs en directo
    updateClassSessionSettings({ open: false }, t0 + 6_000);
    const qrClosed = generateLiveQrInvite('https://reca.test', testEnv, t0 + 7_000);
    expect(() =>
      redeemInviteCode(
        { code: qrClosed.code, studentName: 'Tarde', deviceFp: 'movil-tarde', userAgent: 'Chrome' },
        testEnv,
        t0 + 8_000
      )
    ).toThrow(/cerrado/i);
  });

  it('permite activar con código manual de 6 dígitos en directo y lo bloquea al caducar (40s)', () => {
    resetAccessStoreForTests();
    const t0 = Date.UTC(2026, 11, 1, 10, 0, 0);
    const qr = generateLiveQrInvite('https://reca.test', testEnv, t0);
    expect(qr.shortCode).toMatch(/^\d{6}$/);

    // Funciona con espacios (ej. "482 915") dentro de los 40s
    const formatted = `${qr.shortCode.slice(0, 3)} ${qr.shortCode.slice(3)}`;
    const claimed = redeemInviteCode(
      { code: formatted, studentName: 'Pau', deviceFp: 'galaxy-pau', userAgent: 'Chrome' },
      testEnv,
      t0 + 10_000
    );
    expect(claimed.pass.name).toBe('Pau');

    // Caduca tras 40s igual que el QR
    expect(() =>
      redeemInviteCode(
        { code: qr.shortCode, studentName: 'Tarde', deviceFp: 'iphone-tarde', userAgent: 'Safari' },
        testEnv,
        t0 + LIVE_QR_TTL_MS + 1_000
      )
    ).toThrow(/caduc/i);
  });
});

describe('Salesians 1º Comercio — Módulos, urgencia real y reprogramación A medias', () => {
  it('detecta el módulo específico (Inglés, Marketing) en vez de etiqueta genérica', () => {
    expect(detectModuleForTask({ title: 'Acabar lo de inglés de ayer', category: 'Estudios' }).label).toBe('Inglés');
    expect(detectModuleForTask({ title: 'El viernes examen marketing', category: 'Estudios' }).label).toBe('Marketing');
    expect(detectModuleForTask({ title: 'Cita dental', category: 'Personal' }).label).toBe('Personal');
  });

  it('solo dice Mañana a primera hora para 08:00-09:00 y usa Examen mañana / Prioridad para 10:30', () => {
    const today = '2026-12-02';
    const baseTask: NotebookTask = {
      id: 't1',
      title: 'Prueba',
      category: 'Estudios',
      dueDate: '2026-12-03',
      dueTime: '08:30',
      isExam: true,
      completed: false,
      source: 'manual',
      createdAt: '2026-12-02T10:00:00Z',
    };

    expect(getTomorrowUrgencyInfo(baseTask, today)).toEqual({
      label: 'Mañana a primera hora',
      isCoralCritical: true,
    });
    expect(getTomorrowUrgencyInfo({ ...baseTask, dueTime: '10:30', isExam: true }, today)).toEqual({
      label: 'Examen mañana',
      isCoralCritical: true,
    });
    expect(getTomorrowUrgencyInfo({ ...baseTask, dueTime: '10:30', isExam: false }, today)).toEqual({
      label: 'Prioridad para mañana',
      isCoralCritical: false,
    });
  });

  it('reprograma A medias al día previo a la siguiente clase del módulo en el horario', () => {
    // 2026-12-02 es miércoles -> próxima clase de Marketing es viernes 2026-12-04 -> día previo = jueves 2026-12-03
    const marketingNext = getDayBeforeNextClassISO('marketing', '2026-12-02');
    expect(marketingNext.targetISO).toBe('2026-12-03');
    expect(marketingNext.nextClassDayName).toBe('Viernes');

    // Próxima clase de Inglés desde miércoles 2026-12-02 es martes 2026-12-08 -> día previo = lunes 2026-12-07
    const inglesNext = getDayBeforeNextClassISO('ingles', '2026-12-02');
    expect(inglesNext.targetISO).toBe('2026-12-07');
    expect(inglesNext.nextClassDayName).toBe('Martes');
  });

  it('formatea fechas cortas en castellano sin mostrar YYYY-MM-DD crudo', () => {
    expect(formatShortDateEs('2026-12-02', null, '2026-12-02')).toBe('Hoy');
    expect(formatShortDateEs('2026-12-03', null, '2026-12-02')).toBe('Mañana');
    const formatted = formatShortDateEs('2026-12-07', null, '2026-12-02');
    expect(formatted).not.toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(formatted.toLowerCase()).toContain('7');
    expect(formatted.toLowerCase()).toContain('dic');
  });

  it('limpia referencias temporales al inicio del título y evita duplicados de examen', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const res = await handleBrainDumpRequest({
        transcript: 'acabar lo de inglés de ayer y el viernes examen marketing',
        today: '2026-12-02',
      });
      expect(res.tasks.length).toBe(2);
      const titles = res.tasks.map((t: { title: string }) => t.title.toLowerCase());
      expect(titles.some((t: string) => t.startsWith('el viernes'))).toBe(false);
      expect(titles.some((t: string) => t.includes('realizar un examen'))).toBe(false);
      expect(titles.some((t: string) => t.includes('examen') && t.includes('marketing'))).toBe(true);
    } finally {
      if (prevKey) process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it('filtra clases futuras en el check de salida de hoy (a las 12:55 no sale IPO de 13:25)', () => {
    // 2026-12-02 es miércoles: Catalán (08:00), Optativa (09:00), Escaparatismo (11:15), IPO (13:25)
    const at1255 = new Date('2026-12-02T12:55:00');
    const labels1255 = getTodayUniqueModules(at1255).map((m) => m.label);
    expect(labels1255).toContain('Catalán');
    expect(labels1255).toContain('Escaparatismo');
    expect(labels1255).not.toContain('IPO');

    const at1330 = new Date('2026-12-02T13:30:00');
    expect(getTodayUniqueModules(at1330).map((m) => m.label)).toContain('IPO');

    const at0745 = new Date('2026-12-02T07:45:00');
    expect(getTodayUniqueModules(at0745)).toEqual([]);
  });

  it('respaldo local ante 429 extrae asignaturas, días de semana, mañana y examen sin fallar', () => {
    expect(shouldFallbackModelError({ message: 'RESOURCE_EXHAUSTED: 429 Too Many Requests' })).toBe(true);

    const res = parseTextToTasksLocally(
      'mañana entregar presupuesto compras y el viernes examen marketing',
      '2026-12-02',
      true
    );
    expect(res.tasks.length).toBe(2);
    expect(res.tasks[0].dueDate).toBe('2026-12-03');
    expect(res.tasks[0].category).toBe('Estudios');
    expect(res.tasks[1].isExam).toBe(true);
    expect(res.tasks[1].dueDate).toBe('2026-12-04');
    expect(res.tasks[1].title).toBe('Examen de marketing');
  });

  it('selecciona automáticamente el próximo día lectivo cuando acaban las clases de hoy', () => {
    // Miércoles 12:30 -> todavía en clase (Miércoles, sin vista previa)
    const wedNoon = resolveDefaultScheduleDay(new Date('2026-12-02T12:30:00'));
    expect(wedNoon).toMatchObject({ dayShort: 'DM', isPreview: false, previewLabel: null });

    // Miércoles 16:05 -> clases terminadas -> Jueves con "Vista previa · Mañana"
    const wedAfternoon = resolveDefaultScheduleDay(new Date('2026-12-02T16:05:00'));
    expect(wedAfternoon).toMatchObject({
      dayShort: 'DJ',
      todayShort: 'DM',
      isPreview: true,
      previewLabel: 'Vista previa · Mañana',
    });

    // Viernes 15:00 -> Lunes con "Vista previa · Lunes"
    const friAfternoon = resolveDefaultScheduleDay(new Date('2026-12-04T15:00:00'));
    expect(friAfternoon).toMatchObject({
      dayShort: 'DL',
      todayShort: 'DV',
      isPreview: true,
      previewLabel: 'Vista previa · Lunes',
    });

    // Domingo 18:00 -> Lunes con "Vista previa · Mañana"
    const sunEvening = resolveDefaultScheduleDay(new Date('2026-12-06T18:00:00'));
    expect(sunEvening).toMatchObject({
      dayShort: 'DL',
      todayShort: null,
      isPreview: true,
      previewLabel: 'Vista previa · Mañana',
    });
  });
});
