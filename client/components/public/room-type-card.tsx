import Link from "next/link";
import { BedDouble, Expand, ImageIcon, Users } from "lucide-react";
import { PropertyBackdrop } from "@/components/public/property-visual";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import type { Property, RoomType } from "@/types/domain";

export function RoomTypeVisual({
  property,
  roomType,
  className = "h-40",
}: {
  property: Property;
  roomType: RoomType;
  className?: string;
}) {
  return (
    <PropertyBackdrop
      accent={property.accent}
      angle={135}
      className={className}
    >
      <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
        <p className="text-sm font-semibold text-white">{roomType.name}</p>
        <span className="flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2 py-1 text-[10px] text-white/75 backdrop-blur">
          <ImageIcon className="size-3" aria-hidden />
          {roomType.photos[0] ?? "Photo coming soon"}
        </span>
      </div>
    </PropertyBackdrop>
  );
}

export function RoomTypeCard({
  roomType,
  property,
  availableCount,
  nightlyRate,
  total,
  showProperty = false,
  action,
  className,
}: {
  roomType: RoomType;
  property: Property;
  availableCount?: number;
  nightlyRate: number;
  total?: number;
  showProperty?: boolean;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <article
      className={`group overflow-hidden rounded-card border border-line bg-surface shadow-subtle transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-raised ${className ?? ""}`}
    >
      <RoomTypeVisual
        property={property}
        roomType={roomType}
        className="h-44"
      />
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {showProperty ? (
              <p className="font-brand text-[10px] font-semibold tracking-[0.16em] text-primary uppercase">
                {property.name}
                <span className="mx-1.5 text-primary/40" aria-hidden>
                  /
                </span>
                <span className="text-muted">{property.city}</span>
              </p>
            ) : null}
            <h3 className="mt-2 font-heading text-[1.35rem] font-semibold leading-tight tracking-[-0.01em] text-ink">
              {roomType.name}
            </h3>
          </div>
          {availableCount !== undefined ? (
            <Badge tone={availableCount > 0 ? "success" : "danger"}>
              {availableCount > 0
                ? `${availableCount} available`
                : "Fully booked"}
            </Badge>
          ) : null}
        </div>
        <p className="mt-3 text-sm leading-7 text-muted">
          {roomType.description}
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-muted">
          {roomType.capacity > 0 ? (
            <span className="flex items-center gap-1.5 rounded-full border border-line bg-canvas/70 px-2.5 py-1">
              <Users className="size-3.5 text-primary/70" aria-hidden />
              Up to {roomType.capacity}{" "}
              {roomType.capacity === 1 ? "guest" : "guests"}
            </span>
          ) : null}
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-canvas/70 px-2.5 py-1">
            <BedDouble className="size-3.5 text-primary/70" aria-hidden />
            {roomType.bedConfiguration}
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-canvas/70 px-2.5 py-1">
            <Expand className="size-3.5 text-primary/70" aria-hidden />
            {roomType.sizeSqm} m²
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {roomType.amenities.slice(0, 4).map((amenity) => (
            <Badge key={amenity} tone="neutral">
              {amenity}
            </Badge>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-5">
          <div>
            <p className="font-brand text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
              Per night
            </p>
            <p className="mt-1 font-heading text-2xl font-semibold tracking-[-0.01em] text-ink">
              {formatCurrency(nightlyRate)}
            </p>
            {total !== undefined ? (
              <p className="mt-1 text-xs text-muted">
                {formatCurrency(total)} total stay
              </p>
            ) : null}
          </div>
          {action ?? (
            <Link
              href={`/search?property=${property.slug}`}
              className={buttonStyles({ size: "sm" })}
            >
              Check availability
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
