import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { View, type DimensionValue } from 'react-native';

import { Icon } from '@/components/Icon';
import type { Course } from '@/data/types';

/**
 * A course's picture from the website. Until it loads, or when the course has none, the
 * box shows the course's soft tint with a book icon.
 */
export function CourseThumb({
  course,
  width,
  height,
  radius = 12,
  children,
}: {
  course: Pick<Course, 'tint' | 'tintInk' | 'thumbnail'>;
  width?: DimensionValue;
  height: number;
  radius?: number;
  /** Drawn over the picture, e.g. a "saved offline" badge. */
  children?: ReactNode;
}) {
  return (
    <View style={{ width: width ?? height, height, borderRadius: radius, overflow: 'hidden', backgroundColor: course.tint, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="bookOpen" size={Math.min(28, Math.round(height * 0.32))} color={course.tintInk} />
      {course.thumbnail ? (
        <Image source={{ uri: course.thumbnail }} style={{ position: 'absolute', inset: 0 }} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />
      ) : null}
      {children}
    </View>
  );
}
