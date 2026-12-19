"use client";

import { PublicContainer } from "@/components/layout/public/public-container";
import { useAppData } from "@/components/providers/app-data-provider";
import { PropertyCard } from "@/components/public/property-card";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";

export function FeaturedProperties() {
  const { data, ready } = useAppData();
  const featured = data.properties.slice(0, 3);

  const startingRate = (propertyId: string) => {
    const rates = data.rooms
      .filter((room) => room.propertyId === propertyId)
      .map((room) => room.ratePerNight);
    return rates.length ? Math.min(...rates) : 0;
  };

  return (
    <section className="relative overflow-hidden border-y border-line bg-surface">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-x-0 top-0 h-px bg-primary/30" />
        <div className="absolute -top-24 -left-16 size-72 rounded-full bg-hero/35" />
        <div className="absolute top-8 right-0 size-80 rounded-full bg-primary-soft/25" />
        <div className="absolute -bottom-20 left-1/3 size-64 rounded-full bg-canvas" />
      </div>
      <PublicContainer padding={false} className="relative py-16">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/85 px-3 py-1 font-brand text-xs font-semibold tracking-[0.16em] text-rose-ink uppercase">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden />
            <span>Our properties</span>
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-3xl">
            A small collection,{" "}
            <span className="font-heading text-3xl font-normal italic tracking-[-0.02em] text-secondary sm:text-4xl">
              thoughtfully kept
            </span>
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
            City residences, island rooms, and a cool hillside retreat — each
            with its own character and a team ready to welcome you.
          </p>
          <Link
            href="/properties"
            className={buttonStyles({
              variant: "outline",
              size: "lg",
              className:
                "mt-label mt-8 gap-2 border-ink/25 bg-surface px-6 text-[11px] text-ink shadow-subtle hover:border-ink hover:bg-canvas hover:text-ink",
            })}
          >
            All properties <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {!ready
            ? Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-72 w-full rounded-card" />
              ))
            : featured.map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  startingRate={startingRate(property.id)}
                  roomTypeCount={
                    new Set(
                      data.rooms
                        .filter((room) => room.propertyId === property.id)
                        .map((room) => room.type),
                    ).size
                  }
                />
              ))}
        </div>
      </PublicContainer>
    </section>
  );
}
