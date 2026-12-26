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
  // 4 MB üstündeki dosyalar parçalar hâlinde /api/uploads'a gider; formun kendisi hep küçük kalır (docs/limitations.md).
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  // Tek dosya sınırı; form göndermeden önce kullanıcıya söylenir. Vercel'de dosyalar veritabanında durduğu için düşüktür.
  env: { NEXT_PUBLIC_MAX_UPLOAD_MB: process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? (process.env.VERCEL ? "25" : "100") },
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
