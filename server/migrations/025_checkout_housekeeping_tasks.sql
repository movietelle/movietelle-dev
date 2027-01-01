-- Automated room turnover: one housekeeping task per guest checkout.
-- Checkout itself is guarded by the reservation operational-status
-- transition, but this partial unique index is the durable guarantee that a
-- retried or duplicated checkout can never create two turnover tasks for the
-- same stay.
CREATE UNIQUE INDEX IF NOT EXISTS staff_tasks_checkout_reservation_uidx
  ON staff_tasks ((payload->>'reservationId'))
  WHERE payload->>'source' = 'checkout';

-- Open turnover tasks drive the "room cannot be marked ready yet" guard and
-- the staff housekeeping queue.
CREATE INDEX IF NOT EXISTS staff_tasks_open_checkout_room_idx
  ON staff_tasks ((payload->>'roomId'))
  WHERE payload->>'source' = 'checkout'
    AND COALESCE(payload->>'status', 'pending') <> 'done';
