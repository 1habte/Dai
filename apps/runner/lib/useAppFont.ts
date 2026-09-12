import { FONT } from "./theme";
import { useLanguage } from "../context/language";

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
