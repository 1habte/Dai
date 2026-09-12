import { FONT } from "./theme";
import { useLanguage } from "../context/language";

// Plus Jakarta Sans (the brand font) has no Ethiopic glyphs at all — text
// rendered in it would show as tofu boxes rather than falling back
// gracefully. Screens with translated Amharic text should apply this
// instead of reading FONT.* directly, since StyleSheet.create objects are
// built once at module load and can't react to a language change on their
// own the way an inline style can.
const AMHARIC_FONT: Record<keyof typeof FONT, string> = {
  regular: "NotoSansEthiopic_500Medium",
  semibold: "NotoSansEthiopic_600SemiBold",
  bold: "NotoSansEthiopic_700Bold",
  extrabold: "NotoSansEthiopic_800ExtraBold",
};

export function useAppFont() {
  const { language } = useLanguage();
  return function font(weight: keyof typeof FONT): string {
    return language === "am" ? AMHARIC_FONT[weight] : FONT[weight];
  };
}
