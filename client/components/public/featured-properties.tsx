"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAppData } from "@/components/providers/app-data-provider";
import { PublicContainer } from "@/components/layout/public/public-container";
import { PropertyCard } from "@/components/public/property-card";
import { Skeleton } from "@/components/ui/skeleton";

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
    <section className="relative overflow-hidden border-y border-line bg-[#FBF8F5]">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px rgba(92, 58, 58, 0.07) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute top-10 -left-10 h-52 w-52 rounded-full bg-[#D2A09F]/20 blur-3xl" />
        <div className="absolute -right-10 bottom-8 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />
      </div>
      <PublicContainer padding={false} className="relative py-16">
        <div className="max-w-2xl">
          <p className="inline-flex items-center rounded-full border border-primary/15 bg-primary/[0.06] px-3 py-1 text-xs font-semibold tracking-[0.16em] text-primary uppercase">
            Our properties
          </p>
          <h2 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl">
            A small collection,{" "}
            <span className="font-heading font-medium italic text-primary">
              thoughtfully kept
            </span>
          </h2>
          <p className="mt-4 max-w-xl text-base leading-8 text-muted sm:text-lg">
            City residences, island rooms, and a cool hillside retreat&mdash;each with its own character and a team ready to welcome you.
          </p>
          <Link
            href="/properties"
            className="group mt-5 inline-flex items-center gap-2 text-lg font-semibold text-primary transition-colors hover:text-primary/80 sm:text-xl"
          >
            All properties
            <ArrowRight
              className="size-5 transition-transform duration-200 group-hover:translate-x-1"
              aria-hidden
            />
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
