import { router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, shadows } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

/** The design draws an 844pt iPhone whose status bar is 47pt tall. */
const DESIGN_STATUS_BAR = 47;
/** The design reserves 34pt under bottom buttons for the home indicator. */
const DESIGN_HOME_INDICATOR = 34;

/** Converts a design's top padding (which includes the status bar) to this phone. */
export function useTopPad(designTop: number) {
  const { top } = useSafeAreaInsets();
  return Math.max(top, 20) + (designTop - DESIGN_STATUS_BAR);
}

export function useBottomPad(designBottom = DESIGN_HOME_INDICATOR) {
  const { bottom } = useSafeAreaInsets();
  return Math.max(bottom, 16) + (designBottom - DESIGN_HOME_INDICATOR);
}

export const go = (href: Href) => router.push(href);
export const back = (fallback: Href) => (router.canGoBack() ? router.back() : router.replace(fallback));

/** Scrollable page in the design's grey-lilac background. */
export function Screen({
  children,
  top = 56,
  gap = 16,
  px = 20,
  bg = colors.background,
  bottomSpace = 24,
  footer,
  scroll = true,
  onRefresh,
}: {
  children: ReactNode;
  top?: number;
  gap?: number;
  px?: number;
  bg?: string;
  bottomSpace?: number;
  footer?: ReactNode;
  scroll?: boolean;
  /** Turns on pull-to-refresh; the spinner stays until this finishes. */
  onRefresh?: () => Promise<unknown>;
}) {
  const paddingTop = useTopPad(top);
  const body = { paddingTop, paddingHorizontal: px, gap, paddingBottom: bottomSpace };
  const refreshControl = usePullToRefresh(onRefresh, paddingTop);
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" refreshControl={refreshControl}>
          {children}
        </ScrollView>
      ) : (
        <View style={[body, { flex: 1 }]}>{children}</View>
      )}
      {footer}
    </View>
  );
}

/** Bottom action area: "padding: 12px 20px 34px", optionally with a top border. */
/** A pull-to-refresh spinner in the app's purple for a ScrollView, or undefined without `onRefresh`. */
export function usePullToRefresh(onRefresh: (() => Promise<unknown>) | undefined, offset = 0) {
  const [refreshing, setRefreshing] = useState(false);
  if (!onRefresh) return undefined;
  const pull = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } catch {
      // The screen shows what went wrong (e.g. no connection); the spinner just stops.
    } finally {
      setRefreshing(false);
    }
  };
  // On Android the spinner starts at the very top, so it is moved below the status bar.
  return <RefreshControl refreshing={refreshing} onRefresh={pull} colors={[colors.primary]} tintColor={colors.primary} progressViewOffset={offset} />;
}

export function Footer({ children, border = true, bg, gap = 10 }: { children: ReactNode; border?: boolean; bg?: string; gap?: number }) {
  const paddingBottom = useBottomPad();
  return (
    <View
      style={{
        paddingTop: 12,
        paddingHorizontal: 20,
        paddingBottom,
        gap,
        backgroundColor: bg,
        borderTopWidth: border ? 1 : 0,
        borderTopColor: colors.borderSoft,
      }}>
      {children}
    </View>
  );
}

type BtnProps = {
  label: string;
  onPress?: () => void;
  icon?: IconName;
  iconRight?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** 52px purple button with the brand shadow. */
/** `flat` drops the shadow, as on the offline player. */
export function PrimaryButton({ label, onPress, icon, iconRight, disabled, style, flat }: BtnProps & { flat?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height: 52,
          borderRadius: 12,
          backgroundColor: disabled ? colors.borderDashed : pressed ? colors.primaryDark : colors.primary,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          boxShadow: disabled || flat ? undefined : shadows.button,
        },
        style,
      ]}>
      {icon ? <Icon name={icon} size={18} color={colors.white} strokeWidth={2.2} /> : null}
      <Txt size={16} weight={600} color={colors.white}>
        {label}
      </Txt>
      {iconRight ? <Icon name={iconRight} size={18} color={colors.white} /> : null}
    </Pressable>
  );
}

/** White button with a grey border (48–52px). */
export function OutlineButton({ label, onPress, icon, style, height = 52, size = 15 }: BtnProps & { height?: number; size?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          height,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: pressed ? colors.chip : colors.white,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        },
        style,
      ]}>
      {icon ? <Icon name={icon} size={16} color={colors.foreground} strokeWidth={2.2} /> : null}
      <Txt size={size} weight={500}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** 44px button used inside cards: solid purple, outlined grey, or outlined purple. */
export function SmallButton({
  label,
  onPress,
  variant = 'solid',
  icon,
  iconColor,
  style,
  filledIcon,
}: BtnProps & { variant?: 'solid' | 'outline' | 'outlinePrimary'; iconColor?: string; filledIcon?: boolean }) {
  const solid = variant === 'solid';
  const fg = solid ? colors.white : variant === 'outlinePrimary' ? colors.primary : colors.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        {
          flex: 1,
          height: 44,
          borderRadius: 10,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: solid ? 8 : 6,
          backgroundColor: solid ? (pressed ? colors.primaryDark : colors.primary) : pressed ? colors.chip : colors.white,
          borderWidth: solid ? 0 : 1,
          borderColor: variant === 'outlinePrimary' ? colors.primary : colors.border,
        },
        style,
      ]}>
      {icon ? <Icon name={icon} size={15} color={iconColor ?? fg} filled={filledIcon} /> : null}
      <Txt size={14} weight={solid || variant === 'outlinePrimary' ? 600 : 500} color={fg}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function ProgressBar({
  pct,
  height = 6,
  track = colors.borderSoft,
  fill = colors.primary,
  style,
}: {
  pct: number;
  height?: number;
  track?: string;
  fill?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ height, borderRadius: 99, backgroundColor: track, overflow: 'hidden' }, style]}>
      <View style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height, borderRadius: 99, backgroundColor: fill }} />
    </View>
  );
}

