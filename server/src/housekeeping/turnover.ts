export const CHECKOUT_TASK_SOURCE = "checkout";

export const UNASSIGNED_HOUSEKEEPER = "Unassigned";

export type TurnoverTaskStatus = "pending" | "in_progress" | "done";

export interface CheckoutHousekeepingTaskInput {
  reservationId: string;
  checkoutId: string;
  roomId: string;
  roomName?: string | null;
  completedAt: string;
}

export function checkoutHousekeepingTaskId(reservationId: string): string {
  return `htask_${reservationId}`;
}

export function buildCheckoutHousekeepingTask(
  input: CheckoutHousekeepingTaskInput,
): Record<string, unknown> {
  const roomLabel = input.roomName?.trim() || "Room";
  return {
    id: checkoutHousekeepingTaskId(input.reservationId),
    title: `Clean ${roomLabel} after checkout`,
    type: "housekeeping",
    status: "pending" satisfies TurnoverTaskStatus,
    source: CHECKOUT_TASK_SOURCE,
    reservationId: input.reservationId,
    checkoutId: input.checkoutId,
    roomId: input.roomId,
    assignee: UNASSIGNED_HOUSEKEEPER,
    dueAt: input.completedAt,
    createdAt: input.completedAt,
    claimedBy: null,
    claimedAt: null,
    completedBy: null,
    completedAt: null,
  };
}

export function isCheckoutHousekeepingTask(
  task: Record<string, unknown>,
): boolean {
  return task.source === CHECKOUT_TASK_SOURCE;
}

export function isOpenTurnoverTask(task: Record<string, unknown>): boolean {
  return (
    isCheckoutHousekeepingTask(task) &&
    String(task.status ?? "pending") !== "done"
  );
}
