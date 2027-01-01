import { Platform, Text, type TextProps } from 'react-native';

import { design, type FontRole } from '@/theme/design';

/** Height the Saira fonts ask for, as a multiple of the font size. */
const NATURAL_HEIGHT = 1.574;

type Props = TextProps & {
  font?: FontRole;
  size: number;
  color?: string;
  lineHeight?: number;
  align?: 'left' | 'center' | 'right';
};

export function AppText({
  font = 'body',
  size,
  color,
  lineHeight,
  align,
  style,
  ...rest
}: Props) {
  const height =
    lineHeight ?? Math.round(size * (font === 'display' ? 1.15 : 1.35));
  // iOS draws text high when the line is shorter than the font asks for.
  const nudge =
    Platform.OS === 'ios' && font !== 'title'
      ? Math.max(0, (NATURAL_HEIGHT * size - height) / 2)
      : 0;

  return (
    <Text
      maxFontSizeMultiplier={1.2}
      {...rest}
      style={[
        {
          fontFamily: design.fonts[font],
          fontSize: size,
          lineHeight: height,
          transform: nudge > 0 ? [{ translateY: nudge }] : undefined,
          color: color ?? design.ink,
          textAlign: align,
          includeFontPadding: false,
        },
        style,
      ]}
    />
  );
}
