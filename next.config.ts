import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Transkript (10 MB) ve oyun paketi (100 MB) server action ile yüklenir. Vercel tek istekte ~4.5 MB ile sınırlar (docs/limitations.md).
  experimental: { serverActions: { bodySizeLimit: "100mb" } },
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
    ];
  },
};

export default nextConfig;
