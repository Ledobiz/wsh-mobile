import { Platform } from 'react-native';

import { api } from './api';

/**
 * Uploads straight from the phone to Cloudinary. The website signs each upload for a file
 * name in this student's own folder, then checks Cloudinary's reply when the form is sent,
 * so large videos never pass through the website.
 */
export type UploadKind = 'practicals' | 'signatures' | 'reviews' | 'avatars';

type SignedUpload = { cloudName: string; apiKey: string; timestamp: number; publicId: string; signature: string };

/** What the website needs back to check an upload. */
export type UploadedAsset = {
  publicId: string;
  version: number;
  signature: string;
  resourceType: 'image' | 'video';
  secureUrl: string;
  bytes: number;
  format?: string;
};

export async function signUploads(kind: UploadKind, count: number): Promise<SignedUpload[]> {
  const data = await api<{ uploads: SignedUpload[] }>('/uploads/sign', { body: { kind, count } });
  return data.uploads;
}

/** A picked file (`uri`) or a generated image (`dataUri`, e.g. the drawn signature). */
export type UploadSource = { uri: string; name: string; mimeType: string } | { dataUri: string };

async function filePart(source: UploadSource): Promise<string | Blob | { uri: string; name: string; type: string }> {
  if ('dataUri' in source) return source.dataUri;
  // Phones send the file from its address; the web preview needs the bytes.
  if (Platform.OS !== 'web') return { uri: source.uri, name: source.name, type: source.mimeType };
  return (await fetch(source.uri)).blob();
}

export async function uploadFile(signed: SignedUpload, source: UploadSource, onProgress?: (pct: number) => void): Promise<UploadedAsset> {
  const form = new FormData();
  form.append('file', (await filePart(source)) as Blob);
  form.append('api_key', signed.apiKey);
  form.append('timestamp', String(signed.timestamp));
  form.append('public_id', signed.publicId);
  form.append('signature', signed.signature);

  // XMLHttpRequest, because fetch can't report upload progress.
  const result = await new Promise<Record<string, unknown>>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${signed.cloudName}/auto/upload`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(json);
        else reject(new Error(json?.error?.message ?? 'Upload failed.'));
      } catch {
        reject(new Error('Upload failed.'));
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed. Check your internet connection."));
    xhr.send(form);
  });

  return {
    publicId: String(result.public_id),
    version: Number(result.version),
    signature: String(result.signature),
    resourceType: result.resource_type === 'video' ? 'video' : 'image',
    secureUrl: String(result.secure_url),
    bytes: Number(result.bytes),
    format: typeof result.format === 'string' ? result.format : undefined,
  };
}

/** Signs and uploads several files, in turn. */
export async function uploadAll(kind: UploadKind, sources: UploadSource[]): Promise<UploadedAsset[]> {
  if (!sources.length) return [];
  const signed = await signUploads(kind, sources.length);
  const done: UploadedAsset[] = [];
  for (const [i, source] of sources.entries()) done.push(await uploadFile(signed[i], source));
  return done;
}
