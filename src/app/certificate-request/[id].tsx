import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import type Svg from 'react-native-svg';

import { CertificatePreview, SignaturePad, SignatureSnapshot, signatureToPng, type Signature } from '@/components/certificate';
import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { PrimaryButton, back, useBottomPad, useTopPad } from '@/components/ui';
import { useApp, useCourse } from '@/data/store';
import { signUploads, uploadFile, type UploadedAsset } from '@/lib/uploads';
import { colors, fontFamily, shadows } from '@/theme';

const STEPS = ['Practicals', 'Name', 'Signature', 'Review'];
const MAX_FILES = 20;
const MAX_PICTURE_MB = 10;
const MAX_VIDEO_MB = 100;
const TINTS = ['#FEF3DE', '#F4EEF7', '#E7F5EE', '#FDECEC'];

type Practical = {
  uri: string;
  name: string;
  mimeType: string;
  video: boolean;
  status: 'uploaded' | 'uploading' | 'failed';
  pct?: number;
  /** Set once the file is on Cloudinary. */
  asset?: UploadedAsset;
};

/** Design "12b Request certificate": Practicals → Name → Signature → Review, as on the website. */
export default function CertificateRequest() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const course = useCourse(id);
  const { submitCertificateRequest, student } = useApp();
  const { width } = useWindowDimensions();
  const paddingTop = useTopPad(52);
  const paddingBottom = useBottomPad();

  const [step, setStep] = useState(0);
  const [files, setFiles] = useState<Practical[]>([]);
  const [name, setName] = useState(`${student.firstName} ${student.lastName}`);
  const [signature, setSignature] = useState<Signature>({ paths: [], box: null });
  const [confirmed, setConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const signatureRef = useRef<Svg>(null);

  const patchFile = (uri: string, patch: Partial<Practical>) => setFiles((all) => all.map((f) => (f.uri === uri ? { ...f, ...patch } : f)));

  /** Uploads picked files straight to Cloudinary, one after another, showing progress. */
  const upload = async (picked: Practical[]) => {
    let signed: Awaited<ReturnType<typeof signUploads>>;
    try {
      signed = await signUploads('practicals', picked.length);
    } catch {
      picked.forEach((f) => patchFile(f.uri, { status: 'failed' }));
      return;
    }
    for (const [i, f] of picked.entries()) {
      try {
        const asset = await uploadFile(signed[i], { uri: f.uri, name: f.name, mimeType: f.mimeType }, (pct) => patchFile(f.uri, { pct }));
        patchFile(f.uri, { status: 'uploaded', asset, pct: 100 });
      } catch {
        patchFile(f.uri, { status: 'failed' });
      }
    }
  };
  const retry = (f: Practical) => {
    patchFile(f.uri, { status: 'uploading', pct: 0 });
    void upload([f]);
  };

  const close = () => back('/certificates');
  const previewWidth = width - 40;
  const pictures = files.filter((f) => !f.video).length;
  const videos = files.length - pictures;

  const canContinue = [files.length > 0 && files.every((f) => f.status === 'uploaded'), name.trim().length > 1, signature.paths.length > 0][step] ?? true;

  const addFiles = async (source: 'camera' | 'library') => {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images', 'videos'], quality: 0.85, allowsMultipleSelection: true, selectionLimit: MAX_FILES - files.length };
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
    }
    const res = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (res.canceled) return;
    const tooBig: string[] = [];
    const added: Practical[] = [];
    for (const a of res.assets) {
      const video = a.type === 'video';
      const mb = (a.fileSize ?? 0) / 1024 / 1024;
      const fileName = a.fileName ?? a.uri.split('/').pop() ?? 'practical';
      if (mb > (video ? MAX_VIDEO_MB : MAX_PICTURE_MB)) tooBig.push(fileName);
      else added.push({ uri: a.uri, name: fileName, mimeType: a.mimeType ?? (video ? 'video/mp4' : 'image/jpeg'), video, status: 'uploading', pct: 0 });
    }
    const room = added.slice(0, MAX_FILES - files.length);
    setFiles((f) => [...f, ...room]);
    if (room.length) void upload(room);
    if (tooBig.length) Alert.alert('Some files are too big', `Pictures can be up to ${MAX_PICTURE_MB} MB and videos up to ${MAX_VIDEO_MB} MB.\n\n${tooBig.join('\n')}`);
  };

  const chooseSource = () =>
    Alert.alert('Add practicals', undefined, [
      { text: 'Take a picture or video', onPress: () => addFiles('camera') },
      { text: 'Choose from this phone', onPress: () => addFiles('library') },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const submit = async () => {
    if (sending) return;
    setSending(true);
    try {
      const signaturePng = await signatureToPng(signature, signatureRef);
      await submitCertificateRequest(course.id, { name: name.trim(), signaturePng, files: files.flatMap((f) => (f.asset ? [f.asset] : [])) });
      close();
    } catch (e) {
      setSending(false);
      Alert.alert("Couldn't send your request", e instanceof Error ? e.message : 'Please try again.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SignatureSnapshot signature={signature} ref={signatureRef} />
      <View style={{ paddingTop, paddingHorizontal: 20, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -12 }}>
            <Icon name="x" size={22} color={colors.foreground} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt size={20} weight={700} lh={1.2} accessibilityRole="header">
              Request your certificate
            </Txt>
            <Txt size={13} color={colors.muted}>
              {course.title}
            </Txt>
          </View>
        </View>
        <Stepper step={step} />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 18, paddingHorizontal: 20, paddingBottom: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
        {step === 0 ? (
          <>
            <Txt size={14} lh={1.45} color={colors.body}>
              Upload clear pictures and/or videos of your practical work for this course. You can add up to 20 files (pictures up to 10 MB, videos up to 100 MB each).
            </Txt>
            <Txt size={12} lh={1.45} color={colors.muted}>
              Once your certificate is approved, your practicals may be shown on our website with your first name and last initial.
            </Txt>
            <Pressable
              accessibilityRole="button"
              disabled={files.length >= MAX_FILES}
              onPress={chooseSource}
              style={({ pressed }) => ({ height: 76, borderRadius: 14, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.borderDashed, backgroundColor: pressed ? colors.primaryTint : colors.white, alignItems: 'center', justifyContent: 'center', gap: 3 })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name="upload" size={18} color={colors.primary} />
                <Txt size={14} weight={600}>
                  Take or choose pictures or videos
                </Txt>
              </View>
              <Txt size={12} color={colors.muted}>
                {files.length}/{MAX_FILES} added
              </Txt>
            </Pressable>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {files.map((f, i) => (
                <FileTile key={f.uri} file={f} tint={TINTS[i % TINTS.length]} width={(previewWidth - 10) / 2} onRemove={() => setFiles(files.filter((x) => x !== f))} onRetry={() => retry(f)} />
              ))}
            </View>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <View style={{ borderRadius: 14, borderWidth: 1, borderColor: colors.amberBorder, backgroundColor: colors.amberBgSoft, paddingVertical: 12, paddingHorizontal: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name="alertTriangle" size={16} color={colors.amberInk} strokeWidth={2.2} />
                <Txt size={14} weight={600} color={colors.amberInk}>
                  Please read carefully
                </Txt>
              </View>
              <View style={{ marginTop: 6, gap: 2 }}>
                <Bullet>
                  This is the <B>exact name printed on your certificate</B>.
                </Bullet>
                <Bullet>
                  Check the <B>spelling, capital letters and order</B> of your names.
                </Bullet>
                <Bullet>
                  Once you submit, you <B>can&apos;t change it</B>, even if you re-submit.
                </Bullet>
              </View>
            </View>
            <View style={{ gap: 6 }}>
              <Txt size={14} weight={600}>
                Full name for your certificate
              </Txt>
              <TextInput
                value={name}
                onChangeText={setName}
                autoComplete="name"
                textContentType="name"
                autoCapitalize="words"
                accessibilityLabel="Full name for your certificate"
                style={{ height: 48, borderWidth: 1.5, borderColor: colors.primary, borderRadius: 12, paddingHorizontal: 14, fontFamily: fontFamily[400], fontSize: 16, color: colors.foreground, backgroundColor: colors.white }}
              />
              <Txt size={12} color={colors.muted}>
                Type it exactly as you want it to appear.
              </Txt>
            </View>
            <Txt size={12} weight={500} color={colors.muted}>
              How it will look:
            </Txt>
            <CertificatePreview name={name.trim()} course={course.title} width={previewWidth} />
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Txt size={14} lh={1.45} color={colors.body}>
              Draw your signature below with your finger. It will be printed above the &quot;Student&quot; line on your certificate.
            </Txt>
            <SignaturePad value={signature} onChange={setSignature} />
            <Pressable
              accessibilityRole="button"
              onPress={() => setSignature({ paths: [], box: null })}
              style={({ pressed }) => ({ alignSelf: 'flex-start', height: 40, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.chip : colors.white, flexDirection: 'row', alignItems: 'center', gap: 6 })}>
              <Icon name="rotateCcw" size={16} color={colors.foreground} />
              <Txt size={14} weight={500}>
                Clear and sign again
              </Txt>
            </Pressable>
          </>
        ) : null}

        {step === 3 ? (
          <View style={{ gap: 10 }}>
            <Txt size={12} weight={500} color={colors.muted}>
              Preview of your certificate
            </Txt>
            <CertificatePreview name={name.trim()} course={course.title} width={previewWidth} signature={signature} />
            <Txt size={11} color={colors.muted}>
              The date will be the day your request is approved.
            </Txt>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <Fact label="Name on certificate" value={name.trim()} />
              <Fact label="Practicals" value={[pictures ? `${pictures} picture${pictures > 1 ? 's' : ''}` : '', videos ? `${videos} video${videos > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ')} />
            </View>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: confirmed }}
              onPress={() => setConfirmed((c) => !c)}
              style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.amberBorder, backgroundColor: colors.amberBgSoft }}>
              <View style={{ width: 18, height: 18, marginTop: 1, borderRadius: 4, borderWidth: confirmed ? 0 : 1.5, borderColor: '#8A8A94', backgroundColor: confirmed ? colors.primary : colors.white, alignItems: 'center', justifyContent: 'center' }}>
                {confirmed ? <Icon name="check" size={13} color={colors.white} strokeWidth={3} /> : null}
              </View>
              <Txt size={13} lh={1.45} color={colors.amberInk} style={{ flex: 1 }}>
                I confirm that <B>&quot;{name.trim()}&quot;</B> is spelled correctly and I understand that it <B>cannot be changed</B> after I submit this request.
              </Txt>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <View style={{ paddingTop: 12, paddingHorizontal: 20, paddingBottom, borderTopWidth: 1, borderTopColor: colors.borderSoft, backgroundColor: colors.white, flexDirection: 'row', gap: 10 }}>
        {step === 0 ? (
          <Pressable accessibilityRole="button" onPress={close} style={{ height: 52, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
            <Txt size={15} weight={500}>
              Cancel
            </Txt>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setStep(step - 1)} style={{ height: 52, paddingHorizontal: 14, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="chevronLeft" size={18} color={colors.foreground} />
            <Txt size={15} weight={500}>
              Back
            </Txt>
          </Pressable>
        )}
        {step < 3 ? (
          <PrimaryButton label="Continue" iconRight="chevronRight" disabled={!canContinue} onPress={() => setStep(step + 1)} style={{ flex: 1, gap: 6 }} />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !confirmed || sending }}
            disabled={!confirmed || sending}
            onPress={submit}
            style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: !confirmed ? colors.borderDashed : pressed ? colors.primaryDark : colors.primary, boxShadow: confirmed ? shadows.button : undefined })}>
            <Txt size={16} weight={600} color={colors.white}>
              {sending ? 'Sending…' : 'Submit request'}
            </Txt>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function Stepper({ step }: { step: number }) {
  return (
    <View accessibilityLabel={`Step ${step + 1} of 4, ${STEPS[step]}`} style={{ flexDirection: 'row', gap: 4 }}>
      {STEPS.map((label, i) => {
        const done = i < step;
        const current = i === step;
        return (
          <View key={label} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
            {/* Line from the previous step's circle to this one. */}
            {i > 0 ? <View style={{ position: 'absolute', top: 12, right: '50%', width: '104%', height: 2, backgroundColor: i <= step ? colors.primary : colors.border }} /> : null}
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: 13,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: done ? colors.primary : current ? colors.white : colors.borderSoft,
                borderWidth: current ? 2 : 0,
                borderColor: colors.primary,
              }}>
              {done ? (
                <Icon name="check" size={14} color={colors.white} strokeWidth={3} />
              ) : (
                <Txt size={12} weight={600} color={current ? colors.primary : colors.muted}>
                  {i + 1}
                </Txt>
              )}
            </View>
            <Txt size={11} weight={current ? 600 : 400} color={current ? colors.foreground : colors.muted}>
              {label}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}

function FileTile({ file, tint, width, onRemove, onRetry }: { file: Practical; tint: string; width: number; onRemove: () => void; onRetry: () => void }) {
  return (
    <View style={{ width, borderRadius: 12, borderWidth: 1, borderColor: colors.borderSoft, backgroundColor: colors.white, overflow: 'hidden' }}>
      <View style={{ aspectRatio: 16 / 9, backgroundColor: file.video ? colors.darkCard : tint, alignItems: 'center', justifyContent: 'center' }}>
        {file.video ? <Icon name="play" size={16} color={colors.white} /> : <Image source={{ uri: file.uri }} style={{ position: 'absolute', inset: 0 }} contentFit="cover" />}
        {file.status !== 'uploading' ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${file.name}`} onPress={onRemove} hitSlop={8} style={{ position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="x" size={12} color={colors.white} strokeWidth={3} />
          </Pressable>
        ) : null}
      </View>
      <View style={{ paddingVertical: 7, paddingHorizontal: 9, gap: file.status === 'uploading' ? 5 : 0 }}>
        <Txt size={11} numberOfLines={1}>
          {file.name}
        </Txt>
        {file.status === 'uploaded' ? (
          <Txt size={11} weight={500} color={colors.successInk}>
            Uploaded
          </Txt>
        ) : file.status === 'uploading' ? (
          <View style={{ height: 5, borderRadius: 99, backgroundColor: colors.borderSoft }}>
            <View style={{ width: `${file.pct ?? 0}%`, height: 5, borderRadius: 99, backgroundColor: colors.primary }} />
          </View>
        ) : (
          <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8}>
            <Txt size={11} weight={500} color={colors.danger}>
              Failed. Tap to retry
            </Txt>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function Bullet({ children }: { children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, paddingLeft: 4 }}>
      <Txt size={13} lh={1.45} color={colors.amberInk}>
        •
      </Txt>
      <Txt size={13} lh={1.45} color={colors.amberInk} style={{ flex: 1 }}>
        {children}
      </Txt>
    </View>
  );
}

function B({ children }: { children: ReactNode }) {
  return (
    <Txt size={13} lh={1.45} weight={700} color={colors.amberInk}>
      {children}
    </Txt>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, borderRadius: 12, backgroundColor: colors.chip, paddingVertical: 10, paddingHorizontal: 12 }}>
      <Txt size={12} color={colors.muted}>
        {label}
      </Txt>
      <Txt size={14} weight={600} style={{ marginTop: 2 }}>
        {value}
      </Txt>
    </View>
  );
}
