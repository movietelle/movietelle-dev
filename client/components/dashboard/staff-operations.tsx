"use client";

import { useAppData } from "@/components/providers/app-data-provider";
import { usePropertyFilter } from "@/components/providers/property-provider";
import { TaskCreateDialog } from "@/components/dashboard/task-create-dialog";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import type { Room, StaffTask } from "@/controllers/domain-types";
import { useActiveOrganizationRole } from "@/hooks/use-active-organization-role";
import { userFacingError } from "@/lib/api-error";
import { CheckCircle2, Plus, UserCheck } from "lucide-react";
import { useState } from "react";

const taskStatusMeta: Record<
  StaffTask["status"],
  { label: string; tone: BadgeTone }
> = {
  pending: { label: "Queued", tone: "neutral" },
  in_progress: { label: "In progress", tone: "warning" },
  done: { label: "Done", tone: "success" },
};

const taskStatusOrder: Record<StaffTask["status"], number> = {
  in_progress: 0,
  pending: 1,
  done: 2,
};

function isUnassigned(task: StaffTask): boolean {
  const assignee = task.assignee?.trim();
  return !assignee || assignee === "Unassigned";
}

function TaskRow({ task, room }: { task: StaffTask; room?: Room }) {
  const { updateTask } = useAppData();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const meta = taskStatusMeta[task.status];
  const isTurnover = task.source === "checkout";
  const isDone = task.status === "done";
  const roomCleaning = room?.status === "cleaning";

  const assigneeLine = isDone
    ? `Completed by ${task.completedBy?.trim() || task.assignee}`
    : task.status === "in_progress"
      ? isTurnover
        ? `Claimed by ${task.assignee}`
        : `In progress · ${task.assignee}`
      : isTurnover && isUnassigned(task)
        ? "Waiting for a staff member to claim"
        : `Assigned to ${task.assignee}`;

  const badgeLabel = isDone ? (isTurnover ? "Room ready" : "Done") : meta.label;

  const nextStatus: StaffTask["status"] =
    task.status === "pending" ? "in_progress" : "done";

  const actionLabel =
    task.status === "pending"
      ? isTurnover
        ? "Claim cleaning"
        : "Start task"
      : isTurnover
        ? "Complete cleaning"
        : "Complete task";

  const handleAdvance = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const saved = await updateTask(task.id, { status: nextStatus });
      if (nextStatus === "done") {
        toast.success(isTurnover ? "Cleaning completed" : "Task completed", {
          description: saved.room
            ? `${room?.name ?? "Room"} is ready and can be booked again.`
            : "The task was marked complete.",
        });
      } else {
        toast.success(isTurnover ? "Cleaning claimed" : "Task started", {
          description: `Assigned to ${saved.task.assignee || "you"}.`,
        });
      }
    } catch (error) {
      toast.error("Could not update task", {
        description: userFacingError(error, "Try again shortly."),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="flex items-center justify-between gap-4 bg-surface px-6 py-3.5 transition-colors hover:bg-mt-bg-alt/60 sm:px-7">
      <div className="min-w-0 flex-1">
        <p
          className={
            isDone
              ? "truncate text-sm font-medium text-muted line-through"
              : "truncate text-sm font-medium text-ink"
          }
        >
          {room ? `${room.name} · ` : ""}
          {task.title}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted">{assigneeLine}</p>
        {isTurnover && !isDone && roomCleaning ? (
          <p className="mt-1 text-[11px] font-medium text-warning">
            Room is blocked from new bookings until cleaning is complete.
          </p>
        ) : null}
        {isTurnover && isDone ? (
          <p className="mt-1 text-[11px] font-medium text-success">
            Room returned to ready.
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <Badge
          tone={meta.tone}
          className="rounded-control px-2 py-0.5 text-[11px]"
        >
          {badgeLabel}
        </Badge>
        {!isDone ? (
          <Button
            type="button"
            variant={task.status === "pending" ? "outline" : "primary"}
            size="sm"
            className="h-7 text-xs"
            disabled={busy}
            onClick={() => void handleAdvance()}
          >
            {task.status === "pending" ? (
              <UserCheck className="size-3.5" aria-hidden />
            ) : (
              <CheckCircle2 className="size-3.5" aria-hidden />
            )}
            {busy ? "Saving…" : actionLabel}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

export function StaffOperations() {
  const { data } = useAppData();
  const { selectedPropertyId } = usePropertyFilter();
  const { isAdminOrOwner } = useActiveOrganizationRole();
  const [createOpen, setCreateOpen] = useState(false);

  const scopedRooms = data.rooms.filter(
    (room) =>
      selectedPropertyId === "all" || room.propertyId === selectedPropertyId,
  );
  const scopedRoomIds = new Set(scopedRooms.map((room) => room.id));
  const scopedTasks = data.tasks
    .filter(
      (task) => selectedPropertyId === "all" || scopedRoomIds.has(task.roomId),
    )
    .toSorted((a, b) => taskStatusOrder[a.status] - taskStatusOrder[b.status]);

  const openTasks = scopedTasks.filter((task) => task.status !== "done");
  const doneTasks = scopedTasks
    .filter((task) => task.status === "done")
    .slice(0, 3);
  const visibleTasks = [...openTasks, ...doneTasks];
  const readyRooms = scopedRooms.filter(
    (room) => room.status === "ready",
  ).length;

  return (
    <section aria-labelledby="room-staff-readiness-heading">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-mt-bg-alt/60 px-6 py-3.5 sm:px-7">
        <h2
          id="room-staff-readiness-heading"
          className="font-heading text-lg font-normal text-ink"
        >
          Room &amp; staff readiness
        </h2>
        <div className="flex items-center gap-3">
          <p className="font-mono text-xs tabular-nums text-muted">
            {openTasks.length} open {openTasks.length === 1 ? "task" : "tasks"}{" "}
            · {readyRooms} {readyRooms === 1 ? "room" : "rooms"} ready
          </p>
          {isAdminOrOwner ? (
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              disabled={!scopedRooms.length}
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-3.5" aria-hidden />
              New task
            </Button>
          ) : null}
        </div>
      </div>

      {visibleTasks.length > 0 ? (
        <ul className="divide-y divide-line bg-surface">
          {visibleTasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              room={data.rooms.find((item) => item.id === task.roomId)}
            />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center justify-center bg-surface px-6 py-9 text-center">
          <span className="flex size-8 items-center justify-center rounded-control border border-line bg-canvas text-muted">
            <CheckCircle2 className="size-4" aria-hidden />
          </span>
          <p className="mt-2.5 text-sm font-medium text-ink">
            No open staff tasks
          </p>
          <p className="mt-1 text-xs text-muted">
            Check-outs create housekeeping tasks automatically, and maintenance
            or assistance assignments appear here.
          </p>
          {isAdminOrOwner && scopedRooms.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              className="mt-4 text-xs"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-3.5" aria-hidden />
              New task
            </Button>
          ) : null}
        </div>
      )}

      {createOpen ? (
        <TaskCreateDialog
          open={createOpen}
          defaultPropertyId={selectedPropertyId}
          onClose={() => setCreateOpen(false)}
        />
      ) : null}
    </section>
  );
}
