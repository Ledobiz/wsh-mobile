// expo-notifications is used only for notices made on the phone (lesson downloads).
// Pushes from the website come through OneSignal, so Expo's Firebase listener is taken out
// of the Android build: otherwise it could catch OneSignal's pushes.
const { withAndroidManifest } = require('expo/config-plugins');

const SERVICE = 'expo.modules.notifications.service.ExpoFirebaseMessagingService';

module.exports = function withLocalNotificationsOnly(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.$ = { ...manifest.$, 'xmlns:tools': 'http://schemas.android.com/tools' };
    const app = manifest.application?.[0];
    if (!app) return cfg;
    app.service = (app.service ?? []).filter((s) => s.$?.['android:name'] !== SERVICE);
    app.service.push({ $: { 'android:name': SERVICE, 'tools:node': 'remove' } });
    return cfg;
  });
};
