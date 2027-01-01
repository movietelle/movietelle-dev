import { selectTaskPayloadInOrganization } from "../repositories/admin-resources.js";
import {
  claimTaskInOrganization,
  completeTaskInOrganization,
  findOpenCheckoutTaskForRoom,
} from "../repositories/housekeeping-tasks.js";
import { getStaffProfile } from "../staff/staff-profile-store.js";

export type TaskActor = {
  userId: string;
  email: string | null;
};

export type TaskTransitionResult =
  | {
      ok: true;
      task: Record<string, unknown>;
      room?: Record<string, unknown> | null;
    }
  | { ok: false; status: number; message: string };

const ALLOWED_STATUSES = new Set(["pending", "in_progress", "done"]);

async function resolveStaffName(actor: TaskActor): Promise<string> {
  const profile = await getStaffProfile(actor.userId).catch(() => null);
  const fromProfile = [profile?.firstName, profile?.lastName]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .trim();
  if (fromProfile) {
    return fromProfile;
  }
  const emailPrefix = actor.email
    ?.split("@")[0]
    ?.replace(/[._-]+/g, " ")
    .trim();
  if (emailPrefix) {
    return emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
  }
  return "Staff member";
}

/**
 * Enforces the task state machine (pending -> in_progress -> done) and couples
 * checkout housekeeping completion to room readiness.
 */
export async function transitionTaskStatus(input: {
  taskId: string;
  organizationId: string;
  targetStatus: string | undefined;
  actor: TaskActor;
}): Promise<TaskTransitionResult> {
  const current = await selectTaskPayloadInOrganization(
    input.taskId,
    input.organizationId,
  );
  if (!current) {
    return { ok: false, status: 404, message: "Task not found." };
  }

  if (input.targetStatus === undefined) {
    return { ok: true, task: current };
  }
  if (!ALLOWED_STATUSES.has(input.targetStatus)) {
    return {
      ok: false,
      status: 400,
      message: "Task status must be pending, in_progress, or done.",
    };
  }

  const rawStatus = String(current.status ?? "pending");
  // Tolerate legacy/free-form statuses (e.g. an old "open" value) by treating
  // them as queued so they can still be claimed and completed.
  const currentStatus = ALLOWED_STATUSES.has(rawStatus) ? rawStatus : "pending";
  if (input.targetStatus === currentStatus) {
    return { ok: true, task: current };
  }
  if (input.targetStatus === "pending") {
    return {
      ok: false,
      status: 409,
      message: "Tasks cannot be moved back to the queue.",
    };
  }

  const actorName = await resolveStaffName(input.actor);
  const at = new Date().toISOString();

  if (input.targetStatus === "in_progress") {
    if (currentStatus !== "pending") {
      return {
        ok: false,
        status: 409,
        message: "Only queued tasks can be claimed or started.",
      };
    }
    const claimed = await claimTaskInOrganization({
      taskId: input.taskId,
      organizationId: input.organizationId,
      userId: input.actor.userId,
      assignee: actorName,
      claimedAt: at,
    });
    if (!claimed) {
      return {
        ok: false,
        status: 409,
        message:
          "This task was just updated by someone else. Reload and try again.",
      };
    }
    return { ok: true, task: claimed };
  }

  // targetStatus === "done": completion is only valid from in_progress.
  if (currentStatus !== "in_progress") {
    return {
      ok: false,
      status: 409,
      message:
        currentStatus === "done"
          ? "Completed tasks cannot be changed."
          : "Claim or start the task before marking it complete.",
    };
  }

  const result = await completeTaskInOrganization({
    taskId: input.taskId,
    organizationId: input.organizationId,
    completedBy: actorName,
    completedAt: at,
  });

  if (result.kind === "not_found") {
    return { ok: false, status: 404, message: "Task not found." };
  }
  if (result.kind === "conflict") {
    return {
      ok: false,
      status: 409,
      message: "This task changed. Reload it and try again.",
    };
  }
  return { ok: true, task: result.task, room: result.room };
}

/**
 * Guards manual room readiness changes. A room with an open checkout
 * housekeeping task cannot be forced to "ready"; staff must complete the
 * cleaning task first.
 */
export async function findRoomReadyBlocker(
  roomId: string,
  organizationId: string,
): Promise<string | null> {
  const openTask = await findOpenCheckoutTaskForRoom(roomId, organizationId);
  if (!openTask) {
    return null;
  }
  return "Complete the open housekeeping task before marking this room ready.";
}
