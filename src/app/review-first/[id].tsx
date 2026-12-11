import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { PhotoThumb, ReviewInput, StarRating, pickPhotos } from '@/components/review';
import { Txt } from '@/components/Txt';
import { BackHeader, Footer, PrimaryButton, Screen, Toggle, back } from '@/components/ui';
import { useApp, useCourse } from '@/data/store';
import { colors } from '@/theme';

const WORDS = ['Tap a star to rate', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** Design "12a Review before certificate": step 1 of getting a certificate. */
export default function ReviewFirst() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const course = useCourse(id);
  const { submitReview, reviews } = useApp();
  const existing = reviews.find((r) => r.courseId === id);
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [text, setText] = useState(existing?.comment ?? '');
  const [photos, setPhotos] = useState<string[]>(existing?.images ?? []);
  const [hideName, setHideName] = useState(existing?.anonymous ?? false);

  const submit = async () => {
    if (busy) return;
    if (!text.trim()) return Alert.alert('Write a few words', 'Tell other students what you thought of the course.');
    setBusy(true);
    try {
      await submitReview(course.id, { rating, comment: text, anonymous: hideName, photos });
      router.replace({ pathname: '/certificate-request/[id]', params: { id: course.id } });
    } catch (e) {
      setBusy(false);
      Alert.alert("Couldn't send your review", e instanceof Error ? e.message : 'Please try again.');
    }
  };

  return (
    <Screen
      top={52}
      gap={16}
      footer={
        <Footer border={false}>
          <PrimaryButton label={busy ? 'Sending…' : 'Submit review & continue'} iconRight="chevronRight" disabled={rating === 0 || busy} onPress={submit} />
        </Footer>
      }>
      <BackHeader title="Get your certificate" size={15} weight={600} onBack={() => back('/certificates')} />

      <View accessibilityLabel="Step 1 of 2" style={{ flexDirection: 'row', gap: 8 }}>
        <Step label="1. Review the course" on />
        <Step label="2. Request certificate" />
      </View>

      <View style={{ alignItems: 'center', gap: 6 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.amberBg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="partyPopper" size={28} color={colors.amberDeep} />
        </View>
        <Txt size={22} weight={700} align="center" style={{ marginTop: 4 }} accessibilityRole="header">
          Congratulations on finishing!
        </Txt>
        <Txt size={14} lh={1.45} color={colors.body} align="center">
          Please review{' '}
          <Txt size={14} lh={1.45} weight={600}>
            {course.title}
          </Txt>{' '}
          first. It only takes a minute, then you can request your certificate.
        </Txt>
      </View>

      <View style={{ alignItems: 'center', gap: 4 }}>
        <StarRating value={rating} onChange={setRating} size={34} gap={4} />
        <Txt size={13} color={colors.muted}>
          {WORDS[rating]}
        </Txt>
      </View>

      <ReviewInput label="Your review" value={text} onChange={setText} rows={3} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {photos.map((uri) => (
          <PhotoThumb key={uri} uri={uri} size={44} />
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add photo"
          onPress={async () => setPhotos([...photos, ...(await pickPhotos(4 - photos.length))].slice(0, 4))}
          style={{ height: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#C9B4D8', backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="camera" size={18} color={colors.primary} />
          <Txt size={14} weight={600} color={colors.primary}>
            Add photos
          </Txt>
        </Pressable>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
          <Txt size={14}>Hide my name</Txt>
          <Toggle value={hideName} onChange={setHideName} label="Hide my name" />
        </View>
      </View>
    </Screen>
  );
}

function Step({ label, on }: { label: string; on?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <View style={{ height: 4, borderRadius: 99, backgroundColor: on ? colors.primary : colors.border }} />
      <Txt size={12} weight={on ? 600 : 400} color={on ? colors.primary : colors.muted}>
        {label}
      </Txt>
    </View>
  );
}
