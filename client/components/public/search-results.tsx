"use client";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CalendarDays, MapPin, Search, SlidersHorizontal } from "lucide-react";
import { BookingSearchForm } from "@/components/public/booking-search-form";
import { RoomTypeCard } from "@/components/public/room-type-card";
import { PublicContainer } from "@/components/layout/public/public-container";
import { useAppData } from "@/components/providers/app-data-provider";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { PageSkeleton } from "@/components/ui/skeleton";
import { useNow } from "@/hooks/use-now";
import { useToday } from "@/hooks/use-today";
import { addDays, nightsBetween } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";
import {
  searchAvailability,
  validateStayDates,
} from "@/services/booking/availability";
import { configuredDepositAmount } from "@/services/booking/pricing";

const sampleStays = [
  {
    name: "Red Doorz",
    location: "Maribago, Lapu-Lapu City",
    image:
      "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=1200&q=75",
    note: "Spacious comfort for city & beach days",
    hourlyRate: 320,
  },
  {
    name: "Seaside Suite",
    location: "Mactan, Cebu",
    image:
      "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=75",
    note: "Light-filled stays near the water",
    hourlyRate: 450,
  },
  {
    name: "Garden Loft",
    location: "Cebu City",
    image:
      "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=75",
    note: "A calm retreat with room to breathe",
    hourlyRate: 280,
  },
];

