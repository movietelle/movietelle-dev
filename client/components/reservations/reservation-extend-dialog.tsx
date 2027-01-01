"use client";

import { useAppData } from "@/components/providers/app-data-provider";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { fetchStaffExtensionOptions } from "@/controllers/reservation-extensions-controller";
import type { ExtensionOption } from "@/controllers/domain-types";
import { userFacingError } from "@/lib/api-error";
import { formatDateTime } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";
import { useQuery } from "@tanstack/react-query";
import { Clock3 } from "lucide-react";
import { useState } from "react";

export function ReservationExtendDialog({
  open,
  reservationId,
  onClose,
}: {
  open: boolean;
  reservationId: string;
  onClose: () => void;
}) {
  const { extendReservation } = useAppData();
  const { toast } = useToast();
  const [selectedHours, setSelectedHours] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const optionsQuery = useQuery({
    queryKey: ["staff-extension-options", reservationId],
    queryFn: () => fetchStaffExtensionOptions(reservationId),
    enabled: open,
    retry: false,
    staleTime: 15_000,
  });

  const options = optionsQuery.data?.options ?? [];
  const selectable = options.filter((option) => option.available);
  // The parent remounts this dialog each time it opens, so local state starts
  // fresh; an explicit choice otherwise falls back to the first option.
  const effectiveSelectedHours = selectedHours ?? selectable[0]?.hours ?? null;

  const selected: ExtensionOption | undefined = options.find(
    (option) => option.hours === effectiveSelectedHours,
  );

  const handleConfirm = async () => {
    if (effectiveSelectedHours === null || saving) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await extendReservation(
        reservationId,
        effectiveSelectedHours,
      );
      toast.success("Stay extended", {
        description: `New check-out ${formatDateTime(result.reservation.checkOut)} · ${formatCurrency(result.additionalCost)} added to balance.`,
      });
      onClose();
    } catch (cause) {
      setError(userFacingError(cause, "Unable to extend this stay."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!saving) {
          onClose();
        }
      }}
      title="Extend stay"
      titleClassName="font-heading text-xl font-normal"
      description="Add time to the current check-out. Availability, pricing, and inventory locks are re-checked on the server."
      footer={
        <>
          <Button
            variant="secondary"
            size="sm"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={saving}
            disabled={saving || !selected?.available}
            onClick={() => void handleConfirm()}
          >
            {saving ? "Extending…" : "Confirm extension"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2 rounded-control border border-line bg-canvas/50 px-3 py-2.5 text-xs text-muted">
          <Clock3 className="size-4 shrink-0 text-primary" aria-hidden />
          {optionsQuery.data ? (
            <span>
              Current check-out{" "}
              <strong className="font-medium text-ink">
                {formatDateTime(optionsQuery.data.currentCheckOut)}
              </strong>
            </span>
          ) : (
            <Skeleton className="h-4 w-48" />
          )}
        </div>

        {optionsQuery.isPending ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-control" />
            ))}
          </div>
        ) : optionsQuery.isError ? (
          <p className="rounded-control border border-danger/25 bg-danger/8 px-3 py-3 text-xs leading-5 text-danger">
            {userFacingError(
              optionsQuery.error,
              "Could not load extension options.",
            )}
          </p>
        ) : options.length === 0 || selectable.length === 0 ? (
          <p className="rounded-control border border-warning/25 bg-warning/8 px-3 py-3 text-xs leading-5 text-warning">
            No extension durations are available because another reservation,
            hold, or room block follows this stay. Resolve the conflict or use
            the full stay editor.
          </p>
        ) : (
          <div className="space-y-2" aria-label="Extension duration">
            {options.map((option) => {
              const active = option.hours === effectiveSelectedHours;
              return (
                <button
                  key={option.hours}
                  type="button"
                  aria-pressed={active}
                  disabled={!option.available || saving}
                  onClick={() => setSelectedHours(option.hours)}
                  className={[
                    "flex w-full items-center justify-between gap-3 rounded-control border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/45",
                    active
                      ? "border-primary/50 bg-primary/5"
                      : "border-line bg-surface hover:bg-mt-bg-alt/60",
                    !option.available
                      ? "cursor-not-allowed opacity-55"
                      : "cursor-pointer",
                  ].join(" ")}
                >
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium text-ink">
                      {option.label}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted">
                      {formatDateTime(option.newCheckOut)}
                      {!option.available && option.reason
                        ? ` · ${option.reason}`
                        : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-[13px] font-semibold tabular-nums text-ink">
                    +{formatCurrency(option.additionalCost)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {selected?.available ? (
          <p className="text-xs leading-5 text-muted">
            New check-out{" "}
            <span className="font-medium text-ink">
              {formatDateTime(selected.newCheckOut)}
            </span>
            . The additional{" "}
            <span className="font-medium text-ink">
              {formatCurrency(selected.additionalCost)}
            </span>{" "}
            is added to the reservation balance; no payment is processed here.
          </p>
        ) : null}

        {error ? (
          <p role="alert" className="text-xs leading-5 text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
