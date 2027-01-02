"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import {
  extendGuestStay,
  fetchGuestExtensionOptions,
} from "@/controllers/guest-controller";
import type {
  ExtensionOption,
  PaymentMethod,
  Reservation,
} from "@/controllers/domain-types";
import { userFacingError } from "@/lib/api-error";
import { formatDateTime } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock3, Plus } from "lucide-react";
import { useState } from "react";

const OPTIONS_KEY = "guest-extension-options";

export function ExtendStayCard({
  token,
  reservation,
}: {
  token: string;
  reservation: Reservation;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedHours, setSelectedHours] = useState<number | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("GCash");
  const [extending, setExtending] = useState(false);
  const [justExtendedTo, setJustExtendedTo] = useState<string | null>(null);

  const canExtend = reservation.operationalStatus === "checked_in";

  const optionsQuery = useQuery({
    queryKey: [OPTIONS_KEY, token],
    queryFn: () => fetchGuestExtensionOptions(token),
    enabled: canExtend,
    retry: false,
    staleTime: 30_000,
  });

  const options = optionsQuery.data?.options ?? [];
  const selectable = options.filter((option) => option.available);
  // Default to the first available duration without an effect: an explicit
  // choice wins, otherwise the first selectable option is used.
  const effectiveSelectedHours = selectedHours ?? selectable[0]?.hours ?? null;

  if (!canExtend) {
    return null;
  }

  const selected: ExtensionOption | undefined = options.find(
    (option) => option.hours === effectiveSelectedHours,
  );

  const handleConfirm = async () => {
    if (effectiveSelectedHours === null || extending) {
      return;
    }
    setExtending(true);
    try {
      const result = await extendGuestStay(
        token,
        effectiveSelectedHours,
        method,
      );
      setJustExtendedTo(result.reservation.checkOut);
      setSelectedHours(null);
      toast.success("Stay extended", {
        description: `Paid ${formatCurrency(result.chargedAmount)} in full upfront. Your new check-out is ${formatDateTime(result.reservation.checkOut)}.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["check-in-context", token],
        }),
        queryClient.invalidateQueries({ queryKey: [OPTIONS_KEY, token] }),
      ]);
    } catch (error) {
      toast.error("Could not extend your stay", {
        description: userFacingError(error, "Try again shortly."),
      });
    } finally {
      setExtending(false);
    }
  };

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-primary/10 text-primary">
          <Clock3 className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">Need more time?</h2>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            Extend your current stay without a new booking. Availability and the
            extra charge are checked before confirmation.
          </p>
        </div>
      </div>

      {justExtendedTo ? (
        <div className="mt-4 flex items-start gap-2 rounded-control border border-success/30 bg-success/8 px-3 py-2.5 text-xs leading-5 text-success">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Extended — your new check-out is{" "}
            <strong className="font-semibold">
              {formatDateTime(justExtendedTo)}
            </strong>
            . You can extend again below if the room stays available.
          </span>
        </div>
      ) : null}

      {optionsQuery.isPending ? (
        <div className="mt-4 space-y-2">
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-12 w-full rounded-control" />
          ))}
        </div>
      ) : optionsQuery.isError ? (
        <div className="mt-4 rounded-control border border-line bg-canvas/50 px-3 py-3 text-xs text-muted">
          Extension options are unavailable right now. Refresh the page or ask
          the front desk to extend your stay.
        </div>
      ) : options.length === 0 || selectable.length === 0 ? (
        <div className="mt-4 rounded-control border border-warning/25 bg-warning/8 px-3 py-3 text-xs leading-5 text-warning">
          No extension durations are available because another booking, hold, or
          room block follows this stay. Contact the front desk for options.
        </div>
      ) : (
        <>
          <div className="mt-4 space-y-2" aria-label="Extension duration">
            {options.map((option) => {
              const active = option.hours === effectiveSelectedHours;
              return (
                <button
                  key={option.hours}
                  type="button"
                  aria-pressed={active}
                  disabled={!option.available || extending}
                  onClick={() => {
                    setSelectedHours(option.hours);
                    setJustExtendedTo(null);
                  }}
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
                    <span className="block truncate text-[13px] font-medium text-ink">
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

          <Field
            label="Payment method"
            htmlFor="extend-payment-method"
            className="mt-4"
            hint="Simulated payment only. The extension charge is paid in full upfront — no balance remains."
          >
            <Select
              id="extend-payment-method"
              value={method}
              disabled={extending}
              onChange={(event) =>
                setMethod(event.target.value as PaymentMethod)
              }
            >
              <option value="GCash">GCash</option>
              <option value="QR Ph">QR Ph</option>
            </Select>
          </Field>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-[11px] leading-5 text-muted">
              {selected ? (
                <>
                  New check-out{" "}
                  <span className="font-medium text-ink">
                    {formatDateTime(selected.newCheckOut)}
                  </span>
                  <br />
                  Additional{" "}
                  <span className="font-medium text-ink">
                    {formatCurrency(selected.additionalCost)}
                  </span>{" "}
                  · new total{" "}
                  <span className="font-medium text-ink">
                    {formatCurrency(selected.newTotal)}
                  </span>
                </>
              ) : (
                "Select a duration to see the updated total."
              )}
            </p>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="h-8 text-xs"
              disabled={!selected || !selected.available || extending}
              loading={extending}
              onClick={() => void handleConfirm()}
            >
              {!extending ? <Plus className="size-3.5" aria-hidden /> : null}
              {extending
                ? "Processing payment…"
                : selected
                  ? `Pay ${formatCurrency(selected.additionalCost)} & extend`
                  : "Confirm extension"}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
