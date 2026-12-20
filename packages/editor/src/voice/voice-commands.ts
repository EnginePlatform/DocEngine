/**
 * Spoken session commands for Voice fill (Next / Previous / Clear).
 * Strict full-utterance match — longer phrases fall through to label/answer matching.
 */

export type VoiceCommand = 'next' | 'previous' | 'clear';

export type VoiceCommandLocaleFamily = 'en' | 'es' | 'uk';

const COMMAND_ALIASES: Record<VoiceCommand, Record<VoiceCommandLocaleFamily, string[]>> = {
  next: {
    en: ['next', 'go', 'continue'],
    es: ['siguiente', 'adelante', 'continuar'],
    uk: ['дали', 'далі', 'наступне', 'наступний'],
  },
  previous: {
    en: ['previous', 'back'],
    es: ['anterior', 'atras', 'atrás'],
    uk: ['назад', 'попередне', 'попереднє'],
  },
  clear: {
    en: ['clear', 'erase', 'empty'],
    es: ['borrar', 'limpiar', 'vaciar'],
    uk: ['очистити', 'очисти'],
  },
};

/** Normalize for command matching: Latin + Cyrillic, accents folded, punctuation stripped. */
export function normalizeCommandSpeechText(input: unknown): string {
  let text = String(input ?? '')
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
  if (!text) return '';
  // Keep Latin letters/digits and Cyrillic (incl. Ukrainian і/ї/є/ґ after NFD base).
  text = text.replace(/[^a-z0-9\u0400-\u04ff\s]+/gi, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

export function voiceCommandLocaleFamily(lang?: string | null): VoiceCommandLocaleFamily {
  const code = String(lang ?? '')
    .trim()
    .toLowerCase();
  if (code.startsWith('es')) return 'es';
  if (code.startsWith('uk')) return 'uk';
  return 'en';
}

function aliasesForFamily(family: VoiceCommandLocaleFamily): Map<string, VoiceCommand> {
  const map = new Map<string, VoiceCommand>();
  for (const [command, byLocale] of Object.entries(COMMAND_ALIASES) as [
    VoiceCommand,
    Record<VoiceCommandLocaleFamily, string[]>,
  ][]) {
    for (const phrase of byLocale[family] ?? []) {
      const key = normalizeCommandSpeechText(phrase);
      if (key) map.set(key, command);
    }
  }
  return map;
}

function allAliases(): Map<string, VoiceCommand> {
  const map = new Map<string, VoiceCommand>();
  for (const family of ['en', 'es', 'uk'] as VoiceCommandLocaleFamily[]) {
    for (const [key, command] of aliasesForFamily(family)) {
      if (!map.has(key)) map.set(key, command);
    }
  }
  return map;
}

const ALL_ALIASES = allAliases();

/**
 * Resolve a spoken session command, or null if the utterance is not an exact alias.
 * Prefers the active locale family, then accepts any language aliases (bilingual users).
 */
export function resolveVoiceCommand(
  transcript: unknown,
  options: { lang?: string | null } = {},
): VoiceCommand | null {
  const normalized = normalizeCommandSpeechText(transcript);
  if (!normalized) return null;
  // Multi-word non-command phrases (e.g. "clear allergies") must not match.
  if (normalized.includes(' ') && !ALL_ALIASES.has(normalized)) {
    // Only multi-word aliases would pass; currently all aliases are single tokens.
    return null;
  }

  const family = voiceCommandLocaleFamily(options.lang);
  const preferred = aliasesForFamily(family);
  if (preferred.has(normalized)) return preferred.get(normalized)!;
  return ALL_ALIASES.get(normalized) ?? null;
}

/** Short UI hint for the voice panel (locale-aware). */
export function voiceCommandHint(lang?: string | null): string {
  const family = voiceCommandLocaleFamily(lang);
  if (family === 'es') {
    return 'También: Siguiente, Anterior o Borrar.';
  }
  if (family === 'uk') {
    return 'Також: Далі, Назад або Очистити.';
  }
  return 'Also: Next, Previous, or Clear.';
}
