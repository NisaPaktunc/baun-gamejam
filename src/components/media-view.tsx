/** Galeri içeriği: görsel ya da video. Dosya, yetki kontrollü /api/files üzerinden gelir. */
export function MediaView({ fileId, isVideo, alt, className = "", autoPlay }: { fileId: string; isVideo?: boolean; alt: string; className?: string; autoPlay?: boolean }) {
  const src = `/api/files/${fileId}`;
  if (isVideo) return <video src={src} aria-label={alt} className={className} playsInline preload="metadata" {...(autoPlay ? { autoPlay: true, muted: true, loop: true } : { controls: true })} />;
  // eslint-disable-next-line @next/next/no-img-element -- görsel optimizasyonu oturum çerezini taşımaz
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={className} />;
}
