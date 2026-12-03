import { FlexWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { HELPLINES } from '../content';
import { lighthouseScene } from './scene';

/*
  Android home-screen widgets for the lighthouse (F32 to F34). Free, offline, never gated:
  the helplines are built in, so the widget needs no data and never goes stale.
  - The night sea and lighthouse are drawn at the widget's real size (scene.js), so the
    widget looks right at 2 x 2, 4 x 2 or stretched taller. Layout adapts to the size.
  - Tapping a number opens the phone's dialer with it typed in (no call permission, and no
    accidental calls). The person still presses call.
  - Tapping anywhere else opens the app on the lighthouse (soothely://support), or on
    5-4-3-2-1 grounding (soothely://grounding).
  Fonts come from the widget config plugin (app.json), by file name.
*/

const MOON = '#F7F1E5';
const MUTED = '#AEB8C8';
const RED = '#C8423A';
const LIGHT = 'FunnelDisplay_300Light';
const DISPLAY = 'FunnelDisplay_700Bold';
const SANS = 'FunnelSans_500Medium';
const R = 24;

const tele = HELPLINES.find((h) => h.number === '14416') || HELPLINES[0];
const emergency = HELPLINES.find((h) => h.number === '112') || HELPLINES[1];

const PHONE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/></svg>`;

const open = (path) => ({ clickAction: 'OPEN_URI', clickActionData: { uri: `soothely://${path}` } });
const dial = (number) => ({ clickAction: 'OPEN_URI', clickActionData: { uri: `tel:${number}` } });

function CallButton({ number, label, wide, big }) {
  const hgt = big ? 42 : 36;
  return (
    <FlexWidget
      {...dial(number)}
      style={{
        height: hgt,
        width: wide ? 'match_parent' : 'wrap_content',
        paddingHorizontal: big ? 16 : 13,
        borderRadius: hgt / 2,
        backgroundColor: RED,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flexGap: 7,
      }}
    >
      <SvgWidget svg={PHONE} style={{ width: big ? 15 : 13, height: big ? 15 : 13 }} />
      <TextWidget text={label || number} style={{ fontSize: big ? 15 : 13.5, fontFamily: DISPLAY, color: '#FFFFFF' }} />
    </FlexWidget>
  );
}

// Root: the scene underneath, the words and buttons on top.
function Frame({ w, h, scene, children }) {
  return (
    <OverlapWidget {...open('support')} style={{ width: w, height: h, borderRadius: R, overflow: 'hidden' }}>
      <SvgWidget svg={lighthouseScene({ w, h, radius: R, ...scene })} style={{ width: w, height: h }} />
      {children}
    </OverlapWidget>
  );
}

// Small, about 2 x 2: one tap to Tele-MANAS.
export function LighthouseSmall({ width = 160, height = 160 }) {
  const w = Math.round(width);
  const h = Math.round(height);
  // The lighthouse stands on the water line just above the call button, so nothing covers it.
  const seaTop = h - 62;
  const towerH = Math.min(seaTop * 0.62, 110);
  return (
    <Frame w={w} h={h} scene={{ towerH, towerX: w - 26, seaTop }}>
      <FlexWidget style={{ width: w, height: h, padding: 14, flexDirection: 'column', justifyContent: 'space-between' }}>
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text="you’re not alone." style={{ fontSize: 13, fontFamily: SANS, color: MUTED }} />
          <TextWidget text={tele.display || tele.number} style={{ fontSize: 32, fontFamily: DISPLAY, color: MOON, marginTop: 2 }} />
          <TextWidget text="Tele-MANAS · free, 24/7" style={{ fontSize: 11, fontFamily: SANS, color: MUTED }} />
        </FlexWidget>
        <CallButton number={tele.number} label={`call ${tele.number}`} wide />
      </FlexWidget>
    </Frame>
  );
}

// Medium, about 4 x 2 and any taller size: both numbers, and a way into grounding.
export function LighthouseMedium({ width = 320, height = 160 }) {
  const w = Math.round(width);
  const h = Math.round(height);
  const tall = h >= 200;
  const seaTop = tall ? Math.min(h - 70, h * 0.66) : h - 34; // tall: the buttons sit in the water
  const towerH = tall ? Math.min(seaTop * 0.78, 260) : Math.min(h * 0.74, 130);
  const towerW = (towerH * 150) / 330;
  const towerX = w - 22 - towerW / 2;
  const col = w - (towerW + 44); // words stay clear of the lighthouse
  return (
    <Frame w={w} h={h} scene={{ towerH, towerX, seaTop }}>
      <FlexWidget style={{ width: w, height: h, paddingHorizontal: 18, paddingTop: tall ? 22 : 16, paddingBottom: 14, flexDirection: 'column', justifyContent: 'space-between' }}>
        <FlexWidget style={{ flexDirection: 'column', width: col }}>
          <TextWidget text="you’re not alone." style={{ fontSize: tall ? 26 : 19, fontFamily: LIGHT, color: MOON }} />
          <TextWidget text="the lighthouse is on." style={{ fontSize: tall ? 26 : 19, fontFamily: DISPLAY, color: MOON }} />
          {tall ? (
            <TextWidget text="Real people, free, any time of day or night." style={{ fontSize: 13, fontFamily: SANS, color: MUTED, marginTop: 8 }} maxLines={2} />
          ) : null}
        </FlexWidget>
        <FlexWidget style={{ flexDirection: 'column', flexGap: tall ? 12 : 7 }}>
          <FlexWidget style={{ flexDirection: 'row', flexGap: 8 }}>
            <CallButton number={tele.number} label={tall ? `Tele-MANAS ${tele.number}` : tele.number} big={tall} />
            <CallButton number={emergency.number} big={tall} />
          </FlexWidget>
          <TextWidget {...open('grounding')} text="5-4-3-2-1 grounding  ›" style={{ fontSize: 12, fontFamily: SANS, color: MOON }} />
        </FlexWidget>
      </FlexWidget>
    </Frame>
  );
}

export const WIDGETS = { LighthouseSmall, LighthouseMedium };
