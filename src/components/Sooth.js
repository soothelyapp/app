import { memo } from 'react';
import Svg, { G, Path } from 'react-native-svg';
import { SOOTH_H, SOOTH_P, SOOTH_W } from './soothPaths';
import { COLORS } from '../theme';

// Sooth, the v1.1 flat vector mark (sooth() in brand/kit-v1.1). Full colour = apricot shell
// plates, moonlight face, night outline. Under 40 px the small version drops the blush lines.
// Never recolour parts.
const GAP = 44;
const PAD = GAP / 2 + 2;
const VB = `${-PAD} ${-PAD} ${(SOOTH_W + 2 * PAD).toFixed(1)} ${(SOOTH_H + 2 * PAD).toFixed(1)}`;
export const SOOTH_RATIO = (SOOTH_H + 2 * PAD) / (SOOTH_W + 2 * PAD);

const OUTLINE = [...SOOTH_P.plates, ...SOOTH_P.cream].map((x) => x.o);
const PLATES_FULL = [...SOOTH_P.plates, ...SOOTH_P.blush].map((x) => x.o + x.h);
const PLATES_SMALL = SOOTH_P.plates.map((x) => x.o + x.h);
const CREAM = SOOTH_P.cream.map((x) => x.o + x.h);

function Sooth({ size = 120, mono, label = 'Sooth, the Soothely turtle' }) {
  const small = size < 40;
  const ink = COLORS.night;
  return (
    <Svg width={size} height={size * SOOTH_RATIO} viewBox={VB} accessibilityRole="image" accessibilityLabel={label}>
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
    </Svg>
  );
}

export default memo(Sooth);
