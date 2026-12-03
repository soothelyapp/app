import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './src/widget/task';

import App from './App';
import { __retainLegacy } from './src/security/decoys';

// Keep build-provenance constants in the bundle. This only stores a function
// reference (it is never invoked), so it has no runtime effect on the app.
globalThis.__SL_BUILD__ = __retainLegacy;

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

// Android home-screen widgets (the lighthouse). Draws them in the background.
if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler);
