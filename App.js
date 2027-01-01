import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme, DarkTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ThemeProvider, useTheme } from './src/theme';
import { StoreProvider, useStore } from './src/store';
import BackgroundMusic from './src/components/BackgroundMusic';
import Splash from './src/screens/Splash';
import Onboarding from './src/screens/Onboarding';
import Tabs from './src/screens/Tabs';
import Chat from './src/screens/Chat';
import { FEATURES } from './src/features';
import * as Notifications from 'expo-notifications';
import { useFonts } from 'expo-font';
import { FunnelDisplay_300Light, FunnelDisplay_400Regular, FunnelDisplay_500Medium, FunnelDisplay_600SemiBold, FunnelDisplay_700Bold } from '@expo-google-fonts/funnel-display';
import { FunnelSans_400Regular, FunnelSans_500Medium, FunnelSans_600SemiBold, FunnelSans_700Bold } from '@expo-google-fonts/funnel-sans';
// expo-notifications has no getLastNotificationResponse on web; use a no-op hook there.
const useLastNotificationResponse = Platform.OS === 'web' ? () => null : Notifications.useLastNotificationResponse;
import { cancelNudges, scheduleNudges } from './src/nudges';
import { registerForPush } from './src/notify';
import Walk from './src/screens/Walk';
import { ReadList, Reader } from './src/screens/Read';
import { ComfortMe, FeelingIntro, ChooseMode, AudioJourney, StepJourney, Complete } from './src/screens/Comfort';
import { Morning, Affirmations, Evening, Reflection, EveningNotes, Breathe, BreatheSession, TinyResets } from './src/screens/Practices';
import { Support, Helplines, ChooseState, Grounding, MyDetails, MyJourney, Settings, SettingChoice, About, Help, Licenses, Plus } from './src/screens/Account';
import { SignIn, SignUp, VerifyEmail, LogIn, CodeLogin, ForgotPassword, ChangePassword } from './src/screens/Auth';
import { Account, PrivacyChoices, YourData, DeleteAccount, Reminders, AgeBlocked } from './src/screens/Privacy';
import { ErrorBoundary, NotFound, StatusScreen } from './src/screens/Status';
import { initMonitoring } from './src/monitoring';
import { trackScreen } from './src/analytics';

// F44: crash reports start before anything renders (off without a DSN, and in development).
initMonitoring();

const Stack = createNativeStackNavigator();
const navRef = createNavigationContainerRef();

const SCREENS = {
  ComfortMe, FeelingIntro, ChooseMode, AudioJourney, StepJourney, Complete,
  Morning, Affirmations, Evening, Reflection, EveningNotes, Breathe, BreatheSession, TinyResets,
  Support, Helplines, ChooseState, Grounding, MyDetails, MyJourney, Settings, SettingChoice, About, Help, Licenses, Walk, ReadList, Reader,
  SignIn, SignUp, VerifyEmail, LogIn, CodeLogin, ForgotPassword, ChangePassword,
  Account, PrivacyChoices, YourData, DeleteAccount, Reminders, NotFound,
  ...(FEATURES.sooth ? { Chat } : {}),
  ...(FEATURES.plus ? { Plus } : {}),
};

