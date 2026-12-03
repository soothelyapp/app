import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { HELPLINES } from '../content';

/*
  Android home-screen widgets for the lighthouse (F32 to F34). Free, offline, never gated:
  the helplines are built in, so the widget needs no data and never goes stale.
  - Tapping a number opens the phone's dialer with it typed in (no call permission, and no
    accidental calls). The person still presses call.
  - Tapping anywhere else opens the app on the lighthouse (soothely://support), or on
    5-4-3-2-1 grounding (soothely://grounding).
  Fonts come from the widget config plugin (app.json), by file name.
*/

const NIGHT = '#161E33';
const MOON = '#F7F1E5';
const MUTED = '#9AA6B8';
const RED = '#C8423A';
const DISPLAY = 'FunnelDisplay_700Bold';
const SANS = 'FunnelSans_500Medium';

const tele = HELPLINES.find((h) => h.number === '14416') || HELPLINES[0];
const emergency = HELPLINES.find((h) => h.number === '112') || HELPLINES[1];

const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M9.2 21 10.3 8.6h3.4L14.8 21z" fill="#F7F1E5"/><path d="M9.62 16.2h4.76l.3 3.1H9.32zM10.12 10.6h3.76l.22 2.4H9.9z" fill="#C8423A"/><rect x="10" y="5.4" width="4" height="3.2" rx=".5" fill="#FEA77A"/><path d="M9.4 5.6 12 3.2l2.6 2.4z" fill="#C8423A"/></svg>`;
const TOWER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 330"><path d="M52 330 60 112h30l8 218z" fill="#E9E2D6"/><path d="M57.4 190h35.2l1.7 44H55.7zM55.2 260h39.6l1.6 44H53.6zM59.6 130h30.8l1.4 30H58.2z" fill="#C8423A"/><rect x="58" y="80" width="34" height="32" rx="3" fill="#FFE7C2"/><path d="M52 82 75 58l23 24z" fill="#C8423A"/><rect x="50" y="110" width="50" height="6" rx="2" fill="#2B3550"/></svg>`;
const PHONE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/></svg>`;

const open = (path) => ({ clickAction: 'OPEN_URI', clickActionData: { uri: `soothely://${path}` } });
const dial = (number) => ({ clickAction: 'OPEN_URI', clickActionData: { uri: `tel:${number}` } });

function CallButton({ number, wide }) {
  return (
    <FlexWidget
      {...dial(number)}
      style={{
        height: 34,
        width: wide ? 'match_parent' : 'wrap_content',
        paddingHorizontal: 12,
        borderRadius: 17,
        backgroundColor: RED,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flexGap: 6,
      }}
    >
      <SvgWidget svg={PHONE} style={{ width: 14, height: 14 }} />
      <TextWidget text={wide ? `call ${number}` : number} style={{ fontSize: 13, fontFamily: SANS, color: '#FFFFFF' }} />
    </FlexWidget>
  );
}

// Small, about 2 x 2 cells: one tap to Tele-MANAS.
export function LighthouseSmall() {
  return (
    <FlexWidget
      {...open('support')}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: NIGHT,
        borderRadius: 24,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 6 }}>
        <SvgWidget svg={ICON} style={{ width: 22, height: 22 }} />
        <TextWidget text="the lighthouse" style={{ fontSize: 12, fontFamily: SANS, color: MUTED }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'column' }}>
        <TextWidget text={tele.display || tele.number} style={{ fontSize: 30, fontFamily: DISPLAY, color: MOON }} />
        <TextWidget text={`${tele.name} · free, 24/7`} style={{ fontSize: 11, fontFamily: SANS, color: MUTED }} />
      </FlexWidget>
      <CallButton number={tele.number} wide />
    </FlexWidget>
  );
}

// Medium, about 4 x 2 cells: both numbers, and a way into grounding.
export function LighthouseMedium() {
  return (
    <FlexWidget
      {...open('support')}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: NIGHT,
        borderRadius: 24,
        paddingVertical: 14,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
      }}
    >
      <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'column', justifyContent: 'space-between' }}>
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text="you’re not alone." style={{ fontSize: 15, fontFamily: SANS, color: MOON }} />
          <TextWidget text="the lighthouse is on." style={{ fontSize: 16, fontFamily: DISPLAY, color: MOON }} />
        </FlexWidget>
        <FlexWidget style={{ flexDirection: 'row', flexGap: 8 }}>
          <CallButton number={tele.number} />
          <CallButton number={emergency.number} />
        </FlexWidget>
        <TextWidget {...open('grounding')} text="5-4-3-2-1 grounding ›" style={{ fontSize: 12, fontFamily: SANS, color: MUTED }} />
      </FlexWidget>
      <SvgWidget svg={TOWER} style={{ width: 44, height: 96 }} />
    </FlexWidget>
  );
}

export const WIDGETS = { LighthouseSmall, LighthouseMedium };
