import { memo, useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { SOOTH_H, SOOTH_P, SOOTH_W } from './soothPaths';
import { useReducedMotion } from './motion';
import { COLORS } from '../theme';

// Soothe, the v1.1 flat vector mark (sooth() in brand/kit-v1.1). Full colour = apricot shell
// plates, moonlight face, night outline. Under 40 px the small version drops the blush lines.
// Never recolour parts.
const GAP = 44;
const PAD = GAP / 2 + 2;
const VW = SOOTH_W + 2 * PAD;
const VH = SOOTH_H + 2 * PAD;
const VB = `${-PAD} ${-PAD} ${VW.toFixed(1)} ${VH.toFixed(1)}`;
export const SOOTH_RATIO = VH / VW;

const OUTLINE = [...SOOTH_P.plates, ...SOOTH_P.cream].map((x) => x.o);
const PLATES_FULL = [...SOOTH_P.plates, ...SOOTH_P.blush].map((x) => x.o + x.h);
const PLATES_SMALL = SOOTH_P.plates.map((x) => x.o + x.h);
const CREAM = SOOTH_P.cream.map((x) => x.o + x.h);

function Still({ size, mono, small }) {
  const ink = COLORS.night;
  return (
    <>
      {mono ? null : (
        <G fill={ink} stroke={ink} strokeWidth={GAP} strokeLinejoin="round">
          {OUTLINE.map((d, i) => <Path key={i} d={d} />)}
        </G>
      )}
      <G fill={mono ? ink : COLORS.apricot} fillRule="evenodd">
        {(small ? PLATES_SMALL : PLATES_FULL).map((d, i) => <Path key={i} d={d} />)}
      </G>
      <G fill={mono ? ink : COLORS.moon} fillRule="evenodd">
        {CREAM.map((d, i) => <Path key={i} d={d} />)}
      </G>
    </>
  );
}

/*
  Swimming Soothe: the same artwork split into layers that move on their own.
  cream[0] is the head, cream[1] the front flipper under the head, cream[2] the middle
  flipper, cream[3] the back flipper. Shell first, then flippers and head on top, as in the artwork.
  The blush lines are left out while swimming.
*/
const [HEAD, F_FRONT, F_MID, F_BACK] = SOOTH_P.cream;
// Where each part joins the body, in artwork units, used as its pivot.
const PIVOT = {
  front: [1080, 585],
  mid: [600, 560],
  back: [250, 575],
  head: [720, 470],
};
const origin = ([x, y]) => `${(((x + PAD) / VW) * 100).toFixed(1)}% ${(((y + PAD) / VH) * 100).toFixed(1)}%`;

function Part({ size, parts, fill, outline = true, style }) {
  const ink = COLORS.night;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size * SOOTH_RATIO }, style]}>
      <Svg width={size} height={size * SOOTH_RATIO} viewBox={VB}>
        {outline ? (
          <G fill={ink} stroke={ink} strokeWidth={GAP} strokeLinejoin="round">
            {parts.map((x, i) => <Path key={i} d={x.o} />)}
          </G>
        ) : null}
        <G fill={fill} fillRule="evenodd">
          {parts.map((x, i) => <Path key={i} d={x.o + x.h} />)}
        </G>
      </Svg>
    </Animated.View>
  );
}

// Faces. The artwork's own face (closed, smiling eyes) is "calm"; the others are drawn on
// the same head. Eye centres and mouth are in artwork units.
const [EYE_L, MOUTH, EYE_R] = HEAD.h.split('Z').filter((x) => x.trim()).map((x) => `${x}Z`);
const EYES_OPEN = [[780, 452], [1032, 452]];
const FACE_ORIGIN = origin([906, 452]);

function Eyes({ ink, r = 1 }) {
  return EYES_OPEN.map(([x, y]) => (
    <G key={x}>
      <Ellipse cx={x} cy={y} rx={25 * r} ry={31 * r} fill={ink} />
      <Ellipse cx={x + 8} cy={y - 11} rx={7 * r} ry={8 * r} fill={COLORS.moon} />
    </G>
  ));
}

function FaceLayer({ size, opacity, children, style }) {
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size * SOOTH_RATIO, opacity }, style]}>
      <Svg width={size} height={size * SOOTH_RATIO} viewBox={VB}>{children}</Svg>
    </Animated.View>
  );
}

// calm: eyes closed and smiling (the brand face). open: awake and blinking.
// worried: wide eyes, lifted brows, a wobbly mouth. happy: closed eyes, a bigger smile.
const FACES = ['calm', 'open', 'worried', 'happy'];

