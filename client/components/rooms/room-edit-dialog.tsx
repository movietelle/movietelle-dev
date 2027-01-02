"use client";

import { useAppData } from "@/components/providers/app-data-provider";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/form-controls";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { userFacingError } from "@/lib/api-error";
import type { Room } from "@/controllers/domain-types";
import { zodResolver } from "@hookform/resolvers/zod";
import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

const roomSchema = z
  .object({
    name: z.string().trim().min(2, "Enter a room name."),
    type: z.string().trim().min(2, "Enter a room type."),
    floor: z.string().trim().optional().default(""),
    capacity: z
      .number({ error: "Enter a number of guests." })
      .int("Use whole guests.")
      .min(1, "Capacity must be at least one.")
      .max(20, "Capacity cannot exceed 20."),
    hourlyRate: z
      .number({ error: "Enter a hourly rate." })
      .min(1, "Rate must be at least ₱1."),
    sizeSqm: z
      .number({ error: "Enter a valid size." })
      .min(1, "Size must be at least 1 sqm.")
      .max(100_000, "Size is too large.")
      .optional(),
    status: z.enum(["ready", "occupied", "cleaning", "maintenance", "blocked"]),
    readinessNote: z
      .string()
      .trim()
      .max(200, "Keep notes under 200 characters."),
    amenities: z.string().trim().optional().default(""),
    useTtlock: z.boolean().default(false),
    ttlockLockId: z
      .number({ error: "Enter a valid TTLock lock ID." })
      .int("Lock ID must be a whole number.")
      .min(1, "Lock ID must be positive.")
      .optional(),
  })
  .superRefine((values, ctx) => {
    if (
      values.useTtlock &&
      (typeof values.ttlockLockId !== "number" ||
        !Number.isFinite(values.ttlockLockId))
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["ttlockLockId"],
        message: "Enter a TTLock lock ID or turn off TTLock.",
      });
    }
  });

type RoomFormInput = z.input<typeof roomSchema>;
type RoomFormValues = z.output<typeof roomSchema>;

function valuesFromRoom(room: Room): RoomFormInput {
  const hasTtlock =
    typeof room.ttlockLockId === "number" && room.ttlockLockId > 0;
  return {
    name: room.name,
    type: room.type,
    floor: room.floor,
    capacity: room.capacity,
    hourlyRate: room.hourlyRate,
    sizeSqm: room.sizeSqm > 0 ? room.sizeSqm : undefined,
    status: room.status,
    readinessNote: room.readinessNote,
    amenities: room.amenities.join(", "),
    useTtlock: hasTtlock,
    ttlockLockId: hasTtlock ? (room.ttlockLockId ?? undefined) : undefined,
  };
}

