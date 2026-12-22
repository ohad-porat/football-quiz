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
  'mac',
  'mc',
]);

export type PlayerProfileName = {
  name: string;
  firstname: string | null;
  lastname: string | null;
};

export type ResolvedPlayerName = {
  displayName: string;
  pitchName: string;
  firstname: string | null;
  lastname: string | null;
  isMononym: boolean;
  aliases: string[];
};

export function isMononym(displayName: string): boolean {
  return !displayName.trim().includes(' ');
}

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function commonFirstName(firstname: string | null): string | null {
  if (!firstname) {
    return null;
  }
  return firstname.split(/\s+/)[0] ?? firstname;
}

function nameParts(displayName: string): string[] {
  return displayName.replace(INITIAL_PREFIX, '').trim().split(/\s+/).filter(Boolean);
}

/** Surname from a football name such as "B. Saka" or "A. Mac Allister". */
export function surnameFromDisplayName(displayName: string): string | null {
  const parts = nameParts(displayName);
  if (parts.length === 0) {
    return null;
  }
  if (parts.length === 1) {
    return parts[0] ?? null;
  }

  let start = parts.length - 1;
  while (start > 0 && SURNAME_PARTICLES.has(parts[start - 1].toLowerCase())) {
    start -= 1;
  }
  return parts.slice(start).join(' ');
}

/** Short football label for pitch markers, e.g. "Saka", "van Dijk", "Son", "Rodri". */
export function pitchNameFromDisplayName(
  displayName: string,
  lastname: string | null = null,
): string {
  const name = displayName.trim();
  if (!name) {
    return name;
  }
  if (isMononym(name)) {
    return name;
  }

  const familyLast = lastname?.trim() ?? '';
  if (familyLast && name.toLowerCase().startsWith(`${familyLast.toLowerCase()} `)) {
    return familyLast;
  }

  return surnameFromDisplayName(name) ?? name;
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

  const surname = surnameFromDisplayName(name);
  if (surname) {
    aliases.add(surname);
  }

  const parts = nameParts(name);
  // Family-name-first forms such as "Son Heung-Min".
  if (parts.length >= 2 && parts[parts.length - 1]?.includes('-')) {
    aliases.add(parts[0]);
  }

  return [...aliases];
}

export function resolveImportedPlayer(
  lineupName: string,
  profile?: PlayerProfileName | null,
): ResolvedPlayerName {
  const apiName = lineupName.trim();
  const firstnameRaw = clean(profile?.firstname);
  const lastname = clean(profile?.lastname);
  const firstname = commonFirstName(firstnameRaw);
  const footballSurname = surnameFromDisplayName(apiName);

  let displayName = apiName;
  const sameName =
    Boolean(firstname && lastname) &&
    firstname!.toLowerCase() === lastname!.toLowerCase();
  const familyFirst =
    Boolean(lastname) &&
    apiName.toLowerCase().startsWith(`${lastname!.toLowerCase()} `);

  if (isMononym(apiName)) {
    displayName = apiName;
  } else if (familyFirst) {
    displayName = apiName;
  } else if (firstname && footballSurname && !sameName) {
    displayName = `${firstname} ${footballSurname}`;
  } else if (profile?.name && !INITIAL_PREFIX.test(profile.name)) {
    displayName = profile.name.trim();
  }

  const aliases = new Set<string>([
    ...aliasesForDisplayName(apiName),
    ...aliasesForDisplayName(displayName),
  ]);
  if (firstname) {
    aliases.add(firstname);
  }
  if (footballSurname) {
    aliases.add(footballSurname);
  }
  if (lastname) {
    aliases.add(lastname);
  }

  const mononym = isMononym(displayName);
  if (
    !mononym &&
    firstname &&
    footballSurname &&
    firstname !== footballSurname
  ) {
    aliases.add(`${firstname} ${footballSurname}`);
    aliases.add(`${footballSurname} ${firstname}`);
  }
  if (!mononym && firstname && lastname && firstname !== lastname) {
    aliases.add(`${firstname} ${lastname}`);
    aliases.add(`${lastname} ${firstname}`);
  }

  return {
    displayName,
    pitchName: pitchNameFromDisplayName(displayName, lastname),
    firstname: mononym ? (firstname ?? displayName) : firstname,
    lastname: mononym && !lastname ? null : lastname,
    isMononym: mononym,
    aliases: [...aliases],
  };
}
