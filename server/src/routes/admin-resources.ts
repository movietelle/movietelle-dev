import { Router } from "express";
import { asyncRoute } from "../async-route.js";
import {
  createManualReservation,
  createPayment,
  createRoomBlock,
  createTask,
  deleteProperty,
  deleteRoom,
  deleteRoomBlock,
  deleteRoomType,
  updatePayment,
  updateReservationStay,
  updateSettings,
  updateTaskStatus,
  upsertGuest,
  upsertProperty,
  upsertRoom,
  upsertRoomType,
} from "../admin/admin-resources-service.js";
import { parseManualReservationInput } from "../admin/create-manual-reservation.js";
import { validateWorkspaceSettingsPatch } from "../settings/workspace-defaults.js";
import { isCalendarDate, todayISO } from "../lib/dates.js";
import { requireAdminAuth } from "../middleware/admin-auth.js";
import { errorMessage } from "../http-error.js";
import { asRecord } from "../lib/unknown.js";
import { requireOrganizationMembership } from "../tenancy/membership.js";
import { requireOrganization } from "../tenancy/organization.js";
import { requireOrganizationRole } from "../tenancy/roles.js";
import {
  validateGuestUpsert,
  validatePaymentCreate,
  validatePropertyUpsert,
  validateRoomUpsert,
  validateTaskCreate,
  validateTaskPatch,
} from "../admin/resource-validation.js";

export const adminResourcesRouter = Router();
adminResourcesRouter.use(requireAdminAuth);
adminResourcesRouter.use(requireOrganization());
adminResourcesRouter.use(requireOrganizationMembership());

adminResourcesRouter.post(
  "/rooms/:id/blocks",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const roomId = String(req.params.id);
    const { from, to, reason = "" } = asRecord(req.body);
    if (
      !isCalendarDate(from) ||
      !isCalendarDate(to) ||
      from >= to ||
      from < todayISO()
    ) {
      return res
        .status(400)
        .json(
          errorMessage(
            "Choose a start date today or later and a later end date.",
          ),
        );
    }
    if (typeof reason !== "string" || reason.length > 200) {
      return res
        .status(400)
        .json(errorMessage("Use up to 200 characters for the reason."));
    }
    const result = await createRoomBlock({
      roomId,
      organizationId: req.organization!.id,
      from,
      to,
      reason: reason.trim(),
    });
    switch (result.kind) {
      case "created":
        return res
          .status(201)
          .json({ id: result.id, roomId, from, to, reason: reason.trim() });
      case "room_not_found":
        return res.status(404).json(errorMessage("Room not found."));
      case "overlap":
        return res
          .status(409)
          .json(
            errorMessage(
              "These dates overlap a reservation, active hold or another block.",
            ),
          );
    }
  }),
);

adminResourcesRouter.delete(
  "/rooms/:id/blocks/:blockId",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const deleted = await deleteRoomBlock({
      blockId: String(req.params.blockId),
      roomId: String(req.params.id),
      organizationId: req.organization!.id,
    });
    if (!deleted) {
      return res.status(404).json(errorMessage("Room block not found."));
    }
    return res.status(204).end();
  }),
);

adminResourcesRouter.put(
  "/guests/:id",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const id = String(req.params.id ?? "");
    const guest = asRecord(req.body);
    if (guest.id && guest.id !== id) {
      return res.status(400).json(errorMessage("Guest id mismatch."));
    }
    const invalidGuest = validateGuestUpsert(guest);
    if (invalidGuest) {
      return res.status(400).json(errorMessage(invalidGuest));
    }
    try {
      const result = await upsertGuest({
        id,
        organizationId: req.organization!.id,
        guest,
      });
      if (!result) {
        return res
          .status(404)
          .json(errorMessage("Guest not found in this host workspace."));
      }
      return res.json(result);
    } catch (err) {
      console.error("guest upsert failed", err);
      return res.status(500).json(errorMessage("Unable to save guest."));
    }
  }),
);

adminResourcesRouter.put(
  "/properties/:id",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const id = String(req.params.id ?? "");
    const property = asRecord(req.body);
    if (property.id && property.id !== id) {
      return res.status(400).json(errorMessage("Property id mismatch."));
    }
    const invalidProperty = validatePropertyUpsert(property);
    if (invalidProperty) {
      return res.status(400).json(errorMessage(invalidProperty));
    }
    try {
      const result = await upsertProperty({
        id,
        organizationId: req.organization!.id,
        property,
      });
      if (!result) {
        return res.status(404).json(errorMessage("Property not found."));
      }
      return res.json(result);
    } catch (err) {
      console.error("property upsert failed", err);
      return res.status(500).json(errorMessage("Unable to save property."));
    }
  }),
);

