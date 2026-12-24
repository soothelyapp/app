# Soothely app

Expo (React Native) app for Soothely.

## Run

```
npm install
cp .env.example .env
npx expo start
```

## Over-the-air updates

`expo-updates` is set up. Each EAS build listens to the channel named after its profile
(`development`, `preview`, `production`). Builds made before 22 Dec 2026 cannot receive updates.

- An update can change JavaScript and assets only. If you add a native package, or change permissions
  or plugins in `app.json`, raise `version` and make a new store build.
- `eas update` does not read the `env` block in `eas.json`. Before the first update, add
  `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to the EAS environments, then run:

```powershell
npx eas-cli update --channel preview --environment preview --message "What changed"
```

Test on `preview` first, then repeat with `production` for both options.

## Crash reports (Sentry)

Off until `EXPO_PUBLIC_SENTRY_DSN` is set, and always off in development. Errors only: emails, codes, tokens,
IP addresses and console lines are never sent (`src/monitoring.js`).

To turn it on:
1. In Sentry, create a React Native project. In its security and privacy settings, turn on "Prevent Storing of IP Addresses".
2. In EAS environment variables (preview and production), add `EXPO_PUBLIC_SENTRY_DSN`. The DSN is not a secret.
3. For readable file names and lines, also add `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` (as a **secret**, never in
   the repo), then remove `SENTRY_DISABLE_AUTO_UPLOAD` from the preview and production profiles in `eas.json`.
4. Make a new build. Store builds report as `production`, test builds as `preview`.
