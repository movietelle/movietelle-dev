import { PublicContainer } from "@/components/layout/public/public-container";
import { FeaturedProperties } from "@/components/public/featured-properties";
import { MovietelleHero } from "@/components/public/movietelle-hero";
import { SpacesCarouselSection } from "@/components/public/spaces-carousel-section";
import { buttonStyles } from "@/components/ui/button";
import {
  CalendarCheck,
  CarFront,
  CircleCheck,
  KeyRound,
  MapPin,
} from "lucide-react";
import Link from "next/link";

export default function HomePage() {
  return (
    <>
      <MovietelleHero />

      <SpacesCarouselSection />

      <FeaturedProperties />

      <section
        id="why-book-direct"
        className="border-y border-line bg-surface/60"
      >
        <PublicContainer
          padding={false}
          className="grid gap-8 py-16 lg:grid-cols-[0.85fr_1.15fr]"
        >
          <div className="lg:pt-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/85 px-3 py-1 font-brand text-xs font-semibold tracking-[0.16em] text-rose-ink uppercase">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden />
              <span>Why book direct</span>
            </div>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-3xl">
              Simpler way to arrive,{" "}
              <span className="font-heading text-3xl font-normal italic tracking-[-0.02em] text-secondary sm:text-4xl">
                Feel the vibe
              </span>
            </h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-muted">
              One booking, one confirmation, and a guest portal that stays with
              you from reservation to check-out.
            </p>

            <div className="mt-8 max-w-lg">
              <div className="relative h-36 overflow-hidden rounded-card bg-surface/40 sm:h-40">
                <div className="pointer-events-none absolute inset-0" aria-hidden>
                  <div className="absolute top-6 left-0 h-px w-full bg-line/70" />
                  <div className="absolute top-16 left-0 h-px w-full bg-line/60" />
                  <div className="absolute top-0 left-16 h-full w-px bg-line/60" />
                  <div className="absolute top-0 left-40 h-full w-px bg-line/50" />
                  <div className="absolute top-0 right-20 h-full w-px bg-line/60" />
                  <div className="absolute left-10 top-8 size-8 rounded-full bg-success/10" />
                  <div className="absolute right-10 bottom-4 size-10 rounded-full bg-primary/10" />
                </div>
                <svg
                  className="absolute inset-0 size-full text-line"
                  viewBox="0 0 320 96"
                  fill="none"
                  aria-hidden
                >
                  <path
                    d="M24 72C72 72 104 28 156 34C208 40 244 62 288 24"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray="8 7"
                  />
                  <path
                    d="M24 72C72 72 104 28 156 34C208 40 244 62 288 24"
                    stroke="var(--m-primary)"
                    strokeOpacity="0.2"
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                  <circle cx="156" cy="34" r="4" fill="var(--m-canvas)" stroke="currentColor" strokeWidth="1.5" />
                  <circle cx="226" cy="58" r="4" fill="var(--m-canvas)" stroke="currentColor" strokeWidth="1.5" />
                  <circle cx="24" cy="72" r="7" fill="var(--m-canvas)" stroke="var(--m-primary)" strokeWidth="1.5" />
                  <circle cx="24" cy="72" r="2.5" fill="var(--m-primary)" />
                  <circle cx="288" cy="24" r="7" fill="var(--m-canvas)" stroke="var(--m-danger)" strokeWidth="1.5" />
                  <circle cx="288" cy="24" r="2.5" fill="var(--m-danger)" />
                </svg>

                <div className="absolute left-[4%] top-[56%] inline-flex size-12 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-subtle">
                  <CarFront className="size-6" aria-hidden />
                </div>
                <span className="absolute left-[4%] top-[84%] font-brand text-[9px] font-semibold tracking-[0.1em] text-muted uppercase">
                  Start
                </span>

                <div className="absolute left-[44%] top-[14%] rounded-full border border-line bg-surface/90 px-2.5 py-1 font-brand text-[9px] font-semibold tracking-[0.1em] text-muted uppercase shadow-subtle">
                  On the way
                </div>

                <div className="absolute right-[5%] top-[4%] inline-flex size-12 items-center justify-center rounded-full border border-line bg-surface text-danger shadow-subtle">
                  <MapPin className="size-6" aria-hidden />
                </div>
                <span className="absolute right-[4%] top-[30%] font-brand text-[9px] font-semibold tracking-[0.1em] text-danger uppercase">
                  Arrival
                </span>
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                icon: CalendarCheck,
                title: "Real-time availability",
                text: "See the room types that can actually accommodate your dates and party.",
                cardClassName: "bg-ink/5 rounded-card",
                iconClassName: "bg-ink/10 text-ink rounded-full",
              },
              {
                icon: CircleCheck,
                title: "Instant confirmation",
                text: "A booking reference and guest portal link are created the moment payment succeeds.",
                cardClassName: "bg-success/5 rounded-card",
                iconClassName: "bg-success/10 text-success rounded-full",
              },
              {
                icon: KeyRound,
                title: "Self check-in",
                text: "Complete your pre-arrival details, then follow the property's arrival instructions.",
                cardClassName: "bg-warning/5 rounded-card",
                iconClassName: "bg-warning/10 text-warning rounded-full",
              },
              {
                icon: MapPin,
                title: "Local people",
                text: "Your confirmation includes the property manager's contact details.",
                cardClassName: "bg-danger/5 rounded-card",
                iconClassName: "bg-danger/10 text-danger rounded-full",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`group border border-line p-5 shadow-subtle ${item.cardClassName}`}
                >
                  <div
                    className={`inline-flex size-10 items-center justify-center border border-line transition-transform group-hover:-translate-y-1 ${item.iconClassName}`}
                  >
                    <Icon className="size-5" aria-hidden />
                  </div>
                  <p className="mt-4 font-heading text-lg font-medium tracking-[-0.01em] text-ink">
                    {item.title}
                  </p>
                  <p className="relative mt-2 text-sm leading-6 text-muted">
                    {item.text}
                  </p>
                </div>
              );
            })}
          </div>
        </PublicContainer>
      </section>

      <section>
        <PublicContainer padding={false} className="py-16">
          <div className="overflow-hidden rounded-card bg-primary px-6 py-10 text-white sm:px-10 sm:py-12">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-white/55 uppercase">
                  Ready when you are
                </p>
                <h2 className="mt-2 max-w-xl text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                  Find your dates. We&apos;ll take care of the rest.
                </h2>
                <p className="mt-2 max-w-lg text-sm leading-6 text-white/70">
                  Compare room types across the collection and book in a few
                  minutes. Full payment and deposit options are available.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/search"
                  className={buttonStyles({
                    variant: "secondary",
                    size: "lg",
                  })}
                >
                  Check availability
                </Link>
                <Link
                  href="/check-in"
                  className="inline-flex h-11 items-center justify-center rounded-control border border-white/30 px-5 text-sm font-medium text-white transition-colors hover:bg-white/10"
                >
                  I have a booking
                </Link>
              </div>
            </div>
          </div>
        </PublicContainer>
      </section>
    </>
  );
}