adminResourcesRouter.delete(
  "/properties/:id",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const propertyId = String(req.params.id ?? "");
    const result = await deleteProperty({
      propertyId,
      organizationId: req.organization!.id,
    });
    switch (result.kind) {
      case "deleted":
        return res.status(204).end();
      case "not_found":
        return res.status(404).json(errorMessage("Property not found."));
      case "conflict":
        return res.status(409).json(errorMessage(result.message));
    }
  }),
);

adminResourcesRouter.put(
  "/room-types/:id",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const id = String(req.params.id);
    const body = asRecord(req.body);
    const { propertyId, name, capacity, baseRate } = body;
    const rawSizeSqm =
      body.sizeSqm === undefined || body.sizeSqm === null ? 0 : body.sizeSqm;
    const amenities = body.amenities ?? [];
    const photos = body.photos ?? [];
    if (
      (body.id !== undefined && body.id !== id) ||
      !id.trim() ||
      typeof propertyId !== "string" ||
      !propertyId.trim() ||
      typeof name !== "string" ||
      !name.trim() ||
      typeof capacity !== "number" ||
      !Number.isSafeInteger(capacity) ||
      capacity < 1 ||
      typeof baseRate !== "number" ||
      !Number.isFinite(baseRate) ||
      baseRate <= 0 ||
      typeof rawSizeSqm !== "number" ||
      !Number.isFinite(rawSizeSqm) ||
      rawSizeSqm < 0 ||
      !Array.isArray(amenities) ||
      !Array.isArray(photos) ||
      ![...amenities, ...photos].every((value) => typeof value === "string")
    ) {
      return res.status(400).json(errorMessage("Invalid room type details."));
    }
    const payload = {
      name: name.trim(),
      capacity,
      baseRate,
      sizeSqm: rawSizeSqm,
      amenities,
      photos,
      description: String(body.description ?? ""),
      bedConfiguration: String(
        body.bedConfiguration ?? "Bed details on request",
      ),
    };
    const saved = await upsertRoomType({
      id,
      propertyId,
      organizationId: req.organization!.id,
      payload,
    });
    if (!saved) {
      return res.status(409).json(errorMessage("Invalid room type property."));
    }
    return res.json({ roomType: { ...payload, id, propertyId } });
  }),
);

adminResourcesRouter.delete(
  "/room-types/:id",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const roomTypeId = String(req.params.id ?? "");
    const result = await deleteRoomType({
      roomTypeId,
      organizationId: req.organization!.id,
    });
    switch (result.kind) {
      case "deleted":
        return res.status(204).end();
      case "not_found":
        return res.status(404).json(errorMessage("Room category not found."));
      case "conflict":
        return res.status(409).json(errorMessage(result.message));
    }
  }),
);

adminResourcesRouter.put(
  "/rooms/:id",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const id = String(req.params.id ?? "");
    const room = asRecord(req.body);
    if (room.id && room.id !== id) {
      return res.status(400).json(errorMessage("Room id mismatch."));
    }
    const invalidRoom = validateRoomUpsert(room);
    if (invalidRoom) {
      return res.status(400).json(errorMessage(invalidRoom));
    }
    const propertyId = String(room.propertyId);
    const payload = { ...room, id };
    try {
      const result = await upsertRoom({
        id,
        propertyId,
        room,
        organizationId: req.organization!.id,
        payload,
      });
      if (!result.ok) {
        return res.status(result.status).json(errorMessage(result.message));
      }
      return res.json({ room: result.room });
    } catch (err) {
      console.error("room upsert failed", err);
      return res.status(500).json(errorMessage("Unable to save room."));
    }
  }),
);

adminResourcesRouter.delete(
  "/rooms/:id",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const roomId = String(req.params.id ?? "");
    const result = await deleteRoom({
      roomId,
      organizationId: req.organization!.id,
    });
    switch (result.kind) {
      case "deleted":
        return res.status(204).end();
      case "not_found":
        return res.status(404).json(errorMessage("Room not found."));
      case "conflict":
        return res.status(409).json(errorMessage(result.message));
    }
  }),
);

