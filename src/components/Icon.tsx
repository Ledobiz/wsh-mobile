import { SvgXml } from 'react-native-svg';
import type { StyleProp, ViewStyle } from 'react-native';

import { icons, type IconName } from './icon-data';

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Override the icon's default: filled shapes (play) or stroked outlines (everything else). */
  filled?: boolean;
  /** Fill colour for an outlined icon that is also filled, like the review stars. */
  fill?: string;
  style?: StyleProp<ViewStyle>;
};

/** Lucide-style icons drawn from the exact SVG shapes in the design. */
export function Icon({ name, size = 20, color = 'currentColor', strokeWidth = 2, filled, fill, style }: Props) {
  const icon = icons[name];
  const isFilled = filled ?? icon.filled;
  const paint = isFilled
    ? `fill="${color}" stroke="none"`
    : `fill="${fill ?? 'none'}" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"`;
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" ${paint}>${icon.body}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} style={style} />;
}

export type { IconName };
