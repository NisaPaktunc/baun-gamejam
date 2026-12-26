import type { Metadata } from "next";
import { Pixelify_Sans, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { themeBootScript } from "@/components/theme-toggle";

const body = Space_Grotesk({ variable: "--font-body", subsets: ["latin", "latin-ext"] });
// Başlık ve piksel vurgu yazısı; Türkçe karakterler için latin-ext.
const display = Space_Grotesk({ variable: "--font-display", subsets: ["latin", "latin-ext"], weight: ["700"] });
const pixel = Pixelify_Sans({ variable: "--font-pixel", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "BAÜN Game Jam", template: "%s · BAÜN Game Jam" },
  description: "Balıkesir Üniversitesi Oyun Geliştirme Kampı ve Game Jam platformu",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="tr"
      className={`${body.variable} ${display.variable} ${pixel.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="relative min-h-full flex flex-col">
        {/* Elle yazılan <head> React'in hidrasyonunu ara sıra sonsuz döngüye sokup sayfayı donduruyordu; tema betiği bu yüzden gövdenin başında. */}
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        {children}
      </body>
    </html>
  );
}
