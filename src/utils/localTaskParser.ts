import { detectModuleForTask } from '../config/classroomData';
import type { AiExtractionResponse, ExtractedTaskDraft } from '../types/notebook';
import { addDaysISO, getTodayISO } from './dateUtils';

function nextWeekdayISO(baseISO: string, targetWeekday: number): string {
  const d = new Date(`${baseISO}T12:00:00`);
  const current = d.getDay();
  let diff = (targetWeekday - current + 7) % 7;
  if (diff === 0) diff = 7;
  return addDaysISO(baseISO, diff);
}

function inferDateAndTime(text: string, todayISO: string): { dueDate: string | null; dueTime: string | null } {
  const lower = text.toLowerCase();
  let dueDate: string | null = null;
  let dueTime: string | null = null;

  if (/\bpasado\s+mañana\b/.test(lower)) {
    dueDate = addDaysISO(todayISO, 2);
  } else if (/\bmañana\b/.test(lower)) {
    dueDate = addDaysISO(todayISO, 1);
  } else if (/\bhoy\b|\besta\s+tarde\b|\besta\s+noche\b/.test(lower)) {
    dueDate = todayISO;
  } else {
    const weekdays: Record<string, number> = {
      domingo: 0,
      lunes: 1,
      martes: 2,
      miércoles: 3,
      miercoles: 3,
      jueves: 4,
      viernes: 5,
      sábado: 6,
      sabado: 6,
    };
    for (const [word, idx] of Object.entries(weekdays)) {
      if (new RegExp(`\\b${word}\\b`, 'i').test(lower)) {
        dueDate = nextWeekdayISO(todayISO, idx);
        break;
      }
    }
  }

  if (!dueDate) {
    const slashMatch = lower.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
    if (slashMatch) {
      const day = Number(slashMatch[1]);
      const month = Number(slashMatch[2]);
      const baseYear = Number(todayISO.slice(0, 4));
      const year = slashMatch[3]
        ? Number(slashMatch[3].length === 2 ? `20${slashMatch[3]}` : slashMatch[3])
        : baseYear;
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        dueDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }
  }

  if (!dueDate) {
    const months: Record<string, number> = {
      enero: 1,
      febrero: 2,
      marzo: 3,
      abril: 4,
      mayo: 5,
      junio: 6,
      julio: 7,
      agosto: 8,
      septiembre: 9,
      octubre: 10,
      noviembre: 11,
      diciembre: 12,
    };
    const monthMatch = lower.match(
      /\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/
    );
    if (monthMatch) {
      const day = Number(monthMatch[1]);
      const month = months[monthMatch[2]];
      const year = Number(todayISO.slice(0, 4));
      dueDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const timeMatch = lower.match(/\b(?:a\s+las\s+)?(\d{1,2}):(\d{2})\b|\b(?:a\s+las\s+)(\d{1,2})\b/);
  if (timeMatch) {
    if (timeMatch[1] && timeMatch[2]) {
      const h = Number(timeMatch[1]);
      const m = Number(timeMatch[2]);
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        dueTime = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      }
    } else if (timeMatch[3]) {
      let h = Number(timeMatch[3]);
      if (h >= 1 && h <= 11 && /\btarde\b|\bnoche\b/.test(lower)) h += 12;
      if (h >= 0 && h <= 23) dueTime = `${String(h).padStart(2, '0')}:00`;
    }
  }

  return { dueDate, dueTime };
}

function cleanLocalTitle(raw: string): string {
  let text = String(raw || '')
    .replace(/\s+/g, ' ')
    .replace(/^[,;\s]+|[,;\s.]+$/g, '')
    .replace(
      /^(?:y\s+|también\s+|tengo\s+que\s+|tengo\s+(?:un|una)\s+|tengo\s+|hay\s+que\s+|necesito\s+|recu[eé]rdame\s+|acordarme\s+de\s+|recordar\s+|apuntar\s+|apunta\s+|debo\s+)/i,
      ''
    )
    .trim();

  const withoutLeading = text
    .replace(
      /^(?:(?:para\s+)?(?:hoy|mañana|pasado\s+mañana|esta\s+tarde|esta\s+noche|el\s+(?:pr[oó]ximo\s+)?(?:lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo)|a\s+las\s+\d{1,2}(?::\d{2})?(?:\s+de\s+la\s+(?:mañana|tarde|noche))?)[,:\s]+)+/i,
      ''
    )
    .trim();
  if (withoutLeading.length >= 4) text = withoutLeading;

  const withoutTrailing = text
    .replace(
      /(?:\s+(?:para\s+)?(?:hoy|mañana|pasado\s+mañana|esta\s+tarde|esta\s+noche|el\s+(?:pr[oó]ximo\s+)?(?:lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo)|a\s+las\s+\d{1,2}(?::\d{2})?(?:\s+de\s+la\s+(?:mañana|tarde|noche))?))+$/i,
      ''
    )
    .trim();
  if (withoutTrailing.length >= 4) text = withoutTrailing;

  text = text.replace(/^examen\s+(?!de\b|del\b|final\b|parcial\b)/i, 'Examen de ');
  text = text.replace(/^[,;\s-]+|[,;\s.-]+$/g, '').trim();
  if (!text) return 'Nueva tarea';

  return text.charAt(0).toUpperCase() + text.slice(1);
}

function inferIsExam(text: string): boolean {
  return /\b(examen|parcial|final|recuperación|recuperacion|control|test|prueba escrita|evaluación|evaluacion)\b/i.test(
    text
  );
}

/**
 * Parser local de respaldo inmediato en el navegador cuando Gemini devuelve 429,
 * hay congestión de red en el aula o el servidor limita temporalmente.
 */
export function parseTextToTasksLocally(
  rawText: string,
  todayISO = getTodayISO(),
  multi = true
): AiExtractionResponse {
  const cleanedInput = String(rawText || '').trim();
  const clauseLookahead =
    '(?:tengo|comprar|llamar|estudiar|repasar|hacer|entregar|ir|pedir|limpiar|sacar|preparar|mandar|enviar|revisar|recoger|pagar|reservar|buscar|llevar|terminar|acabar|empezar|leer|ordenar|examen|parcial|entrega|el\\s+(?:lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo)|hoy|mañana|pasado\\s+mañana)';
  const splitRegex = new RegExp(
    `(?:[.;\\n]+|\\b(?:también|además|y luego|luego|por otro lado|ah y|y también)\\b|,\\s*|\\s+y\\s+(?=${clauseLookahead}\\b))`,
    'i'
  );

  const chunks = multi
    ? cleanedInput
        .split(splitRegex)
        .map((p) => p.replace(/^[,;\s]+|[,;\s]+$/g, '').trim())
        .filter((p) => p.length > 2)
    : [cleanedInput];

  const finalChunks = chunks.length > 0 ? chunks : [cleanedInput];
  const tasks: ExtractedTaskDraft[] = finalChunks
    .filter((c) => c.length > 0)
    .map((chunk) => {
      const { dueDate, dueTime } = inferDateAndTime(chunk, todayISO);
      const isExam = inferIsExam(chunk);
      const title = cleanLocalTitle(chunk);
      const detectedMod = detectModuleForTask({ title: chunk, category: 'Estudios' });
      const category =
        detectedMod.id !== 'personal' || isExam
          ? 'Estudios'
          : /\b(comprar|super|leche|pan|lavadora|limpiar|fregar|basura|casa|habitación|habitacion)\b/i.test(chunk)
            ? 'Casa'
            : 'Personal';
      return {
        title,
        category,
        dueDate: dueDate ?? todayISO,
        dueTime,
        isExam,
        notes: null,
      };
    });

  return {
    mode: 'demo',
    model: 'local-classroom-fallback',
    summary:
      tasks.length === 1
        ? `Guardado al instante: ${tasks[0].title}`
        : `Separadas ${tasks.length} tareas en modo local rápido.`,
    transcript: cleanedInput,
    tasks,
  };
}