/** iOS-style switch drawn as in the design: 44×26 (or 48×28 in sheets). */
export function Toggle({ value, onChange, large, label }: { value: boolean; onChange: (v: boolean) => void; large?: boolean; label: string }) {
  const w = large ? 48 : 44;
  const h = large ? 28 : 26;
  const knob = large ? 22 : 20;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      hitSlop={10}
      style={{ width: w, height: h, borderRadius: 99, backgroundColor: value ? colors.primary : colors.borderDashed }}>
      <View
        style={{
          position: 'absolute',
          top: 3,
          left: value ? undefined : 3,
          right: value ? 3 : undefined,
          width: knob,
          height: knob,
          borderRadius: knob / 2,
          backgroundColor: colors.white,
        }}
      />
    </Pressable>
  );
}

/** Back chevron + title, as at the top of Notes, Certificates, Notifications etc. */
export function BackHeader({
  title,
  onBack,
  size = 24,
  weight = 700,
  icon = 'chevronLeft',
  right,
  subtitle,
}: {
  title?: string;
  onBack: () => void;
  size?: number;
  weight?: 600 | 700;
  icon?: IconName;
  right?: ReactNode;
  subtitle?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={icon === 'x' ? 'Close' : 'Back'}
        onPress={onBack}
        hitSlop={6}
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -12 }}>
        <Icon name={icon} size={22} color={colors.foreground} />
      </Pressable>
      {title ? (
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={size} weight={weight} lh={subtitle ? 1.2 : undefined} accessibilityRole="header">
            {title}
          </Txt>
          {subtitle ? (
            <Txt size={13} color={colors.muted}>
              {subtitle}
            </Txt>
          ) : null}
        </View>
      ) : null}
      {right}
    </View>
  );
}

/** White rounded card with the soft border. */
export function Card({ children, style, radius = 16 }: { children: ReactNode; style?: StyleProp<ViewStyle>; radius?: number }) {
  return (
    <View style={[{ borderRadius: radius, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft }, style]}>
      {children}
    </View>
  );
}

/** Coloured rounded square holding an icon (tiles, list rows). */
export function IconTile({ name, bg, color, size = 36, iconSize = 18, radius = 10 }: { name: IconName; bg: string; color: string; size?: number; iconSize?: number; radius?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={iconSize} color={color} />
    </View>
  );
}

/** Row with icon tile, title and grey subtitle, and an optional chevron. */
export function ActionRow({
  icon,
  tileBg,
  tileColor,
  title,
  subtitle,
  onPress,
  chevron = true,
}: {
  icon: IconName;
  tileBg: string;
  tileColor: string;
  title: string;
  subtitle: string;
  onPress?: () => void;
  chevron?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 14,
        backgroundColor: pressed ? colors.primaryTint : colors.white,
        borderWidth: 1,
        borderColor: colors.borderSoft,
      })}>
      <IconTile name={icon} bg={tileBg} color={tileColor} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt size={14} weight={600}>
          {title}
        </Txt>
        <Txt size={12} color={colors.muted}>
          {subtitle}
        </Txt>
      </View>
      {chevron && onPress ? <Icon name="chevronRight" size={18} color={colors.muted} /> : null}
    </Pressable>
  );
}

/** Upper-case grey section label ("LEARNING", "TODAY"). */
export function SectionLabel({ children, style }: { children: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <Txt size={12} weight={600} ls={0.08} upper color={colors.muted}>
        {children}
      </Txt>
    </View>
  );
}

/** Small pill badge ("Ready", "Needs changes", "1 to write"). */
export function Badge({ label, bg, color, size = 12, py = 4, px = 10 }: { label: string; bg: string; color: string; size?: number; py?: number; px?: number }) {
  return (
    <View style={{ paddingVertical: py, paddingHorizontal: px, borderRadius: 99, backgroundColor: bg }}>
      <Txt size={size} weight={600} color={color} numberOfLines={1}>
        {label}
      </Txt>
    </View>
  );
}

/** Bottom sheet frame: dim backdrop and a white panel with a grab handle. */
export function Sheet({ children, onClose, top, dim = true, gap = 18 }: { children: ReactNode; onClose: () => void; top?: number; dim?: boolean; gap?: number }) {
  const paddingBottom = useBottomPad();
  return (
    <View style={{ flex: 1 }}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', inset: 0, backgroundColor: dim ? 'rgba(14,11,18,0.55)' : 'transparent' }} />
      <View
        accessibilityViewIsModal
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          top,
          backgroundColor: colors.white,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          paddingTop: 10,
          paddingBottom: top === undefined ? paddingBottom : 0,
        }}>
        <View style={{ width: 40, height: 5, borderRadius: 99, backgroundColor: colors.border, alignSelf: 'center', marginBottom: gap }} />
        {children}
      </View>
    </View>
  );
}
