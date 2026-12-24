"use client";

/** Kök yerleşim de çökerse gösterilen, stil dosyasına bağımlı olmayan son sayfa. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="tr">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0a0714", color: "#f4f1ff", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
        <main>
          <h1>Bir şeyler ters gitti</h1>
          <p>Lütfen biraz sonra tekrar deneyin.</p>
          <button onClick={reset} style={{ padding: "10px 18px", background: "#c4f542", border: 0, cursor: "pointer" }}>Tekrar dene</button>
        </main>
      </body>
    </html>
  );
}
