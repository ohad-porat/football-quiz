export type ApiFootballKitSide = {
  primary?: string | null;
  number?: string | null;
  border?: string | null;
};

export type ApiFootballKitColors = {
  player?: ApiFootballKitSide | null;
  goalkeeper?: ApiFootballKitSide | null;
};

export type KitColorColumns = {
  playerPrimary: string | null;
  playerBorder: string | null;
  gkPrimary: string | null;
  gkBorder: string | null;
};

export function normalizeKitHex(value: string | null | undefined): string | null {
  const raw = value?.trim().replace(/^#/, '').toLowerCase() ?? '';
  if (/^[0-9a-f]{3}$/.test(raw)) {
    return raw
      .split('')
      .map((digit) => `${digit}${digit}`)
      .join('');
  }
  if (/^[0-9a-f]{6}$/.test(raw)) {
    return raw;
  }
  return null;
}

export function kitColorsFromApi(
  colors: ApiFootballKitColors | null | undefined,
): KitColorColumns {
  return {
    playerPrimary: normalizeKitHex(colors?.player?.primary),
    playerBorder: normalizeKitHex(colors?.player?.border),
    gkPrimary: normalizeKitHex(colors?.goalkeeper?.primary),
    gkBorder: normalizeKitHex(colors?.goalkeeper?.border),
  };
}