function Root() {
  const { c } = useTheme();
  const s = useStore();
  const [splashDone, setSplashDone] = useState(false);
  const [splashGone, setSplashGone] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  const [obShown, setObShown] = useState(false);
  const [obLeaving, setObLeaving] = useState(false);
  const obMounted = useRef(false);
  const obFade = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    obMounted.current = obShown || obLeaving;
  }, [obShown, obLeaving]);
  useEffect(() => {
    if (!obLeaving) return;
    obFade.setValue(1);
    Animated.timing(obFade, { toValue: 0, duration: 650, delay: 120, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(() => setObLeaving(false));
  }, [obLeaving, obFade]);
  const pending = useRef(null);
  const [fontsLoaded, fontError] = useFonts({
    FunnelDisplay_300Light, FunnelDisplay_400Regular, FunnelDisplay_500Medium, FunnelDisplay_600SemiBold, FunnelDisplay_700Bold,
    FunnelSans_400Regular, FunnelSans_500Medium, FunnelSans_600SemiBold, FunnelSans_700Bold,
  });
  const fontsReady = fontsLoaded || !!fontError;

  // Wait up to 3 s after the splash for the saved profile, so returning users skip onboarding.
  useEffect(() => {
    if (!splashDone) return undefined;
    const t = setTimeout(() => setGaveUp(true), 3000);
    return () => clearTimeout(t);
  }, [splashDone]);

  // Signing out or deleting the account makes this phone a fresh guest: show the welcome flow again.
  useEffect(() => {
    if (s.ready && !s.onboardingCompleted) setOnboarded(false);
  }, [s.ready, s.onboardingCompleted]);

  // splash -> onboarding (first launch only, with the 18+ gate) -> app. Under 18 -> blocked (F4).
  const phase = !splashDone || !fontsReady || (!s.ready && !gaveUp)
    ? 'splash'
    : s.ageBlocked ? 'blocked' : s.onboardingCompleted || onboarded ? 'app' : 'onboarding';

  // Keep Onboarding mounted through applySession flipping phase to 'app' so returning users fade out instead of remounting at intro.
  if (phase === 'onboarding' && !obShown) setObShown(true);
  if (phase === 'app' && obShown) {
    setObShown(false);
    if (!obLeaving) setObLeaving(true);
  }
  if (phase === 'blocked' && obShown) setObShown(false);
  useEffect(() => {
    if (phase === 'onboarding') obFade.setValue(1);
  }, [phase, obFade]);

  // Random nudges: reshuffle on every app open while reminders are on.
  useEffect(() => {
    if (!s.ready) return undefined;
    // Short delay so typing a name doesn't reschedule on every keystroke.
    const t = setTimeout(() => {
      if (!s.reminders) return cancelNudges();
      scheduleNudges(s.displayName, s.reminderTimes);
      if (FEATURES.pushCampaigns) registerForPush(); // outside the PRD, off
    }, 1500);
    return () => clearTimeout(t);
  }, [s.ready, s.reminders, s.displayName, s.reminderTimes]);

  // Tapping a notification opens the screen it points to.
  const response = useLastNotificationResponse();
  const handled = useRef(null);
  const [navReady, setNavReady] = useState(false);
  useEffect(() => {
    const id = response?.notification?.request?.identifier;
    const screen = response?.notification?.request?.content?.data?.screen;
    if (!id || handled.current === id || phase !== 'app' || !navReady) return;
    handled.current = id;
    // A link to a screen this version doesn't have (old or removed) gets the planned page.
    if (screen) navRef.navigate(SCREENS[screen] ? screen : 'NotFound');
  }, [response, phase, navReady]);
  // Links from the home-screen widget: soothely://support (the lighthouse) and
  // soothely://grounding. Kept until the app is ready, then opened once.
  const [link, setLink] = useState(null); // { url } — a new object per tap, so repeats open too
  const linkDone = useRef(null);
  useEffect(() => {
    Linking.getInitialURL().then((url) => url && setLink({ url })).catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => setLink({ url }));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!link || linkDone.current === link || phase !== 'app' || !navReady) return;
    linkDone.current = link;
    const path = link.url.replace(/^soothely:\/\//, '').split(/[?#]/)[0].replace(/\/$/, '');
    const screen = { support: 'Support', grounding: 'Grounding' }[path];
    if (screen) navRef.navigate(screen);
  }, [link, phase, navReady]);

  const navTheme = {
    ...(c.dark ? DarkTheme : DefaultTheme),
    colors: { ...(c.dark ? DarkTheme : DefaultTheme).colors, background: c.bg, card: c.card, text: c.text, primary: c.accent, border: c.separator },
  };

  return (
    <View style={{ flex: 1, backgroundColor: phase === 'splash' ? '#161E33' : c.bg }}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <BackgroundMusic enabled={phase === 'app' && s.music} />
      {/* Hidden from screen readers while a status page covers it. */}
      <View style={{ flex: 1 }} aria-hidden={!!s.appStatus && phase !== 'splash'} importantForAccessibility={s.appStatus && phase !== 'splash' ? 'no-hide-descendants' : 'auto'}>
      {phase === 'app' ? (
        <NavigationContainer
          ref={navRef}
          theme={navTheme}
          onReady={() => {
            if (pending.current) navRef.navigate(pending.current);
            pending.current = null;
            setNavReady(true);
            trackScreen(navRef.getCurrentRoute()?.name);
          }}
          // Screen names only, and only after analytics consent (analytics.js).
          onStateChange={() => trackScreen(navRef.getCurrentRoute()?.name)}
        >
          <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade', animationDuration: 320, contentStyle: { backgroundColor: c.bg }, gestureEnabled: true, fullScreenGestureEnabled: true }}>
            <Stack.Screen name="Tabs" component={Tabs} />
            {Object.entries(SCREENS).map(([name, comp]) => (
              <Stack.Screen key={name} name={name} component={comp} options={name === 'Complete' ? { gestureEnabled: false, animation: 'fade' } : undefined} />
            ))}
          </Stack.Navigator>
        </NavigationContainer>
      ) : null}
      {/* Onboarding stays on top of the app for a moment and fades away into it. */}
      {phase === 'onboarding' || obLeaving ? (
        <Animated.View pointerEvents={obLeaving ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, { opacity: obFade }]}>
          <Onboarding
            onDone={(target) => {
              pending.current = target;
              if (obMounted.current && !obLeaving) setObLeaving(true);
              setOnboarded(true);
            }}
          />
        </Animated.View>
      ) : null}
      {phase === 'blocked' ? <AgeBlocked /> : null}
      </View>
      {/* Planned status pages sit above everything except the splash. Update required can't be dismissed. */}
      {s.appStatus && phase !== 'splash' ? (
        <View style={StyleSheet.absoluteFill}>
          <StatusScreen
            kind={s.appStatus.kind}
            until={s.appStatus.until}
            onPrimary={s.appStatus.kind === 'update' && !s.appStatus.preview ? undefined : s.appStatus.preview ? s.dismissStatus : s.checkStatus}
            onSecondary={s.appStatus.kind === 'update' || (s.appStatus.kind === 'rooted' && !s.appStatus.preview) ? undefined : s.dismissStatus}
            extra={s.appStatus.preview ? <Text style={{ textAlign: 'center', color: c.tertiary, marginTop: 12 }}>Preview (demo mode). Buttons close it.</Text> : null}
          />
        </View>
      ) : null}
      {!splashGone ? <Splash onDone={() => setSplashDone(true)} leaving={phase !== 'splash'} onGone={() => setSplashGone(true)} /> : null}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ErrorBoundary>
          <StoreProvider>
            <Root />
          </StoreProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
