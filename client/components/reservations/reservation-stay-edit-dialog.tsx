"use client";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { userFacingError } from "@/lib/api-error";
import { hoursBetween, normalizeStayTimestamp } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";
import type { Reservation, Room, RoomType } from "@/controllers/domain-types";

import { useState } from "react";

export function ReservationStayEditDialog({
  open,
  reservation,
  rooms,
  roomTypes,
  minimumHours,
  onClose,
  onSave,
}: {
  open: boolean;
  reservation: Reservation;
  rooms: Room[];
  roomTypes: RoomType[];
  minimumHours: number;
  onClose: () => void;
  onSave: (input: {
    checkIn: string;
    checkOut: string;
    roomId: string;
  }) => Promise<void>;
}) {
  const [checkIn, setCheckIn] = useState(
    normalizeStayTimestamp(reservation.checkIn),
  );
  const [checkOut, setCheckOut] = useState(
    normalizeStayTimestamp(reservation.checkOut),
  );
  const [roomId, setRoomId] = useState(reservation.roomId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const propertyRooms = rooms.filter(
    (room) => room.propertyId === reservation.propertyId,
  );
  const isDirty =
    checkIn !== normalizeStayTimestamp(reservation.checkIn) ||
    checkOut !== normalizeStayTimestamp(reservation.checkOut) ||
    roomId !== reservation.roomId;

  const rateForRoom = (room: Room) => {
    const rt = roomTypes.find((entry) => entry.id === room.roomTypeId);
    return rt?.baseRate ?? room.hourlyRate;
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isDirty || saving) {
      return;
    }
    if (!checkIn || !checkOut) {
      setError("Choose both check-in and check-out dates.");
      return;
    }
    if (checkOut <= checkIn) {
      setError("Check-out must be after check-in.");
      return;
    }
    setSaving(true);
    setError(null);
    void onSave({ checkIn, checkOut, roomId })
      .then(() => onClose())
      .catch((cause) => {
        setError(userFacingError(cause, "Unable to save this stay."));
      })
      .finally(() => setSaving(false));
  };

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!saving) {
          onClose();
        }
      }}
      title="Edit stay times and room"
      titleClassName="font-heading text-xl font-normal"
      headerMeta={
        <span className="text-[11px] text-muted">
          Required fields marked with <span className="text-danger">*</span>
        </span>
      }
      description="Availability is re-checked on the server. Totals and balances update from the selected room category rate."
      footer={
        <>
          <Button
            variant="secondary"
            size="sm"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="stay-edit-form"
            variant="primary"
            size="sm"
            loading={saving}
            disabled={saving || !isDirty}
          >
            {saving ? "Saving…" : "Save stay"}
          </Button>
        </>
      }
    >
      <form id="stay-edit-form" onSubmit={handleSave} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Check-in" htmlFor="stay-check-in" required>
            <Input
              id="stay-check-in"
              type="datetime-local"
              step={3600}
              value={checkIn}
              onChange={(event) => setCheckIn(event.target.value)}
            />
          </Field>
          <Field label="Check-out" htmlFor="stay-check-out" required>
            <Input
              id="stay-check-out"
              type="datetime-local"
              step={3600}
              min={checkIn || undefined}
              value={checkOut}
              onChange={(event) => setCheckOut(event.target.value)}
            />
          </Field>
          <Field
            label="Room"
            htmlFor="stay-room"
            className="sm:col-span-2"
            required
          >
            <Select
              id="stay-room"
              value={roomId}
              onChange={(event) => setRoomId(event.target.value)}
            >
              {propertyRooms.map((room) => {
                const unavailable =
                  room.id !== reservation.roomId &&
                  (room.status === "maintenance" || room.status === "blocked");
                return (
                  <option key={room.id} value={room.id} disabled={unavailable}>
                    {room.name} · {formatCurrency(rateForRoom(room))}/hour
                    {unavailable ? ` (${room.status})` : ""}
                  </option>
                );
              })}
            </Select>
          </Field>
        </div>
        <p className="mt-3 text-xs text-muted">
          {hoursBetween(checkIn, checkOut)} hours · Minimum {minimumHours} hours
        </p>
        {error ? (
          <p className="mt-3 text-xs leading-5 text-danger">{error}</p>
        ) : null}
      </form>
    </Dialog>
  );
}
