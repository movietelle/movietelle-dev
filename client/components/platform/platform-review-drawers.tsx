"use client";

import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { DetailList, DetailRow } from "@/components/ui/detail-list";
import { Drawer } from "@/components/ui/drawer";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatDate, manilaDateOf } from "@/lib/dates";
import type {
  MarketplaceListingReview,
  MarketplacePropertyListingReview,
} from "@/controllers/platform-controller";
import { useState } from "react";

export type ListingTab = "pending" | "approved" | "rejected";

export function formatSubmittedAt(value: string | null | undefined): string {
  if (!value) {
    return "—";
  }
  const isoDate = manilaDateOf(value);
  return isoDate ? formatDate(isoDate) : "—";
}

export function PropertyReviewDrawer({
  listing,
  note,
  onNoteChange,
  pending,
  activeAction,
  currentTab,
  onApprove,
  onMoveToPending,
  onReject,
  onClose,
}: {
  listing: MarketplacePropertyListingReview;
  note: string;
  onNoteChange: (value: string) => void;
  pending: boolean;
  activeAction: ListingTab | null;
  currentTab: ListingTab;
  onApprove: () => void;
  onMoveToPending: () => void;
  onReject: () => void;
  onClose: () => void;
}) {
  const [confirmReject, setConfirmReject] = useState(false);

  return (
    <>
      <Drawer
        open
        onClose={onClose}
        title={listing.propertyName}
        titleClassName="font-heading text-xl font-normal"
        titleBadge={
          <StatusBadge status={listing.listingStatus} variant="flat" />
        }
        description={`${listing.hostName} · @${listing.hostSlug}`}
        footerClassName="justify-end"
        footer={
          <>
            {currentTab !== "pending" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={activeAction === "pending"}
                disabled={pending}
                onClick={onMoveToPending}
              >
                Move to review
              </Button>
            ) : null}
            {currentTab !== "rejected" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-danger hover:bg-danger/8 hover:text-danger"
                loading={activeAction === "rejected"}
                disabled={pending}
                onClick={() => setConfirmReject(true)}
              >
                {currentTab === "approved" ? "Suspend / unpublish" : "Reject"}
              </Button>
            ) : null}
            {currentTab !== "approved" ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={activeAction === "approved"}
                disabled={pending}
                onClick={onApprove}
              >
                Approve property
              </Button>
            ) : null}
          </>
        }
      >
        <div className="space-y-5">
          <section>
            <h3 className="mb-2 font-brand text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
              Listing details
            </h3>
            <div className="rounded-control border border-line bg-canvas/40 p-4">
              <DetailList>
                <DetailRow label="Property" value={listing.propertyName} />
                <DetailRow
                  label="Host workspace"
                  value={`${listing.hostName} (@${listing.hostSlug})`}
                />
                <DetailRow label="City" value={listing.city || "—"} />
                <DetailRow
                  label="Inventory"
                  value={`${listing.inventory.roomTypeCount} room types · ${listing.inventory.roomCount} rooms`}
                />
                <DetailRow
                  label="Submitted"
                  value={formatSubmittedAt(listing.submittedAt)}
                />
              </DetailList>
            </div>
          </section>

          {!listing.readiness.ready ? (
            <section className="rounded-control border border-dashed border-line bg-canvas/40 p-4">
              <p className="mb-2 font-brand text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                Readiness issues
              </p>
              <ul className="list-inside list-disc space-y-1 text-xs text-muted">
                {listing.readiness.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </section>
          ) : null}

          <Field
            label="Moderation note (shown on reject/suspend)"
            htmlFor={`property-note-${listing.propertyId}`}
          >
            <Input
              id={`property-note-${listing.propertyId}`}
              value={note}
              onChange={(event) => onNoteChange(event.target.value)}
              placeholder="Optional feedback for the host"
            />
          </Field>
        </div>
      </Drawer>
      <ConfirmationDialog
        open={confirmReject}
        onClose={() => {
          if (!pending) setConfirmReject(false);
        }}
        onConfirm={() => {
          setConfirmReject(false);
          onReject();
        }}
        title={
          currentTab === "approved"
            ? "Suspend property listing?"
            : "Reject property listing?"
        }
        description={
          currentTab === "approved"
            ? `Unpublish "${listing.propertyName}" from the public marketplace? The host will see your note if provided.`
            : `Reject "${listing.propertyName}"? The host will be notified${note.trim() ? " with your review note" : ""}.`
        }
        confirmLabel={
          currentTab === "approved" ? "Suspend property" : "Reject property"
        }
        tone="danger"
        loading={pending && activeAction === "rejected"}
      />
    </>
  );
}