export function RoomEditDialog({
  room,
  propertyName,
  onClose,
}: {
  room: Room;
  propertyName: string;
  onClose: () => void;
}) {
  const { data, upsertRoom, upsertRoomType, deleteRoom } = useAppData();
  const { toast } = useToast();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<RoomFormInput, unknown, RoomFormValues>({
    resolver: zodResolver(roomSchema),
    mode: "onBlur",
    defaultValues: valuesFromRoom(room),
  });

  const watchedUseTtlock = Boolean(useWatch({ control, name: "useTtlock" }));

  const onSubmit = handleSubmit(async (values) => {
    try {
      const normalizedType = values.type.trim();
      const matchedRoomType = data.roomTypes.find(
        (item) =>
          item.propertyId === room.propertyId &&
          item.name.toLowerCase() === normalizedType.toLowerCase(),
      );
      const currentRoomType = data.roomTypes.find(
        (item) => item.id === room.roomTypeId,
      );
      const resolvedSizeSqm =
        typeof values.sizeSqm === "number" && Number.isFinite(values.sizeSqm)
          ? values.sizeSqm
          : 0;
      const amenities = values.amenities
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      let targetRoomTypeId = matchedRoomType?.id ?? room.roomTypeId;
      if (!matchedRoomType) {
        const newTypeId = crypto.randomUUID();
        await upsertRoomType({
          id: newTypeId,
          propertyId: room.propertyId,
          name: normalizedType,
          description:
            currentRoomType?.description ??
            `${normalizedType} units at this property.`,
          capacity: values.capacity,
          bedConfiguration:
            currentRoomType?.bedConfiguration ??
            "Contact property for bed setup.",
          sizeSqm: resolvedSizeSqm,
          baseRate: values.hourlyRate,
          amenities,
          photos: currentRoomType?.photos ?? [],
        });
        targetRoomTypeId = newTypeId;
      } else if (
        matchedRoomType.baseRate !== values.hourlyRate ||
        matchedRoomType.capacity !== values.capacity ||
        matchedRoomType.sizeSqm !== resolvedSizeSqm
      ) {
        await upsertRoomType({
          ...matchedRoomType,
          baseRate: values.hourlyRate,
          capacity: values.capacity,
          sizeSqm: resolvedSizeSqm,
        });
      }

      await upsertRoom({
        ...room,
        roomTypeId: targetRoomTypeId,
        name: values.name,
        type: normalizedType,
        floor: values.floor,
        capacity: values.capacity,
        hourlyRate: values.hourlyRate,
        sizeSqm: resolvedSizeSqm,
        status: values.status,
        readinessNote: values.readinessNote,
        amenities,
        ttlockLockId: values.useTtlock ? (values.ttlockLockId ?? null) : null,
      });
      toast.success("Room updated", {
        description: `${values.name} and its storefront pricing were updated.`,
      });
      onClose();
    } catch (error) {
      toast.error("Could not save room", {
        description: userFacingError(error, "Check the form and try again."),
      });
    }
  });

  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const requestClose = () => {
    if (confirmDiscardOpen || isSubmitting) {
      return;
    }
    if (isDirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  };

  return (
    <>
      <Dialog
        open
        onClose={requestClose}
        title={`Edit ${room.name}`}
        titleClassName="font-heading text-xl font-normal"
        headerMeta={
          <span className="text-[11px] text-muted">
            Required fields marked with <span className="text-danger">*</span>
          </span>
        }
        description={propertyName}
        size="lg"
        bodyClassName="overflow-y-auto p-0"
        footerClassName="justify-between"
        footer={
          <>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={isSubmitting || deleting}
                onClick={() => {
                  const nextArchived = !room.archived;
                  void upsertRoom({ ...room, archived: nextArchived })
                    .then(() => {
                      toast.success(
                        nextArchived ? "Room archived" : "Room restored",
                        {
                          description: nextArchived
                            ? `${room.name} is now hidden from active operations and public storefronts.`
                            : `${room.name} is back in active operations.`,
                        },
                      );
                      onClose();
                    })
                    .catch((error) => {
                      toast.error("Could not update archive status", {
                        description: userFacingError(
                          error,
                          "Try again shortly.",
                        ),
                      });
                    });
                }}
              >
                {room.archived ? (
                  <>
                    <ArchiveRestore className="size-3.5" aria-hidden />
                    Restore
                  </>
                ) : (
                  <>
                    <Archive className="size-3.5" aria-hidden />
                    Archive
                  </>
                )}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-danger hover:bg-danger/8 hover:text-danger"
                disabled={isSubmitting || deleting}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <Trash2 className="size-3.5" aria-hidden />
                Delete room
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={isSubmitting || deleting}
                onClick={requestClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="room-edit-form"
                variant="primary"
                size="sm"
                loading={isSubmitting}
                disabled={!isDirty || deleting}
              >
                {isSubmitting ? "Saving…" : "Save room"}
              </Button>
            </div>
          </>
        }
      >
        <form
          id="room-edit-form"
          onSubmit={onSubmit}
          noValidate
          className="divide-y divide-line"
        >
          <section className="space-y-4 px-5 py-5 sm:px-6">
            <h3 className="font-brand text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
              Unit identity
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Room name"
                htmlFor="room-name"
                required
                error={errors.name?.message}
              >
                <Input
                  id="room-name"
                  invalid={Boolean(errors.name)}
                  {...register("name")}
                />
              </Field>
              <Field
                label="Room type"
                htmlFor="room-type"
                required
                error={errors.type?.message}
              >
                <Input
                  id="room-type"
                  invalid={Boolean(errors.type)}
                  {...register("type")}
                />
              </Field>
              <Field
                label="Floor / location"
                htmlFor="room-floor"
                hint="Optional"
                error={errors.floor?.message}
              >
                <Input
                  id="room-floor"
                  invalid={Boolean(errors.floor)}
                  {...register("floor")}
                />
              </Field>
              <Field
                label="Capacity"
                htmlFor="room-capacity"
                required
                error={errors.capacity?.message}
              >
                <div className="relative">
                  <Input
                    id="room-capacity"
                    type="number"
                    min={1}
                    max={20}
                    className="pr-16 tabular-nums"
                    invalid={Boolean(errors.capacity)}
                    {...register("capacity", { valueAsNumber: true })}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted">
                    guests
                  </span>
                </div>
              </Field>
            </div>
          </section>

          <section className="space-y-4 px-5 py-5 sm:px-6">
            <h3 className="font-brand text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
              Pricing &amp; specs
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Hourly rate"
                htmlFor="room-rate"
                required
                error={errors.hourlyRate?.message}
              >
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-muted">
                    ₱
                  </span>
                  <Input
                    id="room-rate"
                    type="number"
                    min={1}
                    className="pl-7 tabular-nums"
                    invalid={Boolean(errors.hourlyRate)}
                    {...register("hourlyRate", { valueAsNumber: true })}
                  />
                </div>
              </Field>
              <Field
                label="Size"
                htmlFor="room-size"
                hint="Optional"
                error={errors.sizeSqm?.message}
              >
                <div className="relative">
                  <Input
                    id="room-size"
                    type="number"
                    min={1}
                    className="pr-12 tabular-nums"
                    invalid={Boolean(errors.sizeSqm)}
                    {...register("sizeSqm", {
                      setValueAs: (value: unknown) =>
                        value === "" || value === null || value === undefined
                          ? undefined
                          : Number(value),
                    })}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted">
                    sqm
                  </span>
                </div>
              </Field>
              <Field
                label="Amenities"
                htmlFor="room-amenities"
                error={errors.amenities?.message}
                hint="Optional · comma-separated"
                className="sm:col-span-2"
              >
                <Input
                  id="room-amenities"
                  invalid={Boolean(errors.amenities)}
                  {...register("amenities")}
                />
              </Field>
            </div>
          </section>

          <section className="space-y-4 px-5 py-5 sm:px-6">
            <h3 className="font-brand text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
              Housekeeping
            </h3>
            <Field label="Status" htmlFor="room-status" required>
              <Select id="room-status" {...register("status")}>
                <option value="ready">Ready</option>
                <option value="occupied">Occupied</option>
                <option value="cleaning">Cleaning</option>
                <option value="maintenance">Maintenance</option>
                <option value="blocked">Blocked</option>
              </Select>
            </Field>
            {data.tasks.some(
              (task) =>
                task.roomId === room.id &&
                task.source === "checkout" &&
                task.status !== "done",
            ) ? (
              <p className="rounded-control border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-5 text-warning">
                An open housekeeping task is cleaning this room. Claim and
                complete it from the dashboard queue to return the room to ready
                and reopen bookings.
              </p>
            ) : null}
            <Field
              label="Readiness note"
              htmlFor="room-note"
              error={errors.readinessNote?.message}
            >
              <Textarea
                id="room-note"
                placeholder="Ready for arrival, linen replacement, AC repair…"
                invalid={Boolean(errors.readinessNote)}
                {...register("readinessNote")}
              />
            </Field>
            <div className="space-y-3 rounded-control border border-line bg-canvas/50 p-3.5">
              <Controller
                control={control}
                name="useTtlock"
                render={({ field }) => (
                  <Switch
                    label="Use TTLock smart lock (optional)"
                    description="Leave off to use manual access instructions (such as keybox or front desk) for this unit."
                    checked={Boolean(field.value)}
                    onChange={(event) => {
                      const nextChecked = event.target.checked;
                      field.onChange(nextChecked);
                      if (!nextChecked) {
                        setValue("ttlockLockId", undefined, {
                          shouldDirty: true,
                        });
                        clearErrors("ttlockLockId");
                      }
                    }}
                  />
                )}
              />
              {watchedUseTtlock ? (
                <Field
                  label="TTLock lock ID"
                  htmlFor="room-ttlock-lock-id"
                  required
                  hint="Provisions a booking-hour passcode via TTLock gateway"
                  error={errors.ttlockLockId?.message}
                >
                  <Input
                    id="room-ttlock-lock-id"
                    type="number"
                    min={1}
                    placeholder="e.g. 555111"
                    className="tabular-nums"
                    invalid={Boolean(errors.ttlockLockId)}
                    {...register("ttlockLockId", {
                      setValueAs: (value: unknown) =>
                        value === "" || value === null || value === undefined
                          ? undefined
                          : Number(value),
                    })}
                  />
                </Field>
              ) : null}
            </div>
          </section>
        </form>
      </Dialog>

      <ConfirmationDialog
        open={confirmDiscardOpen}
        onClose={() => setConfirmDiscardOpen(false)}
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          onClose();
        }}
        title="Discard unsaved changes?"
        description={`You have unsaved edits for ${room.name}. Closing now will discard them.`}
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        tone="danger"
      >
        <p className="text-xs leading-5 text-muted">
          Existing room settings will remain unchanged.
        </p>
      </ConfirmationDialog>

      <ConfirmationDialog
        open={confirmDeleteOpen}
        onClose={() => {
          if (!deleting) {
            setConfirmDeleteOpen(false);
          }
        }}
        onConfirm={() => {
          setDeleting(true);
          void deleteRoom(room.id)
            .then(() => {
              toast.success("Room deleted", {
                description: `${room.name} was removed from this property.`,
              });
              setConfirmDeleteOpen(false);
              onClose();
            })
            .catch((error) => {
              toast.error("Could not delete room", {
                description: userFacingError(error, "Try again shortly."),
              });
            })
            .finally(() => setDeleting(false));
        }}
        title={`Delete ${room.name}?`}
        description="Rooms with existing reservation records cannot be deleted; set their status to blocked instead."
        confirmLabel={deleting ? "Deleting…" : "Delete room"}
        cancelLabel="Cancel"
        tone="danger"
        loading={deleting}
      />
    </>
  );
}
