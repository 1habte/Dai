import Svg, { Circle, Path } from "react-native-svg";

// Two-tone cart glyph — Ionicons' cart is a single solid path, which can't
// pick out the wheels in a different color the way the brand reference
// (navy body, amber wheels) needs.
export function CartIcon({
  size = 22,
  bodyColor,
  wheelColor,
}: {
  size?: number;
  bodyColor: string;
  wheelColor: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"
        stroke={bodyColor}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="8" cy="21" r="1.6" fill={wheelColor} />
      <Circle cx="19" cy="21" r="1.6" fill={wheelColor} />
    </Svg>
  );
}
