// Expo's default bundler settings plus Sentry's debug IDs, which let Sentry match a crash in
// the minified app to the real file and line once source maps are uploaded (see README).
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
