import Svg, { Circle, Path } from "react-native-svg";

// One continuous teardrop shape (classic map-marker silhouette) instead of a
// separately-drawn circle sitting on top of a triangle — those always read
// as two parts with a visible seam where they meet.
export function MapPinIcon({ size = 36, color, holeColor }: { size?: number; color: string; holeColor: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill={color} />
      <Circle cx="12" cy="9" r="2.6" fill={holeColor} />
    </Svg>
  );
}