export function SearchResultsView() {
  const params = useSearchParams();
  const today = useToday();
  const { data, ready } = useAppData();
  const now = useNow();

  const checkIn = params.get("checkIn") || (today ? addDays(today, 1) : "");
  const checkOut = params.get("checkOut") || (today ? addDays(today, 3) : "");
  const propertySlug = params.get("property") ?? "";

  const validation = validateStayDates(checkIn, checkOut, today || undefined);

  const results = useMemo(() => {
    if (!ready || !validation.valid) {
      return [];
    }
    // Guest counts are not part of the customer flow. The availability helper
    // still filters by capacity, so pass the smallest valid party (1 guest).
    return searchAvailability(data, {
      checkIn,
      checkOut,
      adults: 1,
      children: 0,
      propertySlug: propertySlug || undefined,
      now,
    });
  }, [checkIn, checkOut, data, now, propertySlug, ready, validation.valid]);

  if (!ready || !today) {
    return <PageSkeleton contentClassName="h-[620px]" />;
  }

  const depositAmount = (total: number) =>
    configuredDepositAmount(total, data.settings);

  const nightCount = validation.valid ? nightsBetween(checkIn, checkOut) : 0;

  return (
    <div className="relative overflow-hidden bg-[#FBF8F5]">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <Image
          src="https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1920&q=75"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FBF8F5]/80 via-[#FBF8F5]/70 to-[#FBF8F5]" />
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px rgba(92, 58, 58, 0.06) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute top-10 -left-10 h-52 w-52 rounded-full bg-[#D2A09F]/20 blur-3xl" />
        <div className="absolute -right-10 bottom-8 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />
      </div>
      <PublicContainer className="relative">
        <div className="relative border-b border-line pb-6 sm:pb-8">
          <div className="relative max-w-3xl">
            <Image
              src="/svg/movietelle-s-mark-black.svg"
              alt=""
              aria-hidden
              width={324}
              height={706}
              unoptimized
              className="pointer-events-none absolute top-1/2 left-0 h-[220px] w-auto -translate-y-1/2 opacity-[0.14] select-none sm:h-[300px] lg:h-[360px]"
            />
            <p className="relative z-10 font-heading text-3xl font-bold tracking-[-0.03em] text-balance text-ink sm:text-4xl lg:text-5xl">
              Experience comfort{" "}
              <span className="font-medium italic text-primary">
                beyond Expectation
              </span>
            </p>
            <p className="relative z-10 mt-2 max-w-2xl text-sm leading-7 text-muted sm:mt-3 sm:text-base">
              Thoughtfully designed stays, effortless check-in, and the kind of quiet that feels like home.
            </p>
          </div>
          <div className="mx-auto mt-3 w-full max-w-5xl sm:mt-5 lg:mt-6">
            <div className="rounded-card border border-white/30 bg-white/5 p-10 shadow-[0_20px_60px_rgba(28,23,23,0.18)] ring-1 ring-black/5 backdrop-blur-lg sm:p-12 lg:p-14">
              <div className="mb-6 flex items-center gap-3 sm:mb-8">
                <span className="flex size-10 items-center justify-center rounded-full bg-primary/[0.12] text-primary sm:size-11">
                  <Search className="size-5 sm:size-6" aria-hidden />
                </span>
                <p className="font-brand text-sm font-semibold tracking-[0.18em] text-ink uppercase sm:text-base lg:text-lg">
                  Search availability
                </p>
              </div>
              <BookingSearchForm
                variant="inline"
                submitLabel="Update search"
                initial={{
                  property: propertySlug,
                  checkIn,
                  checkOut,
                }}
              />
            </div>
          </div>
        </div>

      {!validation.valid ? (
        <div className="mt-8 rounded-card border border-danger/20 bg-danger/[0.04] p-2">
          <EmptyState
            icon={<CalendarDays className="size-4 text-danger" aria-hidden />}
            title="Check your dates"
            description={validation.message}
          />
        </div>
      ) : results.length ? (
        <div className="mt-10">
          <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-brand text-[11px] font-semibold tracking-[0.16em] text-primary uppercase">
                Available for your dates
              </p>
              <h2 className="mt-2 font-heading text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
                {results.length} {results.length === 1 ? "room" : "rooms"}{" "}
                <span className="font-medium italic text-primary">ready</span>
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] text-muted">
                <SlidersHorizontal className="size-3.5 text-primary" aria-hidden />
                {nightCount} {nightCount === 1 ? "night" : "nights"}
              </span>
              <Badge tone="success">Instant confirmation</Badge>
            </div>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {results.map(({ roomType, property, availableCount, total }) => {
              const deposit = depositAmount(total);
              return (
                <RoomTypeCard
                  key={roomType.id}
                  roomType={roomType}
                  property={property}
                  showProperty
                  availableCount={availableCount}
                  nightlyRate={roomType.baseRate}
                  total={total}
                  action={
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[140px]">
                      <Link
                        href={`/book/${roomType.id}?${new URLSearchParams({
                          checkIn,
                          checkOut,
                        }).toString()}`}
                        className={buttonStyles({
                          variant: "primary",
                          size: "sm",
                          className: "w-full",
                        })}
                      >
                        Reserve
                      </Link>
                      <p className="text-center text-[10px] tracking-[0.02em] text-muted">
                        or {formatCurrency(deposit)} deposit
                      </p>
                    </div>
                  }
                />
              );
            })}
          </div>
        </div>
      ) : (
          <div className="mt-10 border-t border-line/70 pt-8">
            <div className="flex flex-col items-center justify-center px-6 py-6 text-center">
              <div className="mb-3 flex size-12 items-center justify-center rounded-full border border-line/70 bg-transparent text-primary">
                <Search className="size-5" aria-hidden />
              </div>
              <p className="font-heading text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">
                No rooms available for these dates
              </p>
              <p className="mt-3 max-w-lg text-base leading-8 text-muted sm:text-lg">
                Try different dates or another property. Rooms held by another booking are not shown.
              </p>
            </div>

          <div className="mt-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
                  Rooms &{" "}
                  <span className="font-medium italic text-primary">Hotels we offer</span>
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-7 text-muted">
                  Explore a few stays from our collection while you adjust your dates.
                </p>
              </div>
              <Link
                href="/properties"
                className={buttonStyles({
                  variant: "primary",
                  size: "md",
                  className: "group text-base sm:text-lg",
                })}
              >
                Browse all properties
                <ArrowRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden
                />
              </Link>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-3">
              {sampleStays.map((stay) => (
                <Link
                  key={stay.name}
                  href="/properties"
                  className="group overflow-hidden rounded-card border border-line/60 bg-transparent transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-subtle"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-canvas/30">
                    <Image
                      src={stay.image}
                      alt={stay.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <div
                      aria-hidden
                      className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent"
                    />
                  </div>
                  <div className="p-4">
                    <p className="font-heading text-lg font-semibold tracking-[-0.01em] text-ink">
                      {stay.name}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                      <MapPin className="size-3.5 text-primary/80" aria-hidden />
                      {stay.location}
                    </p>
                    <p className="mt-3 text-sm leading-6 text-muted">{stay.note}</p>
                    <p className="mt-3 text-sm font-semibold text-ink">
                      ₱{stay.hourlyRate.toLocaleString()}/hr
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      <p className="mt-10 flex items-center gap-2 border-t border-line pt-5 text-[11px] tracking-[0.01em] text-muted">
        <CalendarDays className="size-3.5 text-primary" aria-hidden />
        Check-out day is free for the next arrival.
      </p>
      </PublicContainer>
    </div>
  );
}
