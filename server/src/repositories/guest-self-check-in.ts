import { withTransaction } from "../db/with-transaction.js";

type JsonRecord = Record<string, unknown>;

export type ActivateGuestCheckInResult =
  | { kind: "activated"; reservation: JsonRecord; room: JsonRecord }
  | { kind: "already_active"; reservation: JsonRecord }
  | { kind: "room_not_ready"; status: string }
  | { kind: "not_found" }
  | { kind: "conflict" };

const ROOM_NOT_READY_STATUSES = new Set(["blocked", "maintenance", "cleaning"]);

/**
 * Activates a guest stay: releases access, marks the guest checked in, and
 * sets the room to occupied.
 *
 * The reservation row is locked for the whole operation. When the stay has no
 * passcode yet, `issuePasscode` runs while the lock is held, so concurrent
 * guest taps (or a guest tap racing a staff release) can never mint two
 * door codes. An existing `accessPasscodeId` is always reused.
 */
export async function activateGuestCheckIn(input: {
  reservationId: string;
  activatedAt: string;
  issuePasscode: (
    reservation: JsonRecord,
    room: JsonRecord,
  ) => Promise<JsonRecord>;
}): Promise<ActivateGuestCheckInResult> {
  return withTransaction(async (client) => {
    const found = await client.query<{
      payload: JsonRecord;
      operational_status: string;
      room_id: string;
    }>(
      `SELECT payload, operational_status, room_id
       FROM reservations
       WHERE id = $1
       FOR UPDATE`,
      [input.reservationId],
    );
    const row = found.rows[0];
    if (!row) {
      return { kind: "not_found" };
    }
    if (row.operational_status === "checked_in") {
      return { kind: "already_active", reservation: row.payload };
    }
    if (
      ["checked_out", "cancelled", "expired"].includes(row.operational_status)
    ) {
      return { kind: "conflict" };
    }

    const roomResult = await client.query<{ payload: JsonRecord }>(
      `SELECT payload FROM rooms WHERE id = $1 FOR UPDATE`,
      [row.room_id],
    );
    const room = roomResult.rows[0];
    if (!room) {
      return { kind: "not_found" };
    }
    const roomStatus = String(room.payload.status ?? "ready");
    if (
      room.payload.archived === true ||
      ROOM_NOT_READY_STATUSES.has(roomStatus)
    ) {
      return { kind: "room_not_ready", status: roomStatus };
    }

    const current = row.payload;
    const passcodeFields =
      current.accessPasscodeId !== undefined &&
      current.accessPasscodeId !== null
        ? {}
        : await input.issuePasscode(current, room.payload);

    const reservation: JsonRecord = {
      ...current,
      ...passcodeFields,
      operationalStatus: "checked_in",
      lifecycleStatus: "CHECKED_IN",
      checkedInAt:
        typeof current.checkedInAt === "string" && current.checkedInAt
          ? current.checkedInAt
          : input.activatedAt,
      accessReleasedAt:
        typeof current.accessReleasedAt === "string" && current.accessReleasedAt
          ? current.accessReleasedAt
          : input.activatedAt,
    };

    const updated = await client.query(
      `UPDATE reservations
       SET operational_status = 'checked_in', payload = $2::jsonb
       WHERE id = $1 AND operational_status = $3
       RETURNING id`,
      [
        input.reservationId,
        JSON.stringify(reservation),
        row.operational_status,
      ],
    );
    if ((updated.rowCount ?? 0) === 0) {
      return { kind: "conflict" };
    }

    const roomPayload: JsonRecord = {
      ...room.payload,
      status: "occupied",
      readinessNote: "Guest in house",
    };
    await client.query(`UPDATE rooms SET payload = $2::jsonb WHERE id = $1`, [
      row.room_id,
      JSON.stringify(roomPayload),
    ]);

    return {
      kind: "activated",
      reservation,
      room: { ...roomPayload, id: row.room_id },
    };
  });
}
