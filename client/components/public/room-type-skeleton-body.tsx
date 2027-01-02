import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BedDouble, Expand, Users } from "lucide-react";

export function RoomTypeSkeletonBody() {
  return (
    <>
      <p className="mt-3 line-clamp-2 min-h-[3rem] text-xs leading-6 text-muted">
        <Skeleton className="block">
          Quiet corner suite with blackout curtains, work desk, and smart lock
          entry.
        </Skeleton>
      </p>
      <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-muted">
        <span className="flex items-center gap-1.5 rounded-control bg-canvas px-2 py-1">
          <Users className="size-3.5" aria-hidden />
          <Skeleton>Sleeps 2</Skeleton>
        </span>
        <span className="flex items-center gap-1.5 rounded-control bg-canvas px-2 py-1">
          <BedDouble className="size-3.5" aria-hidden />
          <Skeleton>1 Queen Bed</Skeleton>
        </span>
        <span className="flex items-center gap-1.5 rounded-control bg-canvas px-2 py-1">
          <Expand className="size-3.5" aria-hidden />
          <Skeleton>28 m²</Skeleton>
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge tone="neutral">
          <Skeleton>Wi-Fi</Skeleton>
        </Badge>
        <Badge tone="neutral">
          <Skeleton>Smart TV</Skeleton>
        </Badge>
      </div>
    </>
  );
}
