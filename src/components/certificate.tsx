import { Image } from 'expo-image';
import { useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { PanResponder, Platform, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';
import { Txt } from './Txt';

/** One stroke of the signature, as an SVG path in pad coordinates. */
export type Signature = { paths: string[]; box: { x: number; y: number; w: number; h: number } | null };

const PREVIEW_W = 350;
const PREVIEW_H = 247;

/** "December 11, 2026" in capitals, as printed on the certificate. */
export function certificateDate(d = new Date()) {
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase();
}

/**
 * The website's certificate template with the student's name, the date, the course
 * sentence and (optionally) the signature placed where the printed certificate has them.
 */
export function CertificatePreview({ name, course, width, signature }: { name: string; course: string; width: number; signature?: Signature }) {
  const k = width / PREVIEW_W;
  const height = Math.round(PREVIEW_H * k);
  const sig = signature?.box;
  return (
    <View accessibilityLabel="Certificate preview" style={{ width, height, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
      <Image source={require('@/assets/images/certificate-template.webp')} style={{ position: 'absolute', inset: 0 }} contentFit="fill" />
      <Text numberOfLines={1} style={{ position: 'absolute', left: 0, right: 0, bottom: height * 0.488, textAlign: 'center', fontFamily: 'Playball_400Regular', fontSize: 22 * k, lineHeight: 22 * k * 1.15, color: colors.primary }}>
        {name}
      </Text>
      <View style={{ position: 'absolute', left: 0, right: 0, top: height * 0.549 - 4 * k, alignItems: 'center', transform: [{ translateX: -0.003 * width }] }}>
        <Text style={{ fontFamily: 'ZillaSlab_700Bold', fontSize: 8 * k, lineHeight: 8 * k, color: colors.white }}>{certificateDate()}</Text>
      </View>
      <Text style={{ position: 'absolute', left: width * 0.135, width: width * 0.73, top: height * 0.636, textAlign: 'center', fontFamily: 'Hind_500Medium', fontSize: 7.5 * k, lineHeight: 7.5 * k * 1.19, color: '#121212' }}>
        Has Successfully Completed The Online {course} Class And Has Satisfactorily Met The Requirements For This Certificate.
      </Text>
      {signature && sig ? (
        <Svg
          width={60 * k}
          height={20 * k}
          viewBox={`${sig.x} ${sig.y} ${Math.max(sig.w, 1)} ${Math.max(sig.h, 1)}`}
          style={{ position: 'absolute', left: width * 0.788 - 30 * k, bottom: height * 0.176 }}>
          {signature.paths.map((d, i) => (
            <Path key={i} d={d} fill="none" stroke="#1C1C22" strokeWidth={Math.max(sig.w / 40, 2)} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </Svg>
      ) : null}
      <View style={{ position: 'absolute', left: width * 0.748 - 100, width: 200, bottom: height * 0.126, alignItems: 'center' }}>
        <Text numberOfLines={1} style={{ fontFamily: 'ZillaSlab_700Bold', fontSize: 7.5 * k, lineHeight: 7.5 * k, color: colors.primary }}>
          {name.toUpperCase()}
        </Text>
      </View>
    </View>
  );
}

/** Finger signature pad: 200 tall with a dashed line to sign above. */
export function SignaturePad({ value, onChange }: { value: Signature; onChange: Dispatch<SetStateAction<Signature>> }) {
  const [live, setLive] = useState('');

  const [responder] = useState(() => {
    // The stroke being drawn; lives with the handlers, not in render.
    const current: { stroke: { d: string; pts: [number, number][] } | null } = { stroke: null };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        current.stroke = { d: `M${x.toFixed(1)} ${y.toFixed(1)}`, pts: [[x, y]] };
        setLive(current.stroke.d);
      },
      onPanResponderMove: (e) => {
        const c = current.stroke;
        if (!c) return;
        const { locationX: x, locationY: y } = e.nativeEvent;
        c.d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
        c.pts.push([x, y]);
        setLive(c.d);
      },
      onPanResponderRelease: () => {
        const c = current.stroke;
        current.stroke = null;
        setLive('');
        if (!c) return;
        const xs = c.pts.map((p) => p[0]);
        const ys = c.pts.map((p) => p[1]);
        // A tap makes a single point; give it a dot so it still shows.
        const d = c.pts.length === 1 ? `${c.d} l0.1 0` : c.d;
        onChange((prev) => {
          let x1 = Math.min(...xs), y1 = Math.min(...ys), x2 = Math.max(...xs), y2 = Math.max(...ys);
          if (prev.box) {
            x1 = Math.min(x1, prev.box.x + 4);
            y1 = Math.min(y1, prev.box.y + 4);
            x2 = Math.max(x2, prev.box.x + prev.box.w - 4);
            y2 = Math.max(y2, prev.box.y + prev.box.h - 4);
          }
          return { paths: [...prev.paths, d], box: { x: x1 - 4, y: y1 - 4, w: x2 - x1 + 8, h: y2 - y1 + 8 } };
        });
      },
    });
  });

  const [w, setW] = useState(0);
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={value.paths.length ? 'Signature pad with a signature drawn' : 'Signature pad, draw your signature'}
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      style={{ height: 200, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, overflow: 'hidden' }}
      {...responder.panHandlers}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 22, right: 22, bottom: 36, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: colors.borderDashed }} />
      <Txt pointerEvents="none" size={11} color={colors.placeholder} style={{ position: 'absolute', left: 22, bottom: 14 }}>
        Sign above the line
      </Txt>
      {w ? (
        <Svg pointerEvents="none" width={w} height={200} style={{ position: 'absolute', left: 0, top: 0 }}>
          {[...value.paths, live].filter(Boolean).map((d, i) => (
            <Path key={i} d={d} fill="none" stroke="#1C1C22" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

/** Size of the signature picture sent to the website, which prints it on the certificate. */
const SIGNATURE_PNG = { width: 600, height: 200 };

const signatureStroke = (box: NonNullable<Signature['box']>) => Math.max(box.w / 40, 2);

/**
 * The signature drawn into an off-screen SVG, so it can be turned into a PNG on the phone
 * (`signatureToPng`). Render it once inside the screen that submits the signature.
 */
export function SignatureSnapshot({ signature, ref }: { signature: Signature; ref: RefObject<Svg | null> }) {
  const box = signature.box;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -10000, top: 0, width: SIGNATURE_PNG.width, height: SIGNATURE_PNG.height }}>
      {box ? (
        <Svg ref={ref} width={SIGNATURE_PNG.width} height={SIGNATURE_PNG.height} viewBox={`${box.x} ${box.y} ${Math.max(box.w, 1)} ${Math.max(box.h, 1)}`}>
          {signature.paths.map((d, i) => (
            <Path key={i} d={d} fill="none" stroke="#1C1C22" strokeWidth={signatureStroke(box)} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

/** The drawn signature as a transparent PNG data URI, ready to upload. */
export function signatureToPng(signature: Signature, ref: RefObject<Svg | null>): Promise<string> {
  const box = signature.box;
  if (!box || !signature.paths.length) return Promise.reject(new Error('Please add your signature.'));
  const { width, height } = SIGNATURE_PNG;

  if (Platform.OS !== 'web') {
    return new Promise((resolve, reject) => {
      if (!ref.current) return reject(new Error("Couldn't prepare your signature. Please try again."));
      ref.current.toDataURL((base64) => resolve(`data:image/png;base64,${base64}`), { width, height });
    });
  }

  // Web preview: draw the same SVG onto a canvas.
  const paths = signature.paths
    .map((d) => `<path d="${d}" fill="none" stroke="#1C1C22" stroke-width="${signatureStroke(box)}" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box.x} ${box.y} ${Math.max(box.w, 1)} ${Math.max(box.h, 1)}">${paths}</svg>`;
  return new Promise((resolve, reject) => {
    const img = new globalThis.Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d')?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error("Couldn't prepare your signature. Please try again."));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}
