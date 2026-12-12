import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { CourseThumb } from '@/components/CourseThumb';
import { Icon } from '@/components/Icon';
import { PhotoThumb, ReviewInput, StarRating, pickPhotos } from '@/components/review';
import { Txt } from '@/components/Txt';
import { BackHeader, Footer, PrimaryButton, Screen, Toggle, back } from '@/components/ui';
import { useApp, useCourse } from '@/data/store';
import { colors } from '@/theme';

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** Design "14 Rate your course". */
export default function ReviewSubmit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const course = useCourse(id);
  const { submitReview, reviews } = useApp();
  const existing = reviews.find((r) => r.courseId === id);
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState(existing?.rating ?? 4);
  const [text, setText] = useState(existing?.comment ?? '');
  const [photos, setPhotos] = useState<string[]>(existing?.images ?? []);
  const [anonymous, setAnonymous] = useState(existing?.anonymous ?? false);

  const submit = async () => {
    if (busy) return;
    if (!text.trim()) return Alert.alert('Write a few words', 'Tell other students what you thought of the course.');
    setBusy(true);
    try {
      await submitReview(course.id, { rating, comment: text, anonymous: anonymous, photos });
      back('/profile');
    } catch (e) {
      setBusy(false);
      Alert.alert("Couldn't send your review", e instanceof Error ? e.message : 'Please try again.');
    }
  };

  return (
    <Screen
      top={52}
      gap={18}
      footer={
        <Footer border={false}>
          <PrimaryButton label={busy ? 'Sending…' : existing ? 'Update review' : 'Submit review'} disabled={busy} onPress={submit} />
        </Footer>
      }>
      <BackHeader title="Rate your course" size={22} onBack={() => back('/profile')} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft }}>
        <CourseThumb course={course} height={48} />
        <View style={{ flex: 1 }}>
          <Txt size={15} weight={600}>
            {course.title}
          </Txt>
          {course.completedOn ? (
            <Txt size={12} weight={500} color={colors.successInk}>
              Completed {course.completedOn}
            </Txt>
          ) : null}
        </View>
      </View>

      <View style={{ alignItems: 'center', gap: 8 }}>
        <Txt size={15} weight={600}>
          How was this course?
        </Txt>
        <StarRating value={rating} onChange={setRating} size={36} gap={6} />
        <Txt size={13} color={colors.muted}>
          {WORDS[rating]}
        </Txt>
      </View>

      <ReviewInput label="Tell other women about it" value={text} onChange={setText} rows={4} />

      <View style={{ gap: 8 }}>
        <Txt size={14} weight={600}>
          Add photos{' '}
          <Txt size={14} color={colors.muted}>
            (optional)
          </Txt>
        </Txt>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {photos.map((uri) => (
            <PhotoThumb key={uri} uri={uri} />
          ))}
          {photos.length < 4 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add photo"
              onPress={async () => setPhotos([...photos, ...(await pickPhotos(4 - photos.length))].slice(0, 4))}
              style={{ width: 68, height: 68, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#C9B4D8', backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="camera" size={22} color={colors.primary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft }}>
        <View style={{ flex: 1 }}>
          <Txt size={15}>Post without my name</Txt>
          <Txt size={12} color={colors.muted}>
            Shown as &quot;A Women Skills Hub student&quot;
          </Txt>
        </View>
        <Toggle value={anonymous} onChange={setAnonymous} label="Post without my name" />
      </View>
    </Screen>
  );
}
