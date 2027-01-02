"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12">
      <div className="w-full max-w-md rounded-card border border-line bg-surface p-6 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          Something went wrong
        </p>
        <h1 className="mt-2 font-heading text-2xl font-normal text-ink">
          We couldn&apos;t load this page.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          The page hit an unexpected error. Your data is safe — try again, or
          return to the dashboard.
        </p>
        {error.digest ? (
          <p className="mt-3 text-xs text-muted">
            Error reference: {error.digest}
          </p>
        ) : null}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button variant="primary" onClick={reset}>
            Try again
          </Button>
          <Button variant="secondary" onClick={() => router.push("/")}>
            Go home
          </Button>
        </div>
      </div>
    </div>
  );
}
