import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Pressable, TextInput, View } from 'react-native';

import { colors, fontFamily } from '@/theme';
import { Icon } from './Icon';
import { Txt } from './Txt';

const STAR_OFF = '#C9C4D1';

/** Five tappable stars, as on the review screens (12a and 14). */
export function StarRating({ value, onChange, size, gap }: { value: number; onChange: (n: number) => void; size: number; gap: number }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Rating" style={{ flexDirection: 'row', gap }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= value;
        return (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityLabel={`${n} ${n === 1 ? 'star' : 'stars'}`}
            accessibilityState={{ checked: n === value }}
            onPress={() => onChange(n)}
            style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="star" size={size} color={on ? colors.amber : STAR_OFF} strokeWidth={1.6} fill={on ? colors.amber : 'none'} />
          </Pressable>
        );
      })}
    </View>
  );
}

export function ReviewInput({ label, value, onChange, rows }: { label: string; value: string; onChange: (t: string) => void; rows: number }) {
  // 15px text at line-height 1.45 plus 12px padding top and bottom.
  const height = Math.round(rows * 15 * 1.45) + 24;
  return (
    <View style={{ gap: 6 }}>
      <Txt size={14} weight={600}>
        {label}
      </Txt>
      <TextInput
        value={value}
        onChangeText={onChange}
        multiline
        textAlignVertical="top"
        placeholder="What did you learn? Has it helped you make or sell something?"
        placeholderTextColor={colors.placeholder}
        accessibilityLabel={label}
        style={{ minHeight: height, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, fontFamily: fontFamily[400], fontSize: 15, lineHeight: Math.round(15 * 1.45), color: colors.foreground, backgroundColor: colors.white }}
      />
    </View>
  );
}

/** Opens the photo library and returns the picked photos' URIs. */
export async function pickPhotos(limit = 4): Promise<string[]> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: limit, quality: 0.8 });
  return res.canceled ? [] : res.assets.map((a) => a.uri);
}

export function PhotoThumb({ uri, size = 68 }: { uri: string; size?: number }) {
  return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: 12, backgroundColor: colors.primaryLight }} contentFit="cover" />;
}
