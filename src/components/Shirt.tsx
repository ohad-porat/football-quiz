import Svg, { Path } from 'react-native-svg';

const SHIRT_PATH =
  'M8.5 2.8 Q12 6 15.5 2.8 L19.8 4.4 Q21.4 5.1 22 6.8 L23.2 10 L18.4 11.8 L18 10.6 ' +
  'L18 20 Q18 21.8 16.2 21.8 L7.8 21.8 Q6 21.8 6 20 L6 10.6 L5.6 11.8 L0.8 10 ' +
  'L2 6.8 Q2.6 5.1 4.2 4.4 Z';

type Props = {
  fill: string;
  border: string;
  size?: number;
  opacity?: number;
};

export function Shirt({ fill, border, size = 24, opacity = 1 }: Props) {
  return (
    <Svg height={size} opacity={opacity} viewBox="0 0 24 24" width={size}>
      <Path
        d={SHIRT_PATH}
        fill={fill}
        stroke={border}
        strokeLinejoin="round"
        strokeWidth={1.2}
      />
    </Svg>
  );
}
