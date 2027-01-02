"use client";

import { PublicContainer } from "@/components/layout/public/public-container";
import { PublicPageHeading } from "@/components/layout/public/public-page-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePublicHref } from "@/hooks/use-public-href";
import { CalendarDays, CreditCard, LockKeyhole, Users } from "lucide-react";

export function CheckoutSkeleton() {
  const publicHref = usePublicHref();
  return (
    <PublicContainer aria-busy="true" aria-label="Loading checkout">
      <PublicPageHeading
        breadcrumbs={[
          { label: "Availability", href: publicHref("/search") },
          { label: "Checkout" },
        ]}
        eyebrow="Secure checkout"
        title="Complete your booking"
        description={
          <Skeleton>The Courtyard Makati · Deluxe Queen Suite</Skeleton>
        }
        actions={
          <Badge tone="neutral">
            <LockKeyhole className="size-3" aria-hidden /> Encrypted session
          </Badge>
        }
      />

      <div className="mt-7 grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <Skeleton className="h-36 w-full rounded-none" />
            <CardBody className="grid gap-3 text-xs text-muted sm:grid-cols-3">
              <span className="flex items-center gap-2">
                <CalendarDays className="size-4 text-primary" aria-hidden />
                <span>
                  <strong className="block text-ink">
                    <Skeleton>Dec 30, 2:00 PM – 6:00 PM</Skeleton>
                  </strong>
                  <Skeleton>4 hours</Skeleton>
                </span>
              </span>
              <span className="flex items-center gap-2">
                <Users className="size-4 text-primary" aria-hidden />
                <span>
                  <strong className="block text-ink">
                    <Skeleton>2 adults</Skeleton>
                  </strong>
                  <Skeleton>Sleeps up to 2</Skeleton>
                </span>
              </span>
              <span className="flex items-center gap-2">
                <CreditCard className="size-4 text-primary" aria-hidden />
                <span>
                  <strong className="block text-ink">
                    <Skeleton>₱6,000 paid upfront</Skeleton>
                  </strong>
                  <Skeleton>Paid in full</Skeleton>
                </span>
              </span>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Guest details</CardTitle>
              <Badge tone="neutral">Lead guest</Badge>
            </CardHeader>
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <p className="text-xs font-medium text-ink">Full name</p>
                <Skeleton className="h-10 w-full rounded-control" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-ink">Email address</p>
                <Skeleton className="h-10 w-full rounded-control" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-ink">Mobile number</p>
                <Skeleton className="h-10 w-full rounded-control" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <p className="text-xs font-medium text-ink">Payment method</p>
                <Skeleton className="h-10 w-full rounded-control" />
              </div>
            </CardBody>
          </Card>
        </div>

        <aside className="lg:sticky lg:top-24">
          <Card>
            <CardHeader>
              <CardTitle>Price summary</CardTitle>
            </CardHeader>
            <CardBody className="space-y-3 text-xs text-muted">
              <div className="flex items-center justify-between">
                <span>Room subtotal</span>
                <Skeleton className="tabular-nums">₱6,000.00</Skeleton>
              </div>
              <div className="flex items-center justify-between">
                <span>Taxes & fees</span>
                <Skeleton className="tabular-nums">₱720.00</Skeleton>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-3 text-sm font-semibold text-ink">
                <span>Total</span>
                <Skeleton className="tabular-nums">₱6,720.00</Skeleton>
              </div>
            </CardBody>
          </Card>
        </aside>
      </div>
    </PublicContainer>
  );
}
