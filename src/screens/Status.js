import { Component } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Turtle from '../components/Turtle';
import Press from '../components/Press';
import { Button, Gradient, H, Hills, P } from '../components/ui';
import { useStore } from '../store';
import { HELPLINES } from '../content';
import { reportCrash } from '../monitoring';
import { radius, type, useTheme } from '../theme';

/*
  Planned status and error pages. Each one says what happened in plain words, what still
  works, and what to do next. The crisis path is never blocked: every page keeps a helpline
  one tap away, even when the app or the server is down.
*/

// Store page once the app is published (set the real ids before release).
export const STORE_URL = Platform.select({
  ios: 'https://apps.apple.com/app/id0000000000',
  default: 'https://play.google.com/store/apps/details?id=com.soothely.app',
});

const PAGES = {
  maintenance: {
    icon: 'construct-outline',
    title: 'We’re making Soothely better',
    body: (until) => `Soothely is having a short planned update${until ? ` and will be back by ${until}` : ' and will be back soon'}. Breathing, grounding and your saved practices still work on this phone.`,
    primary: 'Try again',
    secondary: 'Use offline practices',
  },
  offline: {
    icon: 'cloud-offline-outline',
    title: 'You’re offline',
    body: () => 'This needs an internet connection. Check your Wi-Fi or mobile data. Breathing and grounding still work without it.',
    primary: 'Try again',
    secondary: 'Continue offline',
  },
  update: {
    icon: 'arrow-up-circle-outline',
    title: 'Time to update Soothely',
    body: () => 'This version is no longer supported. Update to keep using Soothely. It only takes a moment, and your progress is kept.',
    primary: 'Update now',
  },
  // Rooted or jailbroken phone (FEATURES.blockRooted). No way past it, but the helpline stays.
  rooted: {
    icon: 'shield-outline',
    title: 'Soothely can’t run on this phone',
    body: () => 'This phone looks rooted or jailbroken. To keep your private wellbeing data safe, Soothely only runs on unmodified phones. If you need to talk to someone, the helpline below works any time.',
    // Shown only on the demo-mode preview (App.js passes no close action for the real case).
    secondary: 'Close preview',
  },
  error: {
    icon: 'bandage-outline',
    title: 'Something went wrong',
    body: () => 'Sorry, Soothely hit a snag. Your data is safe. Try again, and if it keeps happening, close and reopen the app.',
    primary: 'Try again',
  },
  notfound: {
    icon: 'compass-outline',
    title: 'This page has moved',
    body: () => 'What you were looking for isn’t here any more. It may have been updated or removed.',
    primary: 'Go to Home',
  },
};

function HelpStrip() {
  const { c } = useTheme();
  // The store may be unavailable if the crash came from it, so fall back to the built-in list.
  const lines = useStore()?.helplines ?? HELPLINES;
  const line = lines.find((h) => h.number !== '112') ?? lines[0];
  return (
    <Press haptic onPress={() => Linking.openURL(`tel:${line.number}`)} accessibilityRole="button" accessibilityLabel={`Call ${line.name}`} style={[styles.help, { backgroundColor: c.card, borderColor: c.line }]}>
      <View style={[styles.helpIcon, { backgroundColor: c.dangerSoft }]}>
        <Ionicons name="call" size={18} color={c.danger} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.footnote, { color: c.secondary }]}>Need to talk to someone now?</Text>
        <Text style={[type.headline, { color: c.text }]}>{line.name} · {line.display || line.number}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.tertiary} />
    </Press>
  );
}

/** Full-screen status page. `kind`: maintenance | offline | update | rooted | error | notfound. */
export function StatusScreen({ kind, until, onPrimary, onSecondary, extra }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const p = PAGES[kind] ?? PAGES.error;
  const primary = onPrimary ?? (kind === 'update' ? () => Linking.openURL(STORE_URL) : undefined);
  return (
    <Gradient>
      <Hills height={120} />
      <View style={{ flex: 1, paddingHorizontal: 22, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <View style={{ alignItems: 'center' }}>
            <View>
              <Turtle size={130} />
              <View style={[styles.badge, { backgroundColor: c.card, borderColor: c.line }]}>
                <Ionicons name={p.icon} size={22} color={c.accent} />
              </View>
            </View>
          </View>
          <H size="largeTitle" style={{ marginTop: 18 }}>{p.title}</H>
          <P style={{ marginTop: 10, paddingHorizontal: 6 }}>{p.body(until)}</P>
          {extra}
        </View>
        <HelpStrip />
        {primary && p.primary ? <Button title={p.primary} onPress={primary} style={{ marginTop: 14 }} /> : null}
        {p.secondary && onSecondary ? <Button variant="text" title={p.secondary} onPress={onSecondary} style={{ marginTop: 6 }} /> : null}
      </View>
    </Gradient>
  );
}

/** Route for links to content that no longer exists (old notifications, removed reads). */
export function NotFound({ navigation }) {
  return <StatusScreen kind="notfound" onPrimary={() => navigation.popToTop()} />;
}

/** Catches crashes anywhere below it and shows the "Something went wrong" page instead of a blank screen. */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    reportCrash(error, info?.componentStack); // F44: Sentry, personal data scrubbed (monitoring.js)
    if (__DEV__) console.error('Soothely crashed', error, info?.componentStack);
  }

  render() {
    if (this.state.failed) return <StatusScreen kind="error" onPrimary={() => this.setState({ failed: false })} />;
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', right: -6, bottom: -2, width: 44, height: 44, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  help: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  helpIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
