import Link from "next/link";
import { FeaturedProperties } from "@/components/public/featured-properties";
import { MovietelleHero } from "@/components/public/movietelle-hero";
import { SpacesCarouselSection } from "@/components/public/spaces-carousel-section";
import { DirectBookingBenefits } from "@/components/public/direct-booking-benefits";
import { PublicContainer } from "@/components/layout/public/public-container";
import { buttonStyles } from "@/components/ui/button";

export default function HomePage() {
  return (
    <>
      <MovietelleHero />

      <SpacesCarouselSection />

      <FeaturedProperties />

      <section
        id="why-book-direct"
        className="relative border-y border-line bg-[#FBF8F5]"
      >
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
          <div className="mx-auto max-w-2xl text-center">
            <p className="inline-flex items-center rounded-full border border-primary/15 bg-primary/[0.06] px-3 py-1 text-[11px] font-semibold tracking-[0.16em] text-primary uppercase">
              Why book direct
            </p>
            <h2 className="mt-4 text-balance text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-4xl">
              Everything for your stay,{" "}
              <span className="font-heading font-medium italic text-primary">
                in one place
              </span>
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-muted sm:text-[15px]">
              See what&apos;s available now, get confirmed instantly, and handle
              check-in from your phone&mdash;with a local team ready when you
              need them.
            </p>
          </div>
          <div className="mt-10">
            <DirectBookingBenefits />
          </div>
        </PublicContainer>
      </section>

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
          <div className="rounded-card px-6 py-10 sm:px-10 sm:py-12">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-primary uppercase">
                  Ready when you are
                </p>
                <h2 className="mt-4 max-w-xl text-balance text-4xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl">
                  Find your dates.{" "}
                  <span className="font-heading font-medium italic text-primary">
                    We&apos;ll take care of the rest.
                  </span>
                </h2>
                <p className="mt-4 max-w-lg text-base leading-8 text-muted sm:text-lg">
                  Compare room types across the collection and book in a few
                  minutes. Full payment and deposit options are available.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/search"
                  className={buttonStyles({
                    variant: "primary",
                    size: "lg",
                    className: "text-base sm:text-lg",
                  })}
                >
                  Check availability
                </Link>
                <Link
                  href="/check-in"
                  className={buttonStyles({
                    variant: "secondary",
                    size: "lg",
                    className: "text-base sm:text-lg",
                  })}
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