adminResourcesRouter.post(
  "/payments",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const validated = validatePaymentCreate(asRecord(req.body));
    if (!validated.ok) {
      return res.status(400).json(errorMessage(validated.message));
    }
    const { reservationId, amount, method, status, paidAt } = validated.value;
    try {
      const result = await createPayment({
        organizationId: req.organization!.id,
        reservationId,
        amount,
        method,
        status,
        paidAt,
        reference: validated.value.reference,
      });
      if (!result.ok) {
        return res.status(result.status).json(errorMessage(result.message));
      }
      return res.status(201).json({
        payment: result.payment,
        reservation: result.reservation,
        transaction: result.transaction,
      });
    } catch (err) {
      console.error("payment create failed", err);
      return res.status(500).json(errorMessage("Unable to record payment."));
    }
  }),
);

adminResourcesRouter.patch(
  "/payments/:id",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const id = String(req.params.id ?? "");
    const patch = asRecord(req.body);
    try {
      const result = await updatePayment({
        id,
        patch,
        organizationId: req.organization!.id,
      });
      if (!result.ok) {
        return res.status(result.status).json(errorMessage(result.message));
      }
      return res.json({
        payment: result.payment,
        reservation: result.reservation,
        transaction: result.transaction,
      });
    } catch (err) {
      console.error("payment update failed", err);
      return res.status(500).json(errorMessage("Unable to update payment."));
    }
  }),
);

adminResourcesRouter.post(
  "/tasks",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const validated = validateTaskCreate(asRecord(req.body));
    if (!validated.ok) {
      return res.status(400).json(errorMessage(validated.message));
    }
    try {
      const result = await createTask({
        organizationId: req.organization!.id,
        roomId: validated.value.roomId,
        title: validated.value.title,
        type: validated.value.type,
        assignee: validated.value.assignee,
        dueAt: validated.value.dueAt,
      });
      if (!result.ok) {
        return res.status(result.status).json(errorMessage(result.message));
      }
      return res.status(201).json({ task: result.task });
    } catch (err) {
      console.error("task create failed", err);
      return res.status(500).json(errorMessage("Unable to create task."));
    }
  }),
);

adminResourcesRouter.patch(
  "/tasks/:id",
  requireOrganizationRole("staff"),
  asyncRoute(async (req, res) => {
    const id = String(req.params.id ?? "");
    const patch = asRecord(req.body);
    const validatedTask = validateTaskPatch(patch);
    if (!validatedTask.ok) {
      return res.status(400).json(errorMessage(validatedTask.message));
    }
    try {
      const result = await updateTaskStatus({
        organizationId: req.organization!.id,
        taskId: id,
        targetStatus: validatedTask.status,
        actor: {
          userId: req.adminUser!.userId,
          email: req.adminUser!.email,
        },
      });
      if (!result.ok) {
        return res.status(result.status).json(errorMessage(result.message));
      }
      return res.json({
        task: result.task,
        ...(result.room ? { room: result.room } : {}),
      });
    } catch (err) {
      console.error("task update failed", err);
      return res.status(500).json(errorMessage("Unable to update task."));
    }
  }),
);

adminResourcesRouter.patch(
  "/settings",
  requireOrganizationRole("owner"),
  asyncRoute(async (req, res) => {
    const patch = asRecord(req.body);
    const invalid = validateWorkspaceSettingsPatch(patch);
    if (invalid) {
      return res.status(400).json(errorMessage(invalid));
    }
    try {
      const result = await updateSettings({
        organizationId: req.organization!.id,
        patch,
      });
      return res.json(result);
    } catch (err) {
      console.error("settings update failed", err);
      return res.status(500).json(errorMessage("Unable to save settings."));
    }
  }),
);

adminResourcesRouter.post(
  "/reservations",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const parsed = parseManualReservationInput(req.body);
    if (!parsed.ok) {
      return res.status(400).json(errorMessage(parsed.message));
    }
    try {
      const result = await createManualReservation({
        organizationId: req.organization!.id,
        booking: parsed.value,
      });
      if (!result.ok) {
        return res.status(result.status).json(errorMessage(result.message));
      }
      return res.status(201).json(result.records);
    } catch (err) {
      console.error("manual reservation creation failed", err);
      return res
        .status(500)
        .json(errorMessage("Unable to create reservation."));
    }
  }),
);

adminResourcesRouter.patch(
  "/reservations/:id",
  requireOrganizationRole("admin"),
  asyncRoute(async (req, res) => {
    const id = String(req.params.id ?? "");
    const patch = asRecord(req.body);
    try {
      const result = await updateReservationStay({
        reservationId: id,
        patch,
        organizationId: req.organization!.id,
      });
      if (!result.ok) {
        return res.status(result.status).json(errorMessage(result.message));
      }
      return res.json({ reservation: result.reservation });
    } catch (err) {
      console.error("reservation update failed", err);
      return res
        .status(500)
        .json(errorMessage("Unable to update reservation."));
    }
  }),
);
