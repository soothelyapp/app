import { memo, useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { SOOTH_H, SOOTH_P, SOOTH_W } from './soothPaths';
import { useReducedMotion } from './motion';
import { COLORS } from '../theme';

// Sooth, the v1.1 flat vector mark (sooth() in brand/kit-v1.1). Full colour = apricot shell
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
  Swimming Sooth: the same artwork split into layers that move on their own.
  cream[0] is the head, cream[1] the front flipper under the head, cream[2] the middle
  flipper, cream[3] the back flipper. Flippers sit under the shell; the head sits on top.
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

function Swimming({ size, label }) {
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
      {/* back flippers, under the shell */}
      <Part size={size} parts={[F_BACK]} fill={COLORS.moon} style={{ transformOrigin: origin(PIVOT.back), transform: [{ rotate: rot(10, -14) }] }} />
      <Part size={size} parts={[F_MID]} fill={COLORS.moon} style={{ transformOrigin: origin(PIVOT.mid), transform: [{ rotate: rot(-6, 16) }] }} />
      <Part size={size} parts={[F_FRONT]} fill={COLORS.moon} style={{ transformOrigin: origin(PIVOT.front), transform: [{ rotate: rot(-8, 18) }] }} />
      {/* shell, with a tiny rise on each stroke */}
      <Part
        size={size}
        parts={SOOTH_P.plates}
        fill={COLORS.apricot}
        style={{ transform: [{ translateY: stroke.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.012] }) }] }}
      />
      {/* head: reaches forward on the glide, tucks a little on the pull */}
      <Part
        size={size}
        parts={[HEAD]}
        fill={COLORS.moon}
        style={{
          transformOrigin: origin(PIVOT.head),
          transform: [
            { translateX: stroke.interpolate({ inputRange: [0, 1], outputRange: [size * 0.012, -size * 0.006] }) },
            { rotate: rot(-2, 3) },
          ],
        }}
      />
    </View>
  );
}

// `swim` animates the flippers and head (off for reduced motion and tiny sizes).
function Sooth({ size = 120, mono, swim, label = 'Sooth, the Soothely turtle' }) {
  const still = useReducedMotion();
  const small = size < 40;
  if (swim && !still && !small && !mono) return <Swimming size={size} label={label} />;
  return (
    <Svg width={size} height={size * SOOTH_RATIO} viewBox={VB} accessibilityRole="image" accessibilityLabel={label}>
      <Still size={size} mono={mono} small={small} />
    </Svg>
  );
}

export default memo(Sooth);
