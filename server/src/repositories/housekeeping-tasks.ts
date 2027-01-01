import { pool } from "../db.js";
import { withTransaction } from "../db/with-transaction.js";

type JsonRecord = Record<string, unknown>;

type Queryable = {
  query: (
    text: string,
    params?: unknown[],
  ) => Promise<{ rowCount: number | null; rows: unknown[] }>;
};

/**
 * Inserts the turnover task inside the checkout transaction. The deterministic
 * primary key and the partial unique index both make this idempotent.
 */
export async function insertCheckoutHousekeepingTask(
  client: Queryable,
  task: JsonRecord,
): Promise<void> {
  await client.query(
    `INSERT INTO staff_tasks (id, payload)
     VALUES ($1, $2::jsonb)
     ON CONFLICT (id) DO NOTHING`,
    [String(task.id), JSON.stringify(task)],
  );
}

/** Returns an open (not completed) checkout turnover task for a room. */
export async function findOpenCheckoutTaskForRoom(
  roomId: string,
  organizationId: string,
): Promise<{ id: string; status: string } | null> {
  const result = await pool.query<{ id: string; status: string }>(
    `SELECT t.id, COALESCE(t.payload->>'status', 'pending') AS status
     FROM staff_tasks t
     JOIN rooms r ON r.id = t.payload->>'roomId'
     JOIN properties p ON p.id = r.property_id
     WHERE t.payload->>'source' = 'checkout'
       AND t.payload->>'roomId' = $1
       AND p.organization_id = $2
       AND COALESCE(t.payload->>'status', 'pending') <> 'done'
     ORDER BY COALESCE(t.payload->>'createdAt', ''), t.id
     LIMIT 1`,
    [roomId, organizationId],
  );
  return result.rows[0] ?? null;
}

export async function claimTaskInOrganization(input: {
  taskId: string;
  organizationId: string;
  userId: string;
  assignee: string;
  claimedAt: string;
}): Promise<JsonRecord | null> {
  const result = await withTransaction(async (client) =>
    client.query<{ payload: JsonRecord }>(
      `UPDATE staff_tasks t
       SET payload = t.payload || jsonb_build_object(
         'status', 'in_progress',
         'claimedBy', $3::text,
         'claimedAt', $4::text,
         'assignee', CASE
           WHEN COALESCE(t.payload->>'assignee', '') IN ('', 'Unassigned')
           THEN $5::text
           ELSE t.payload->>'assignee'
         END
       )
       FROM rooms r, properties p
       WHERE t.id = $1
         AND r.id = t.payload->>'roomId'
         AND p.id = r.property_id
         AND p.organization_id = $2
         AND COALESCE(t.payload->>'status', 'pending') = 'pending'
       RETURNING t.payload`,
      [
        input.taskId,
        input.organizationId,
        input.userId,
        input.claimedAt,
        input.assignee,
      ],
    ),
  );
  return (
    (result.rows[0] as { payload: JsonRecord } | undefined)?.payload ?? null
  );
}

export type CompleteTaskResult =
  | { kind: "not_found" }
  | { kind: "conflict"; status: string }
  | {
      kind: "completed";
      task: JsonRecord;
      room: JsonRecord | null;
    };

/**
 * Completes a task. For checkout turnover tasks the room is returned to
 * "ready" in the same transaction, but only when no other open turnover task
 * remains for the room and the room is still in "cleaning". A room parked in
 * maintenance/blocked/occupied by staff is never silently overwritten.
 */
export async function completeTaskInOrganization(input: {
  taskId: string;
  organizationId: string;
  completedBy: string;
  completedAt: string;
}): Promise<CompleteTaskResult> {
  return withTransaction(async (client) => {
    const found = await client.query<{ payload: JsonRecord }>(
      `SELECT t.payload
       FROM staff_tasks t
       JOIN rooms r ON r.id = t.payload->>'roomId'
       JOIN properties p ON p.id = r.property_id
       WHERE t.id = $1 AND p.organization_id = $2
       FOR UPDATE OF t`,
      [input.taskId, input.organizationId],
    );
    const row = found.rows[0] as { payload: JsonRecord } | undefined;
    if (!row) {
      return { kind: "not_found" };
    }

    const current = row.payload;
    const status = String(current.status ?? "pending");
    if (status !== "in_progress") {
      return { kind: "conflict", status };
    }

    const task: JsonRecord = {
      ...current,
      status: "done",
      completedBy: input.completedBy,
      completedAt: input.completedAt,
    };
    await client.query(
      `UPDATE staff_tasks SET payload = $2::jsonb WHERE id = $1`,
      [input.taskId, JSON.stringify(task)],
    );

    let room: JsonRecord | null = null;
    const roomId = typeof current.roomId === "string" ? current.roomId : null;
    const isTurnover = current.source === "checkout";

    if (isTurnover && roomId) {
      const otherOpen = await client.query(
        `SELECT 1
         FROM staff_tasks
         WHERE payload->>'source' = 'checkout'
           AND payload->>'roomId' = $1
           AND id <> $2
           AND COALESCE(payload->>'status', 'pending') <> 'done'
         LIMIT 1`,
        [roomId, input.taskId],
      );

      if ((otherOpen.rowCount ?? 0) === 0) {
        const readyNote = `Cleaning completed by ${input.completedBy}. Room ready for booking.`;
        const updatedRoom = await client.query<{ payload: JsonRecord }>(
          `UPDATE rooms
           SET payload = payload || jsonb_build_object(
             'status', 'ready',
             'readinessNote', $2::text,
             'lastInspectedAt', $3::text
           )
           WHERE id = $1 AND payload->>'status' = 'cleaning'
           RETURNING payload`,
          [roomId, readyNote, input.completedAt],
        );

        if (updatedRoom.rows[0]) {
          room = {
            ...(updatedRoom.rows[0] as { payload: JsonRecord }).payload,
            id: roomId,
          };
        } else {
          // The room was moved out of "cleaning" by staff (e.g. maintenance).
          // Return its current payload so the client stays in sync, but do
          // not force it to ready.
          const currentRoom = await client.query<{ payload: JsonRecord }>(
            `SELECT payload FROM rooms WHERE id = $1`,
            [roomId],
          );
          if (currentRoom.rows[0]) {
            room = {
              ...(currentRoom.rows[0] as { payload: JsonRecord }).payload,
              id: roomId,
            };
          }
        }
      }
    }

    return { kind: "completed", task, room };
  });
}
