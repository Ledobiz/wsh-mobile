import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { accessToken, siteUrl } from './api';

/** Downloads an approved certificate's PDF with the app's sign-in and opens it. */
export async function openCertificatePdf(downloadPath: string, fileName: string) {
  const url = siteUrl(downloadPath);
  const token = await accessToken();

  if (Platform.OS === 'web') {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error("Couldn't download your certificate. Please try again.");
    window.open(URL.createObjectURL(await res.blob()), '_blank');
    return;
  }

  const dir = new Directory(Paths.cache, 'certificates');
  if (!dir.exists) dir.create();
  const file = new File(dir, fileName);
  if (file.exists) file.delete();
  await File.downloadFileAsync(url, file, { headers: { Authorization: `Bearer ${token}` } });
  // The share sheet lists the phone's PDF viewers, plus saving and sending.
  await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Your certificate' });
}
