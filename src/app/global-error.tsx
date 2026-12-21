"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          background: "#090b0f",
          color: "#f2f4f8",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: 380,
            padding: "28px 24px",
            borderRadius: 20,
            background: "#101319",
            border: "1px solid #1e242e",
            textAlign: "center",
          }}
        >
          <h2 style={{ fontSize: 18, fontWeight: 600, margin: "0 0 8px" }}>
            Something interrupted loading
          </h2>
          <p style={{ fontSize: 13, color: "#8b95a5", lineHeight: 1.5, margin: "0 0 20px" }}>
            Tap below to reload TapSync smoothly.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              width: "100%",
              height: 44,
              border: 0,
              borderRadius: 12,
              background: "#14b8a6",
              color: "#03211e",
              fontWeight: 600,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            Reload App
          </button>
        </div>
      </body>
    </html>
  );
}
