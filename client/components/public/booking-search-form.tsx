"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Search, Zap } from "lucide-react";
import { useAppData } from "@/components/providers/app-data-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { useToday } from "@/hooks/use-today";
import { addDays, calendarCells, formatDate, monthLabel } from "@/lib/dates";
import { cn } from "@/lib/cn";

export interface BookingSearchValues {
  property: string;
  checkIn: string;
  checkOut: string;
}

function searchHref(values: BookingSearchValues): string {
  const params = new URLSearchParams();
  if (values.property) params.set("property", values.property);
  params.set("checkIn", values.checkIn);
  params.set("checkOut", values.checkOut);
  return `/search?${params.toString()}`;
}

function parseISODate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
}

function DateField({
  id,
  label,
  hint,
  value,
  min,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  min?: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const fallback = parseISODate(value) ?? parseISODate(min ?? "") ?? parseISODate("2026-01-01");
  const [view, setView] = useState<{ year: number; month: number }>(
    fallback ?? { year: 2026, month: 0 },
  );

  const syncView = () => {
    const base = parseISODate(value) ?? parseISODate(min ?? "");
    if (base) setView(base);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const cells = calendarCells(view.year, view.month);
  const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const moveMonth = (delta: number) => {
    const next = new Date(Date.UTC(view.year, view.month + delta, 1));
    setView({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  };

  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <div
        ref={ref}
        className="relative"
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          syncView();
          setOpen(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "mouse") return;
          setOpen(false);
        }}
      >
        <button
          id={id}
          type="button"
          onClick={() => {
            syncView();
            setOpen(true);
          }}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={cn(
            "flex h-8 w-full items-center gap-2 rounded-control border border-line bg-transparent px-2.5 text-left text-xs transition-colors sm:text-sm",
            "focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20",
            open && "border-secondary ring-2 ring-secondary/20",
          )}
        >
          <CalendarDays className="size-3.5 shrink-0 text-primary/80" aria-hidden />
          <span className={cn("truncate", value ? "text-ink" : "text-muted/70")}>
            {value ? formatDate(value) : "Select date"}
          </span>
        </button>

        {open ? (
          <div className="absolute left-0 top-[calc(100%+8px)] z-40 w-[min(18rem,calc(100vw-3rem))] rounded-card border border-line bg-surface/95 p-2.5 shadow-raised backdrop-blur-md">
            <div aria-label={`${label} calendar`}>
              <div className="flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => moveMonth(-1)}
                  aria-label="Previous month"
                  className="inline-flex size-7 items-center justify-center rounded-control text-muted transition-colors hover:bg-primary/[0.06] hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/35"
                >
                  <ChevronLeft className="size-3.5" aria-hidden />
                </button>
                <p className="font-brand text-[10px] font-semibold tracking-[0.14em] text-ink uppercase">
                  {monthLabel(view.year, view.month)}
                </p>
                <button
                  type="button"
                  onClick={() => moveMonth(1)}
                  aria-label="Next month"
                  className="inline-flex size-7 items-center justify-center rounded-control text-muted transition-colors hover:bg-primary/[0.06] hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/35"
                >
                  <ChevronRight className="size-3.5" aria-hidden />
                </button>
              </div>

              <div className="mt-2 grid grid-cols-7 gap-0.5">
                {weekDays.map((day) => (
                  <div
                    key={day}
                    className="py-0.5 text-center text-[9px] font-medium tracking-[0.06em] text-muted uppercase"
                  >
                    {day}
                  </div>
                ))}
                {cells.map((cell) => {
                  const disabled = Boolean(min && cell.date < min);
                  const selectedDay = cell.date === value;
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        onChange(cell.date);
                        setOpen(false);
                      }}
                      aria-pressed={selectedDay}
                      aria-label={formatDate(cell.date)}
                      className={cn(
                        "inline-flex h-8 items-center justify-center rounded-control text-xs transition-[background-color,color,transform] duration-150",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/35",
                        !cell.inMonth && "text-muted/45",
                        cell.inMonth && !selectedDay && !disabled && "text-ink hover:bg-primary/[0.07] hover:text-primary",
                        selectedDay && "bg-primary text-white shadow-subtle",
                        cell.isToday && !selectedDay && "ring-1 ring-inset ring-primary/25",
                        disabled && "cursor-not-allowed text-muted/30 hover:bg-transparent hover:text-muted/30",
                      )}
                    >
                      {Number(cell.date.slice(8, 10))}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </Field>
  );
}

export function BookingSearchForm({
  initial,
  variant = "card",
  submitLabel = "Check availability",
  className,
}: {
  initial?: Partial<BookingSearchValues>;
  variant?: "hero" | "card" | "inline";
  submitLabel?: string;
  className?: string;
}) {
  const router = useRouter();
  const today = useToday();
  const { data } = useAppData();
  const [values, setValues] = useState<BookingSearchValues>({
    property: initial?.property ?? "",
    checkIn: initial?.checkIn ?? "",
    checkOut: initial?.checkOut ?? "",
  });
  const [error, setError] = useState("");
  // Dates are derived until the guest edits them. This keeps the form stable
  // during prerender, when the current day is not yet available.
  const effectiveValues: BookingSearchValues = {
    ...values,
    checkIn: values.checkIn || (today ? addDays(today, 1) : ""),
    checkOut: values.checkOut || (today ? addDays(today, 3) : ""),
  };

  const update = <K extends keyof BookingSearchValues>(
    key: K,
    value: BookingSearchValues[K],
  ) => {
    setValues((current) => ({ ...current, [key]: value }));
    setError("");
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!effectiveValues.checkIn || !effectiveValues.checkOut) {
      setError("Choose your check-in and check-out dates.");
      return;
    }
    if (effectiveValues.checkOut <= effectiveValues.checkIn) {
      setError("Check-out must be after check-in.");
      return;
    }
    if (today && effectiveValues.checkIn < today) {
      setError("Check-in cannot be in the past.");
      return;
    }
    router.push(searchHref(effectiveValues));
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label="Search room availability"
      className={cn(
        "grid gap-4",
        variant === "hero" &&
          "rounded-card border border-line bg-surface p-5 shadow-raised sm:p-6",
        variant === "card" &&
          "rounded-card border border-line bg-surface p-5 shadow-subtle",
        className,
      )}
    >
      <div
        className={cn(
          "grid gap-4",
          variant === "inline"
            ? "sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto] lg:items-end"
            : "sm:grid-cols-2",
        )}
      >
        <Field
          label="Where"
          htmlFor="search-property"
          className={variant === "inline" ? undefined : "sm:col-span-2"}
        >
          <Select
            id="search-property"
            value={values.property}
            onChange={(event) => update("property", event.target.value)}
            className="bg-transparent"
          >
            <option value="">Any property</option>
            {data.properties.map((property) => (
              <option key={property.id} value={property.slug}>
                {property.name} · {property.city}
              </option>
            ))}
          </Select>
        </Field>
        <DateField
          id="search-check-in"
          label="Check-in"
          hint={variant === "hero" ? "From 3:00 PM" : undefined}
          min={today || undefined}
          value={effectiveValues.checkIn}
          onChange={(value) => update("checkIn", value)}
        />
        <DateField
          id="search-check-out"
          label="Check-out"
          hint={variant === "hero" ? "By 11:00 AM" : undefined}
          min={effectiveValues.checkIn || today || undefined}
          value={effectiveValues.checkOut}
          onChange={(value) => update("checkOut", value)}
        />
        {variant === "inline" ? (
          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full sm:col-span-2 lg:col-span-1 lg:w-auto"
          >
            <Search className="size-4" aria-hidden />
            {submitLabel}
          </Button>
        ) : null}
      </div>
      {variant === "inline" ? null : (
        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-3.5" aria-hidden />
              Flexible dates
            </span>
            <span className="flex items-center gap-1.5">
              <Zap className="size-3.5" aria-hidden />
              Instant confirmation
            </span>
          </p>
          <Button type="submit" variant="primary" size="lg">
            <Search className="size-4" aria-hidden />
            {submitLabel}
          </Button>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-xs leading-5 text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}
