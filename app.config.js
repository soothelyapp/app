// app.json holds the settings. This file only adds Google sign-in on iPhone, which needs its
// own client ID from Google Cloud (type: iOS, bundle ID com.soothely.app). Without the ID the
// iPhone app is built as before, with the Google button hidden. Android does not use this.
const SUFFIX = '.apps.googleusercontent.com';

module.exports = ({ config }) => {
  const id = (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '').trim();
  if (!id) return config;
  if (!id.endsWith(SUFFIX)) {
    throw new Error(`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID must end with ${SUFFIX}`);
  }
  // Google returns to the app through the client ID written backwards.
  const iosUrlScheme = `com.googleusercontent.apps.${id.slice(0, -SUFFIX.length)}`;
  return {
    ...config,
    plugins: [...(config.plugins || []), ['@react-native-google-signin/google-signin', { iosUrlScheme }]],
  };
};
