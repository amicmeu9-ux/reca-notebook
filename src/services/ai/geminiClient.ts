import type { AiExtractionResponse } from '../../types/notebook';
import { getTodayISO } from '../../utils/dateUtils';
import { parseTextToTasksLocally } from '../../utils/localTaskParser';
import { getAccessAuthHeaders } from '../accessClient';

const SESSION_KEY_STORAGE = 'notebook_dev_gemini_key';

export function getSessionGeminiKey(): string {
  try {
    return sessionStorage.getItem(SESSION_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setSessionGeminiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      sessionStorage.setItem(SESSION_KEY_STORAGE, trimmed);
    } else {
      sessionStorage.removeItem(SESSION_KEY_STORAGE);
    }
  } catch {
    // ignore
  }
}

export interface AiServerStatus {
  geminiConfigured: boolean;
  model: string;
}

export async function fetchAiStatus(): Promise<AiServerStatus> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) {
      return { geminiConfigured: false, model: 'gemini-3.8-flash' };
    }
    return (await res.json()) as AiServerStatus;
  } catch {
    return { geminiConfigured: false, model: 'gemini-3.8-flash' };
  }
}

async function postAi<T>(endpoint: string, body: Record<string, unknown>): Promise<T> {
  const overrideKey = getSessionGeminiKey();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...getAccessAuthHeaders(),
  };
  if (overrideKey) {
    headers['x-gemini-key'] = overrideKey;
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify({
      ...body,
      todayISO: getTodayISO(),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'Error al procesar la petición con Gemini.') as Error & {
      code?: string;
      status?: number;
    };
    error.code = data.code;
    error.status = res.status;
    throw error;
  }

  return data as T;
}

function isRetryableOrOverloadError(err: unknown): boolean {
  const e = err as { status?: number; code?: string; message?: string } | null;
  const status = Number(e?.status ?? 0);
  if ([408, 429, 500, 502, 503, 504].includes(status)) return true;
  if (e?.code === 'RATE_LIMIT') return true;
  const msg = String(e?.message || '');
  return /429|rate|quota|resource_exhausted|too many|failed to fetch|network|timeout|aborted|tempor/i.test(
    msg
  );
}

export async function processQuickVoiceAi(params: {
  text?: string;
  audioBase64?: string;
  mimeType?: string;
}): Promise<AiExtractionResponse> {
  try {
    return await postAi<AiExtractionResponse>('/api/ai/quick-voice', params);
  } catch (err) {
    const text = params.text?.trim();
    if (text && isRetryableOrOverloadError(err)) {
      return parseTextToTasksLocally(text, getTodayISO(), false);
    }
    if (!text && isRetryableOrOverloadError(err)) {
      throw new Error('Mucha gente dictando a la vez. Escribe 1 línea abajo para guardarlo al instante.');
    }
    throw err;
  }
}

export async function processBrainDumpAi(params: {
  transcript?: string;
  audioBase64?: string;
  mimeType?: string;
}): Promise<AiExtractionResponse> {
  try {
    return await postAi<AiExtractionResponse>('/api/ai/brain-dump', params);
  } catch (err) {
    const text = params.transcript?.trim();
    if (text && isRetryableOrOverloadError(err)) {
      return parseTextToTasksLocally(text, getTodayISO(), true);
    }
    if (!text && isRetryableOrOverloadError(err)) {
      throw new Error('Mucha gente dictando a la vez. Escribe 1 línea abajo para guardarlo al instante.');
    }
    throw err;
  }
}

export async function scanWhiteboardImageAi(params: {
  imageBase64: string;
  mimeType: string;
  isSampleWhiteboard?: boolean;
}): Promise<AiExtractionResponse> {
  return postAi<AiExtractionResponse>('/api/ai/scan-image', params);
}
