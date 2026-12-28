import type { CSSProperties } from "react";
import { Inter, JetBrains_Mono, Merriweather, Nunito, Poppins } from "next/font/google";

// Ön yükleme kapalı: tarayıcı yalnızca etkinliğin seçtiği yazı tipini indirir.
const inter = Inter({ subsets: ["latin", "latin-ext"], preload: false });
const poppins = Poppins({ subsets: ["latin", "latin-ext"], weight: ["400", "600", "700"], preload: false });
const nunito = Nunito({ subsets: ["latin", "latin-ext"], preload: false });
const merriweather = Merriweather({ subsets: ["latin", "latin-ext"], weight: ["400", "700"], preload: false });
const jetbrains = JetBrains_Mono({ subsets: ["latin", "latin-ext"], preload: false });

const FAMILY: Record<string, string> = {
  Inter: inter.style.fontFamily, Poppins: poppins.style.fontFamily, Nunito: nunito.style.fontFamily,
  Merriweather: merriweather.style.fontFamily, "JetBrains Mono": jetbrains.style.fontFamily,
};

/** Etkinlik temasının yazı tipi; başlıklar dahil sayfanın tamamına uygulanır. "Space Grotesk" sitenin kendi yazı tipidir. */
export function eventFontStyle(name: string | undefined): CSSProperties {
  const family = name && FAMILY[name];
  return family ? ({ fontFamily: family, "--font-body": family, "--font-display": family } as CSSProperties) : {};
}
