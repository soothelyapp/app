# See the app on an iPhone Simulator

You need a Mac with Xcode (open it once so it installs the iOS Simulator). No Apple Developer
account is needed for the Simulator.

## Run it from the code

```bash
git clone https://github.com/soothelyapp/app.git soothely   # or: git pull
cd soothely
npm install
```

Create `.env` in this folder (these values are public, not secrets):

```
EXPO_PUBLIC_API_URL=https://api.soothely.app
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=1077723527519-f75h3aace8blfn1evhf4gqv02qktge7a.apps.googleusercontent.com
EXPO_PUBLIC_SUPPORT_EMAIL=support@soothely.app
```

Then build and open it (needs CocoaPods: `brew install cocoapods`):

```bash
npx expo run:ios
```

The `ios/` folder is generated. Do not edit or commit it.

## Or install a ready-made Simulator build

```bash
npx eas-cli build --profile ios-simulator --platform ios
npx eas-cli build:run --platform ios
```

This uses the project's Expo account (`soothelyapp`).

## Audio

Open a feeling, start its reset and press play. The app plays the track published in the admin
under Narration. If none is published, or the server cannot be reached, it plays the bundled
demo voice and shows "demo narration".

## Not on iPhone yet

- Google sign-in: the code is ready, but the button stays hidden until
  `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` is set for the build (see `.env.example`)
- Sign in with Apple, push notifications and in-app purchase (need the Apple Developer account)
- The home-screen widget (Android only)
- The App Store link is a placeholder until the app has a store ID
