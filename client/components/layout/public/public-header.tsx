"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useAppData } from "@/components/providers/app-data-provider";
import { useOverlayFocus } from "@/components/ui/overlay-focus";
import { usePublicHrefFromPath } from "@/hooks/use-public-href";
import { cn } from "@/lib/cn";
import { MovieTelleMark } from "./movie-telle-mark";
import { MobileMenuCurtain } from "./mobile-menu-curtain";
import { formatCurrency } from "@/lib/format";

type PreviewKey = "Rooms" | "Properties" | "Check-in" | "Host";

interface NavPreviewLink {
  label: string;
  href: string;
}

interface NavPreview {
  kicker: string;
  headline: string;
  description: string;
  href: string;
  links: NavPreviewLink[];
}

const NAV_PREVIEWS: Record<PreviewKey, NavPreview> = {
  Properties: {
    kicker: "Properties",
    headline: "Find your kind of stay",
    description: "Compare locations, room types, and hourly rates.",
    href: "/properties",
    links: [{ label: "Properties", href: "/properties" }],
  },
  Rooms: {
    kicker: "Availability",
    headline: "Rooms for your times",
    description: "Check open times and live hourly rates — paid upfront.",
    href: "/search",
    links: [{ label: "Rooms for your times", href: "/search" }],
  },
  "Check-in": {
    kicker: "Guest Portal",
    headline: "Self check-in & check-out",
    description: "Verify your ID, get your door PIN, or check out fast.",
    href: "/check-in",
    links: [
      { label: "Self Check-in", href: "/check-in" },
      { label: "Express Check-out", href: "/check-out" },
    ],
  },
  Host: {
    kicker: "Hosts",
    headline: "Manage your properties",
    description: "List your properties and manage bookings from one workspace.",
    href: "/auth/sign-up",
    links: [
      { label: "Become a host", href: "/auth/sign-up" },
      { label: "Host sign in", href: "/auth/sign-in" },
    ],
  },
};

function stripHostPrefix(pathname: string): string {
  const match = pathname.match(/^\/hosts\/[^/]+(\/.*)?$/);
  return match ? match[1] || "/" : pathname;
}

function matchesRoute(pathname: string | null, prefixes: string[]): boolean {
  if (!pathname) return false;
  const normalized = stripHostPrefix(pathname);
  return prefixes.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}

