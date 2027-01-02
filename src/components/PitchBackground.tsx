import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { design } from '@/theme/design';

type Props = { width: number; height: number };

export function PitchBackground({ width: w, height: h }: Props) {
  const line = { fill: 'none', stroke: design.pitchLine, strokeWidth: 1.5 };
  const mid = w / 2;
  const box = w * 0.256;
  const goal = w * 0.128;

  return (
    <Svg height={h} style={{ position: 'absolute' }} width={w}>
      <Rect fill={design.pitch} height={h} width={w} />
      {[1, 3, 5, 7, 9].map((stripe) => (
        <Rect
          key={stripe}
          fill={design.pitchStripe}
          height={h / 10}
          width={w}
          y={(stripe * h) / 10}
        />
      ))}
      <Path
        d={
          `M10 5H${w - 10}V${h - 5}H10ZM10 ${h / 2}H${w - 10}` +
          `M${mid - box} 5V56H${mid + box}V5M${mid - goal} 5V24H${mid + goal}V5` +
          `M${mid - box} ${h - 5}V${h - 56}H${mid + box}V${h - 5}` +
          `M${mid - goal} ${h - 5}V${h - 24}H${mid + goal}V${h - 5}`
        }
        {...line}
      />
      <Circle cx={mid} cy={h / 2} r={38} {...line} />
    </Svg>
  );
}
