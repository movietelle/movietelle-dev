import type { PoolClient } from "pg";
import { asDbTimestamp } from "./stay-timestamps.js";

export async function updateReservationCheckoutForExtension(
  client: PoolClient,
  input: {
    reservationId: string;
    expectedCheckOut: string;
    reservation: Record<string, unknown>;
  },
): Promise<boolean> {
  const result = await client.query(
    `UPDATE reservations
       SET check_out = $3::timestamptz,
           payload = $4::jsonb
     WHERE id = $1
       AND check_out = $2::timestamptz
       AND operational_status = 'checked_in'
     RETURNING id`,
    [
      input.reservationId,
      asDbTimestamp(input.expectedCheckOut),
      asDbTimestamp(String(input.reservation.checkOut)),
      JSON.stringify(input.reservation),
    ],
  );
  return (result.rowCount ?? 0) > 0;
}