function ChevronSvg() {
  return (
    <svg
      className="nav-chevron"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

export function PublicHeader({
  reserveSpace = false,
}: {
  reserveSpace?: boolean;
}) {
  return (
    <Suspense fallback={null}>
      <PublicHeaderInner reserveSpace={reserveSpace} />
    </Suspense>
  );
}

function PublicHeaderInner({
  reserveSpace = false,
}: {
  reserveSpace?: boolean;
}) {
  const pathname = usePathname();
  const publicHref = usePublicHrefFromPath();
  const { data, ready } = useAppData();
  const isHome = pathname === "/";

  const resolveHref = useCallback(
    (href: string) => {
      if (
        href === "/" ||
        href.startsWith("/auth") ||
        href.startsWith("/explore") ||
        href.startsWith("/auth/sign-up") ||
        href.startsWith("/check-in") ||
        href.startsWith("/check-out")
      ) {
        return href;
      }
      return publicHref(href);
    },
    [publicHref],
  );
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hoveredPreview, setHoveredPreview] = useState<PreviewKey | null>(null);
  const lockedScrollYRef = useRef(0);
  const mobileOpenRef = useRef(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mobileOpenRef.current = mobileOpen;
  }, [mobileOpen]);

  useEffect(() => {
    document.body.setAttribute("data-nav-tone", isHome ? "dark" : "light");
    return () => {
      document.body.removeAttribute("data-nav-tone");
    };
  }, [isHome]);

  useEffect(() => {
    const updateScroll = () => {
      if (mobileOpenRef.current) return;
      setScrolled(window.scrollY > 44);
    };
    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateScroll);
  }, []);

  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 900px)");
    const closeWhenWide = () => {
      if (!narrow.matches) setMobileOpen(false);
    };
    narrow.addEventListener("change", closeWhenWide);
    return () => narrow.removeEventListener("change", closeWhenWide);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    if (mobileOpen) {
      lockedScrollYRef.current = window.scrollY;
      html.classList.add("mt-menu-open");
      body.classList.add("mt-menu-open");
      body.style.position = "fixed";
      body.style.top = `-${lockedScrollYRef.current}px`;
      body.style.left = "0";
      body.style.right = "0";
      body.style.width = "100%";
      return;
    }

    if (body.classList.contains("mt-menu-open")) {
      html.classList.remove("mt-menu-open");
      body.classList.remove("mt-menu-open");
      body.style.position = "";
      body.style.top = "";
      body.style.left = "";
      body.style.right = "";
      body.style.width = "";
      window.scrollTo({
        top: lockedScrollYRef.current,
        behavior: "instant" as ScrollBehavior,
      });
    }
  }, [mobileOpen]);

  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const toggleMobile = useCallback(() => setMobileOpen((prev) => !prev), []);

  useOverlayFocus(mobileOpen, closeMobile, menuRef);

  const handleHomeClick = useCallback(() => {
    closeMobile();
    setHoveredPreview(null);
    if (pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [closeMobile, pathname]);

  const preview = hoveredPreview ? NAV_PREVIEWS[hoveredPreview] : null;
  const liveRooms =
    hoveredPreview === "Rooms" ? data.roomTypes.slice(0, 3) : [];
  const liveProperties =
    hoveredPreview === "Properties" ? data.properties.slice(0, 3) : [];

  return (
    <>
      <header
        id="siteHeader"
        data-nav-tone={isHome ? "dark" : "light"}
        className={cn("site-header", scrolled && "is-scrolled")}
      >
        <div
          id="navAnchor"
          className="nav-anchor"
          onMouseLeave={() => setHoveredPreview(null)}
        >
          <div
            id="navShell"
            className={cn("nav-shell", preview && "has-preview")}
          >
            <div className="nav-bar-row">
              <Link
                href="/"
                onClick={handleHomeClick}
                className="brand-link"
                aria-label="MovieTelle home"
              >
                <span className="brand-mark-box">
                  <MovieTelleMark />
                </span>
                <span className="brand-wordmark">MovieTelle</span>
              </Link>

              <nav className="nav-links" aria-label="Public site">
                <Link
                  href={resolveHref("/properties")}
                  onMouseEnter={() => setHoveredPreview("Properties")}
                  onClick={() => setHoveredPreview(null)}
                  className={cn(
                    "nav-item",
                    matchesRoute(pathname, ["/properties"]) && "is-current",
                    hoveredPreview === "Properties" && "is-hovered",
                  )}
                >
                  <span>Properties</span>
                  <ChevronSvg />
                </Link>
                <Link
                  href={resolveHref("/search")}
                  onMouseEnter={() => setHoveredPreview("Rooms")}
                  onClick={() => setHoveredPreview(null)}
                  className={cn(
                    "nav-item",
                    matchesRoute(pathname, ["/search", "/book"]) &&
                      "is-current",
                    hoveredPreview === "Rooms" && "is-hovered",
                  )}
                >
                  <span>Availability</span>
                  <ChevronSvg />
                </Link>
                <Link
                  href="/check-in"
                  onMouseEnter={() => setHoveredPreview("Check-in")}
                  onClick={() => setHoveredPreview(null)}
                  className={cn(
                    "nav-item",
                    matchesRoute(pathname, ["/check-in", "/check-out"]) &&
                      "is-current",
                    hoveredPreview === "Check-in" && "is-hovered",
                  )}
                >
                  <span>Check-in</span>
                  <ChevronSvg />
                </Link>
                <Link
                  href="/auth/sign-up"
                  onMouseEnter={() => setHoveredPreview("Host")}
                  onClick={() => setHoveredPreview(null)}
                  className={cn(
                    "nav-item",
                    matchesRoute(pathname, ["/explore", "/auth/sign-up"]) &&
                      "is-current",
                    hoveredPreview === "Host" && "is-hovered",
                  )}
                >
                  <span>Become a host</span>
                  <ChevronSvg />
                </Link>
              </nav>

              <Link
                href={resolveHref("/search")}
                onClick={() => setHoveredPreview(null)}
                className="nav-cta"
              >
                Book now
              </Link>

              <button
                id="mobileMenuBtn"
                type="button"
                className="mobile-menu-btn"
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileOpen}
                onClick={toggleMobile}
              >
                <span className="mt-burger" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              </button>
            </div>

            <div className="nav-preview-wrap" aria-live="polite">
              <div className="nav-preview-overflow">
                <div className="nav-preview-inner">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="preview-kicker">
                      {preview?.kicker ?? NAV_PREVIEWS.Properties.kicker}
                    </div>
                    <div className="preview-headline">
                      {preview?.headline ?? NAV_PREVIEWS.Properties.headline}
                    </div>
                    <p className="preview-desc">
                      {preview?.description ??
                        NAV_PREVIEWS.Properties.description}
                    </p>
                    {hoveredPreview === "Rooms" ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {!ready ? (
                          <span className="text-[11px] opacity-65">
                            Loading live rooms…
                          </span>
                        ) : liveRooms.length > 0 ? (
                          liveRooms.map((rt) => (
                            <Link
                              key={rt.id}
                              href={resolveHref(`/book/${rt.id}`)}
                              onClick={() => setHoveredPreview(null)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-current/15 px-2.5 py-1 text-[11px] font-medium transition-colors hover:border-current/40"
                            >
                              <span>{rt.name}</span>
                              <span className="opacity-70">
                                · {formatCurrency(rt.baseRate)}
                              </span>
                            </Link>
                          ))
                        ) : (
                          <span className="text-[11px] opacity-75">
                            No rooms listed yet — check back soon.
                          </span>
                        )}
                      </div>
                    ) : null}
                    {hoveredPreview === "Properties" ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {!ready ? (
                          <span className="text-[11px] opacity-65">
                            Loading live properties…
                          </span>
                        ) : liveProperties.length > 0 ? (
                          liveProperties.map((prop) => (
                            <Link
                              key={prop.id}
                              href={resolveHref(`/properties/${prop.slug}`)}
                              onClick={() => setHoveredPreview(null)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-current/15 px-2.5 py-1 text-[11px] font-medium transition-colors hover:border-current/40"
                            >
                              <span>{prop.name}</span>
                              <span className="opacity-70">· {prop.city}</span>
                            </Link>
                          ))
                        ) : (
                          <span className="text-[11px] opacity-75">
                            No properties listed yet — check back soon.
                          </span>
                        )}
                      </div>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                      {(preview?.links ?? NAV_PREVIEWS.Properties.links).map(
                        (item) => (
                          <Link
                            key={item.href}
                            href={resolveHref(item.href)}
                            onClick={
                              item.href === "/"
                                ? handleHomeClick
                                : () => setHoveredPreview(null)
                            }
                            className="preview-cta"
                          >
                            <span>{item.label}</span>
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="m9 18 6-6-6-6" />
                            </svg>
                          </Link>
                        ),
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <MobileMenuCurtain
        panelRef={menuRef}
        open={mobileOpen}
        pathname={pathname}
        onClose={closeMobile}
      />

      {reserveSpace && !isHome ? (
        <div className="h-[76px] min-[901px]:h-[104px]" aria-hidden />
      ) : null}
    </>
  );
}
