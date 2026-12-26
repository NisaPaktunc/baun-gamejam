import Link from "next/link";

export default function NotFound() {
  return (
    <main className="relative z-10 mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="font-pixel text-6xl text-lime">404</p>
      <h1 className="font-display text-3xl font-bold">Sayfa bulunamadı</h1>
      <p className="text-muted">Adres yanlış olabilir ya da bu sayfaya erişimin yok.</p>
      <Link href="/" className="btn-primary">Ana sayfaya dön</Link>
    </main>
  );
}
