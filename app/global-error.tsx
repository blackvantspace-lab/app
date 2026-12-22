"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", background: "#030405", color: "#e6edf3", fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", padding: "24px" }}>
        <main style={{ maxWidth: "480px", textAlign: "center" }}>
          <p style={{ margin: 0, color: "#00e5cc", fontSize: "12px", letterSpacing: "0.16em", textTransform: "uppercase" }}>BlackVant</p>
          <h1 style={{ margin: "16px 0 0", fontSize: "30px", lineHeight: 1.15 }}>This view could not load.</h1>
          <p style={{ margin: "14px 0 0", color: "#8b949e", fontSize: "14px", lineHeight: 1.6 }}>
            A temporary issue interrupted the page. Try again, or return to the home page.
          </p>
          <div style={{ marginTop: "24px", display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
            <button type="button" onClick={reset} style={{ border: 0, borderRadius: "999px", padding: "12px 20px", background: "#00e5cc", color: "#030405", fontWeight: 700, cursor: "pointer" }}>
              Try again
            </button>
            <a href="/" style={{ borderRadius: "999px", padding: "12px 20px", border: "1px solid rgba(255,255,255,0.16)", color: "#e6edf3", textDecoration: "none", fontWeight: 600 }}>
              Back to home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
