import { Text, type TextProps, type TextStyle } from 'react-native';

import { colors, fontFamily, type FontWeight } from '@/theme';

type Props = TextProps & {
  size?: number;
  weight?: FontWeight;
  color?: string;
  /** CSS-style unitless line height (e.g. 1.45), converted to pixels. */
  lh?: number;
  /** CSS-style letter spacing in em (e.g. -0.01), converted to pixels. */
  ls?: number;
  align?: TextStyle['textAlign'];
  upper?: boolean;
};

/** Text in Outfit, sized the way the design's CSS is written. */
export function Txt({ size = 14, weight = 400, color = colors.foreground, lh, ls, align, upper, style, ...rest }: Props) {
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: fontFamily[weight],
          fontSize: size,
          color,
          lineHeight: lh ? Math.round(size * lh) : undefined,
          letterSpacing: ls ? size * ls : undefined,
          textAlign: align,
          textTransform: upper ? 'uppercase' : undefined,
        },
        style,
      ]}
    />
  );
}
