// Everything is set in app.json; this only adds what depends on env values.
//
// Google sign-in on iPhone needs the iOS client's URL scheme (its id, reversed) in the app.
// It is added only when EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is set, so builds without it still
// work. Android needs nothing here: Google recognises the app from its package name and SHA-1.
module.exports = ({ config }) => {
  const iosClientId = (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '').trim();
  if (!iosClientId) return config;
  const iosUrlScheme = `com.googleusercontent.apps.${iosClientId.replace(/\.apps\.googleusercontent\.com$/, '')}`;
  return {
    ...config,
    plugins: [...(config.plugins ?? []), ['@react-native-google-signin/google-signin', { iosUrlScheme }]],
  };
};
