import Constants from 'expo-constants';
import PostHog from 'posthog-react-native';

const token = Constants.expoConfig?.extra?.posthogProjectToken?.trim() || undefined;
const host = Constants.expoConfig?.extra?.posthogHost?.trim() || undefined;

if (!token && __DEV__) {
  console.error(
    'POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once POSTHOG_PROJECT_TOKEN is configured'
  );
}

if (!host && __DEV__) {
  console.error(
    'POSTHOG_HOST variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once POSTHOG_HOST is configured'
  );
}

export const posthog = token && host
  ? new PostHog(token, {
      host,
      captureAppLifecycleEvents: true,
      errorTracking: {
        autocapture: {
          uncaughtExceptions: true,
          unhandledRejections: true,
        },
      },
      logs: {
        serviceName: 'soothely-mobile',
        serviceVersion: Constants.expoConfig?.version,
        environment: __DEV__ ? 'development' : 'production',
      },
    })
  : null;

const logAttributes = (attributes) => ({ log_source: 'soothely_app', ...attributes });

export const posthogLog = {
  info: (message, attributes = {}) => posthog?.logger.info(message, logAttributes(attributes)),
  warn: (message, attributes = {}) => posthog?.logger.warn(message, logAttributes(attributes)),
};
