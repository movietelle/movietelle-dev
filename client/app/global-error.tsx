"use client";

export default function GlobalError({
  error,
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
          background: "#f8fafc",
          color: "#0f172a",
          fontFamily:
            "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: 448,
            border: "1px solid #e2e8f0",
            borderRadius: 16,
            background: "#ffffff",
            padding: 24,
            textAlign: "center",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#64748b",
            }}
          >
            Something went wrong
          </p>
          <h1
            style={{
              margin: "8px 0 0",
              fontSize: 24,
              fontWeight: 400,
            }}
          >
            We couldn&apos;t load the app.
          </h1>
          <p
            style={{
              margin: "8px 0 0",
              fontSize: 14,
              lineHeight: 1.6,
              color: "#475569",
            }}
          >
            The application hit an unexpected error. Your data is safe — try
            again, or reload the page.
          </p>
          {error.digest ? (
            <p
              style={{
                margin: "12px 0 0",
                fontSize: 12,
                color: "#64748b",
              }}
            >
              Error reference: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 20,
              border: 0,
              borderRadius: 8,
              background: "#0f766e",
              color: "#ffffff",
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 500,
              padding: "10px 16px",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
