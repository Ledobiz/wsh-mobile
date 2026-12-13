import { Pressable, View } from 'react-native';

import { CourseThumb } from '@/components/CourseThumb';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { PhotoThumb } from '@/components/review';
import { Txt } from '@/components/Txt';
import { BackHeader, Badge, Screen, SectionLabel, SmallButton, back, go } from '@/components/ui';
import { useApp } from '@/data/store';
import type { Course } from '@/data/types';
import { colors } from '@/theme';

const openReview = (courseId: string) => go({ pathname: '/review/[id]', params: { id: courseId } });

/** "My reviews" from Profile: finished courses still to review, then the reviews already written. */
export default function MyReviews() {
  const { courses, reviews, refresh } = useApp();
  const toWrite = courses.filter((c) => c.progressPct >= 100 && !c.hasReview);
  const written = reviews.flatMap((r) => {
    const course = courses.find((c) => c.id === r.courseId);
    return course ? [{ review: r, course }] : [];
  });

  return (
    <Screen top={52} gap={14} onRefresh={refresh}>
      <BackHeader title="My reviews" onBack={() => back('/profile')} />

      {toWrite.length === 0 && written.length === 0 ? (
        <EmptyState icon="star" title="No reviews yet" body="When you finish a course, you can rate it here and tell other women what you learned." />
      ) : null}

      {toWrite.length ? (
        <View style={{ gap: 10 }}>
          <SectionLabel>Waiting for your review</SectionLabel>
          {toWrite.map((c) => (
            <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft }}>
              <CourseThumb course={c} height={48} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt size={15} weight={600} numberOfLines={2}>
                  {c.title}
                </Txt>
                {c.completedOn ? (
                  <Txt size={12} weight={500} color={colors.successInk}>
                    Completed {c.completedOn}
                  </Txt>
                ) : null}
              </View>
              <SmallButton label="Review" onPress={() => openReview(c.id)} />
            </View>
          ))}
        </View>
      ) : null}

      {written.length ? (
        <View style={{ gap: 10 }}>
          <SectionLabel>Your reviews</SectionLabel>
          {written.map(({ review, course }) => (
            <WrittenReview key={review.id} course={course} rating={review.rating} comment={review.comment} photos={review.images} published={review.published} anonymous={review.anonymous} />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

function WrittenReview({ course, rating, comment, photos, published, anonymous }: { course: Course; rating: number; comment: string; photos: string[]; published: boolean; anonymous: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Opens your review to edit it"
      onPress={() => openReview(course.id)}
      style={({ pressed }) => ({ padding: 14, gap: 10, borderRadius: 16, backgroundColor: pressed ? colors.primaryTint : colors.white, borderWidth: 1, borderColor: colors.borderSoft })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <CourseThumb course={course} height={40} />
        <Txt size={14} weight={600} numberOfLines={2} style={{ flex: 1 }}>
          {course.title}
        </Txt>
        <Icon name="penLine" size={16} color={colors.muted} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View accessible accessibilityLabel={`${rating} of 5 stars`} style={{ flexDirection: 'row', gap: 2 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Icon key={n} name="star" size={16} color={n <= rating ? colors.amber : '#C9C4D1'} fill={n <= rating ? colors.amber : 'none'} strokeWidth={1.6} />
          ))}
        </View>
        {/* The website shows a review once the team has approved it. */}
        <Badge label={published ? 'Published' : 'Waiting for approval'} bg={published ? colors.successBg : colors.amberBg} color={published ? colors.successInk : colors.amberInk} />
      </View>

      <Txt size={14} lh={1.5} color="#3F3F46">
        {comment}
      </Txt>

      {photos.length ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {photos.map((uri) => (
            <PhotoThumb key={uri} uri={uri} size={52} />
          ))}
        </View>
      ) : null}

      {anonymous ? (
        <Txt size={12} color={colors.muted}>
          Posted without your name
        </Txt>
      ) : null}
    </Pressable>
  );
}
