import { useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { BackHeader, Badge, Screen, back, go } from '@/components/ui';
import { useApp } from '@/data/store';
import type { Course } from '@/data/types';
import { openCertificatePdf } from '@/lib/certificate-file';
import { SITE, openSite } from '@/lib/links';
import { colors } from '@/theme';

const ORDER = { approved: 0, needs_changes: 1, needs_review: 2, ready: 2, pending: 3, none: 4 } as const;

/** Design "12 Certificates". */
export default function Certificates() {
  const { courses, refresh } = useApp();
  // Courses without a certificate don't appear here.
  const sorted = courses.filter((c) => c.certificate.kind !== 'none').sort((a, b) => ORDER[a.certificate.kind] - ORDER[b.certificate.kind]);

  return (
    <Screen top={52} gap={14} onRefresh={refresh}>
      <BackHeader title="Certificates" onBack={() => back('/profile')} />
      {sorted.length === 0 ? (
        <EmptyState icon="award" title="No certificates yet" body="Courses that come with a certificate show here. Finish the lessons, review the course, then request yours." />
      ) : null}
      {sorted.map((c) => (
        <CertificateCard key={c.id} course={c} />
      ))}
    </Screen>
  );
}

function CertificateCard({ course: c }: { course: Course }) {
  const { student } = useApp();
  const cert = c.certificate;
  const request = () => go({ pathname: '/certificate-request/[id]', params: { id: c.id } });
  const [opening, setOpening] = useState(false);

  if (cert.kind === 'approved') {
    // Anyone with this link can confirm the certificate is genuine.
    const link = cert.verifyPath ? `${SITE}${cert.verifyPath}` : `${SITE}/learners/certificates`;
    return (
      <View style={{ borderRadius: 18, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft, padding: 14, gap: 12 }}>
        <View style={{ height: 108, borderRadius: 12, borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <Txt size={10} ls={0.14} upper color={colors.muted}>
            Certificate of completion
          </Txt>
          <Txt size={18} weight={700} color={colors.primary}>
            {student.firstName} {student.lastName}
          </Txt>
          <Txt size={12} color={colors.body}>
            {c.title}
          </Txt>
          <Icon name="award" size={26} color={colors.amber} style={{ position: 'absolute', right: 12, bottom: 10 }} />
        </View>
        <View>
          <Txt size={15} weight={600}>
            {c.title}
          </Txt>
          <Txt size={12} weight={600} color={colors.success}>
            Approved · {cert.approvedOn}
          </Txt>
          {cert.code ? (
            <Txt size={12} color={colors.muted} selectable>
              Certificate ID: {cert.code}
            </Txt>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn
            label={opening ? 'Opening…' : 'View certificate'}
            solid
            onPress={async () => {
              if (!cert.downloadPath) return openSite(link);
              if (opening) return;
              setOpening(true);
              try {
                await openCertificatePdf(cert.downloadPath, `${c.shortTitle.replace(/[^\w-]+/g, '-')}-certificate.pdf`);
              } catch (e) {
                Alert.alert("Couldn't open your certificate", e instanceof Error ? e.message : 'Please try again.');
              } finally {
                setOpening(false);
              }
            }}
          />
          <Btn label="Share link" onPress={() => Share.share({ message: cert.code ? `My ${c.title} certificate from Women Skills Hub (ID ${cert.code}). Check it here: ${link}` : `My ${c.title} certificate from Women Skills Hub: ${link}` })} />
        </View>
      </View>
    );
  }

  if (cert.kind === 'needs_changes') {
    return (
      <View style={{ borderRadius: 18, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft, padding: 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <Txt size={15} weight={600} style={{ flexShrink: 1 }}>
            {c.title}
          </Txt>
          <Badge label="Needs changes" bg={colors.amberBg} color={colors.amberInk} />
        </View>
        <View style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#FAF9FB' }}>
          <Txt size={13} lh={1.45} color="#3F3F46">
            &quot;{cert.reason}&quot;
          </Txt>
        </View>
        <Pressable accessibilityRole="button" onPress={request} style={({ pressed }) => ({ height: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.primary, backgroundColor: pressed ? colors.primaryTint : colors.white, alignItems: 'center', justifyContent: 'center' })}>
          <Txt size={14} weight={600} color={colors.primary}>
            Resubmit practical photos
          </Txt>
        </Pressable>
      </View>
    );
  }

  if (cert.kind === 'needs_review' || cert.kind === 'ready') {
    const reviewed = c.hasReview;
    return (
      <View style={{ borderRadius: 18, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.primary, padding: 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <View style={{ flexShrink: 1 }}>
            <Txt size={15} weight={600}>
              {c.title}
            </Txt>
            <Txt size={12} color={colors.muted}>
              {c.progressPct === 100 ? 'All lessons done. ' : ''}Send your practical to get certified.
            </Txt>
          </View>
          <Badge label="Ready" bg={colors.successBg} color={colors.successInk} />
        </View>
        {reviewed ? (
          <SolidAction label="Request certificate" onPress={request} />
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: colors.amberBg }}>
              <Icon name="star" size={15} color={colors.amber} filled />
              <Txt size={12} lh={1.4} color={colors.amberInk} style={{ flex: 1 }}>
                Please review this course first. It only takes a minute.
              </Txt>
            </View>
            <SolidAction label="Review this course" star onPress={() => go({ pathname: '/review-first/[id]', params: { id: c.id } })} />
          </>
        )}
      </View>
    );
  }

  if (cert.kind === 'pending') {
    return (
      <View style={{ borderRadius: 18, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name="clock" size={20} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Txt size={15} weight={600}>
            {c.title}
          </Txt>
          <Txt size={12} color={colors.muted}>
            Request sent. We&apos;ll let you know when it&apos;s approved.
          </Txt>
        </View>
      </View>
    );
  }

  return null;
}

function Btn({ label, solid, onPress }: { label: string; solid?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height: 44,
        borderRadius: 10,
        borderWidth: solid ? 0 : 1,
        borderColor: colors.border,
        backgroundColor: solid ? (pressed ? colors.primaryDark : colors.primary) : pressed ? colors.chip : colors.white,
        alignItems: 'center',
        justifyContent: 'center',
      })}>
      <Txt size={14} weight={solid ? 600 : 500} color={solid ? colors.white : colors.foreground}>
        {label}
      </Txt>
    </Pressable>
  );
}

function SolidAction({ label, star, onPress }: { label: string; star?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ height: 44, borderRadius: 10, backgroundColor: pressed ? colors.primaryDark : colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 })}>
      {star ? <Icon name="star" size={15} color={colors.amber} filled /> : null}
      <Txt size={14} weight={600} color={colors.white}>
        {label}
      </Txt>
    </Pressable>
  );
}
