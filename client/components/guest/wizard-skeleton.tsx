"use client";

import { GuestContainer } from "@/components/layout/guest/guest-container";
import { Skeleton } from "@/components/ui/skeleton";

export function WizardSkeleton() {
  return (
    <GuestContainer>
      <div
        className="mx-auto flex max-w-80 items-center justify-center gap-3 rounded-full border border-line bg-surface px-4 py-2 text-xs text-muted"
        aria-busy="true"
        aria-label="Loading check-in registration"
      >
        <span>Step 1</span>
        <span aria-hidden>·</span>
        <span>Step 2</span>
        <span aria-hidden>·</span>
        <span>Step 3</span>
      </div>
      <div className="mt-8 rounded-card border border-line bg-surface px-6 py-5">
        <p className="font-mono text-[11px] tracking-[0.06em] text-muted uppercase">
          Guest pre-arrival check-in
        </p>
        <h1 className="mt-1 font-heading text-2xl font-normal text-ink">
          Complete your registration
        </h1>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4 rounded-card border border-line bg-surface p-6">
          <h2 className="font-heading text-lg font-normal text-ink">
            Guest information
          </h2>
          <div className="space-y-3">
            {[
              "Full name",
              "Email address",
              "Mobile number",
              "Government ID",
            ].map((label) => (
              <div key={label} className="space-y-1.5">
                <p className="text-xs font-medium text-ink">{label}</p>
                <div className="h-10 w-full rounded-control border border-line bg-canvas px-3 py-2 text-sm">
                  <Skeleton>Placeholder value</Skeleton>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-4 rounded-card border border-line bg-surface p-6">
          <h2 className="font-heading text-lg font-normal text-ink">
            Stay summary
          </h2>
          <div className="space-y-2.5 text-sm">
            <Skeleton as="div" className="block">
              Deluxe Suite · 4 hours
            </Skeleton>
            <Skeleton as="div" className="block">
              Check-in Jan 15, 2026 · 14:00
            </Skeleton>
            <Skeleton as="div" className="block">
              Check-out Jan 17, 2026 · 12:00
            </Skeleton>
          </div>
        </div>
      </div>
    </GuestContainer>
  );
}
