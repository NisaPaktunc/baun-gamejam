import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const dev = process.env.NODE_ENV !== "production";
/**
 * İçerik güvenliği politikası: betik, bağlantı ve çerçeve yalnızca kendi kaynağımızdan (oyunlar için GAME_ORIGIN).
 * Sayfalar kısmen statik üretildiği için nonce kullanılamıyor; Next.js'in satır içi betikleri için 'unsafe-inline' gerekir.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  `frame-src 'self' ${process.env.GAME_ORIGIN ?? ""}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Transkript (10 MB) ve oyun paketi (100 MB) server action ile yüklenir. Vercel tek istekte ~4.5 MB ile sınırlar (docs/limitations.md).
  experimental: { serverActions: { bodySizeLimit: "100mb" } },
  // Sunucuya tek istekte yüklenebilecek dosya sınırı; form göndermeden önce kullanıcıya söylenir.
  env: { NEXT_PUBLIC_MAX_UPLOAD_MB: process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? (process.env.VERCEL ? "4" : "100") },
  outputFileTracingIncludes: { "/api/**": ["./assets/fonts/*.ttf"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    // Oyun oynatma yolu kendi sandbox başlıklarını verir ve yalnızca bu uygulama içinde çerçevelenebilir.
    return [
      { source: "/((?!api/play/).*)", headers: [...securityHeaders, { key: "X-Frame-Options", value: "DENY" }] },
      { source: "/api/play/:path*", headers: securityHeaders },
      // Dosya ve oyun uçları kendi (daha sıkı) politikalarını verir.
      { source: "/((?!api/).*)", headers: [{ key: "Content-Security-Policy", value: csp }] },
    ];
  },
};

export default nextConfig;
