const INITIAL_PREFIX = /^[A-Z]\.\s+/;
const SURNAME_PARTICLES = new Set([
  'van',
  'de',
  'da',
  'dos',
  'das',
  'del',
  'di',
  'la',
  'le',
]);

export function isMononym(displayName: string): boolean {
  return !displayName.trim().includes(' ');
}

/** Matchable aliases derived from an API lineup name such as "B. Saka". */
export function aliasesForDisplayName(displayName: string): string[] {
  const name = displayName.trim();
  if (!name) {
    return [];
  }

  const aliases = new Set<string>([name]);
  const withoutInitial = name.replace(INITIAL_PREFIX, '').trim();
  if (withoutInitial && withoutInitial !== name) {
    aliases.add(withoutInitial);
  }

  const parts = withoutInitial.split(/\s+/);
  if (parts.length >= 2) {
    let start = parts.length - 1;
    while (start > 0 && SURNAME_PARTICLES.has(parts[start - 1].toLowerCase())) {
      start -= 1;
    }
    aliases.add(parts.slice(start).join(' '));
  }

  return [...aliases];
}