function Face({ size, face }) {
  const ink = COLORS.night;
  const show = useState(() => Object.fromEntries(FACES.map((f) => [f, new Animated.Value(f === face ? 1 : 0)])))[0];
  const blink = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    FACES.forEach((f) => Animated.timing(show[f], { toValue: f === face ? 1 : 0, duration: 380, useNativeDriver: true }).start());
  }, [face, show]);
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(3400),
        Animated.timing(blink, { toValue: 0.08, duration: 90, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 130, useNativeDriver: true }),
        Animated.delay(1700),
        Animated.timing(blink, { toValue: 0.08, duration: 90, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 130, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [blink]);
  const blinkStyle = { transformOrigin: FACE_ORIGIN, transform: [{ scaleY: blink }] };
  return (
    <>
      <FaceLayer size={size} opacity={show.calm}>
        <G fill={ink}><Path d={EYE_L} /><Path d={EYE_R} /><Path d={MOUTH} /></G>
      </FaceLayer>
      <FaceLayer size={size} opacity={show.happy}>
        <G fill={ink}><Path d={EYE_L} /><Path d={EYE_R} /></G>
        <Path d="M858 512 Q915 585 972 512 Q915 548 858 512Z" fill={ink} stroke={ink} strokeWidth={10} strokeLinejoin="round" />
      </FaceLayer>
      <FaceLayer size={size} opacity={show.open}>
        <G fill={ink}><Path d={MOUTH} /></G>
      </FaceLayer>
      <FaceLayer size={size} opacity={show.open} style={blinkStyle}>
        <Eyes ink={ink} />
      </FaceLayer>
      <FaceLayer size={size} opacity={show.worried}>
        <Path d="M742 392 L818 372 M1070 392 L994 372" stroke={ink} strokeWidth={13} strokeLinecap="round" fill="none" />
        <Path d="M866 536 Q889 516 911 534 T956 532" stroke={ink} strokeWidth={13} strokeLinecap="round" fill="none" />
      </FaceLayer>
      <FaceLayer size={size} opacity={show.worried} style={blinkStyle}>
        <Eyes ink={ink} r={1.12} />
      </FaceLayer>
    </>
  );
}

function Swimming({ size, label, face = 'open' }) {
  const stroke = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const ease = Easing.inOut(Easing.sin);
    // A slow stroke: pull back (0 -> 1), glide forward (1 -> 0).
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(stroke, { toValue: 1, duration: 900, easing: ease, useNativeDriver: true }),
        Animated.timing(stroke, { toValue: 0, duration: 1300, easing: ease, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [stroke]);
  const rot = (a, b) => stroke.interpolate({ inputRange: [0, 1], outputRange: [`${a}deg`, `${b}deg`] });
  return (
    <View accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size * SOOTH_RATIO }}>
      {/* shell, with a tiny rise on each stroke */}
      <Part
        size={size}
        parts={SOOTH_P.plates}
        fill={COLORS.apricot}
        style={{ transform: [{ translateY: stroke.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.012] }) }] }}
      />
      {/* flippers sit on top of the shell, as in the artwork */}
      <Part size={size} parts={[F_BACK]} fill={COLORS.moon} style={{ transformOrigin: origin(PIVOT.back), transform: [{ rotate: rot(10, -14) }] }} />
      <Part size={size} parts={[F_MID]} fill={COLORS.moon} style={{ transformOrigin: origin(PIVOT.mid), transform: [{ rotate: rot(-6, 16) }] }} />
      <Part size={size} parts={[F_FRONT]} fill={COLORS.moon} style={{ transformOrigin: origin(PIVOT.front), transform: [{ rotate: rot(-8, 18) }] }} />
      {/* head: reaches forward on the glide, tucks a little on the pull; the face rides with it */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute', left: 0, top: 0, width: size, height: size * SOOTH_RATIO,
          transformOrigin: origin(PIVOT.head),
          transform: [
            { translateX: stroke.interpolate({ inputRange: [0, 1], outputRange: [size * 0.012, -size * 0.006] }) },
            { rotate: rot(-2, 3) },
          ],
        }}
      >
        <Part size={size} parts={[{ o: HEAD.o, h: '' }]} fill={COLORS.moon} />
        <Face size={size} face={face} />
      </Animated.View>
    </View>
  );
}

// `swim` animates the flippers and head (off for reduced motion and tiny sizes);
// `face` picks Soothe's expression while swimming.
function Sooth({ size = 120, mono, swim, face = 'open', label = 'Soothe, the Soothely turtle' }) {
  const still = useReducedMotion();
  const small = size < 40;
  if (swim && !still && !small && !mono) return <Swimming size={size} label={label} face={face} />;
  return (
    <Svg width={size} height={size * SOOTH_RATIO} viewBox={VB} accessibilityRole="image" accessibilityLabel={label}>
      <Still size={size} mono={mono} small={small} />
    </Svg>
  );
}

export default memo(Sooth);