export function HostReviewDrawer({
  listing,
  note,
  onNoteChange,
  pending,
  activeAction,
  currentTab,
  onApprove,
  onMoveToPending,
  onReject,
  onClose,
}: {
  listing: MarketplaceListingReview;
  note: string;
  onNoteChange: (value: string) => void;
  pending: boolean;
  activeAction: ListingTab | null;
  currentTab: ListingTab;
  onApprove: () => void;
  onMoveToPending: () => void;
  onReject: () => void;
  onClose: () => void;
}) {
  const [confirmReject, setConfirmReject] = useState(false);

  return (
    <>
      <Drawer
        open
        onClose={onClose}
        title={listing.name}
        titleClassName="font-heading text-xl font-normal"
        titleBadge={
          <StatusBadge status={listing.listingStatus} variant="flat" />
        }
        description={`@${listing.slug}`}
        footerClassName="justify-end"
        footer={
          <>
            {currentTab !== "pending" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={activeAction === "pending"}
                disabled={pending}
                onClick={onMoveToPending}
              >
                Move to review
              </Button>
            ) : null}
            {currentTab !== "rejected" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-danger hover:bg-danger/8 hover:text-danger"
                loading={activeAction === "rejected"}
                disabled={pending}
                onClick={() => setConfirmReject(true)}
              >
                {currentTab === "approved" ? "Suspend / unpublish" : "Reject"}
              </Button>
            ) : null}
            {currentTab !== "approved" ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={activeAction === "approved"}
                disabled={pending}
                onClick={onApprove}
              >
                Approve listing
              </Button>
            ) : null}
          </>
        }
      >
        <div className="space-y-5">
          <section>
            <h3 className="mb-2 font-brand text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
              Host workspace details
            </h3>
            <div className="rounded-control border border-line bg-canvas/40 p-4">
              <DetailList>
                <DetailRow label="Host workspace" value={listing.name} />
                <DetailRow label="Slug" value={`@${listing.slug}`} />
                <DetailRow label="Tagline" value={listing.tagline || "—"} />
                <DetailRow
                  label="Submitted"
                  value={formatSubmittedAt(listing.submittedAt)}
                />
              </DetailList>
            </div>
          </section>

          <Field
            label="Moderation note (shown on reject/suspend)"
            htmlFor={`note-${listing.organizationId}`}
          >
            <Input
              id={`note-${listing.organizationId}`}
              value={note}
              onChange={(event) => onNoteChange(event.target.value)}
              placeholder="Optional feedback for the host"
            />
          </Field>
        </div>
      </Drawer>
      <ConfirmationDialog
        open={confirmReject}
        onClose={() => {
          if (!pending) setConfirmReject(false);
        }}
        onConfirm={() => {
          setConfirmReject(false);
          onReject();
        }}
        title={
          currentTab === "approved"
            ? "Suspend host listing?"
            : "Reject host listing?"
        }
        description={
          currentTab === "approved"
            ? `Unpublish "${listing.name}" from the public marketplace? The host will see your note if provided.`
            : `Reject "${listing.name}"? The host will be notified${note.trim() ? " with your review note" : ""}.`
        }
        confirmLabel={
          currentTab === "approved" ? "Suspend host" : "Reject listing"
        }
        tone="danger"
        loading={pending && activeAction === "rejected"}
      />
    </>
  );
}
