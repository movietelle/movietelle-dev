import { bookingId } from "../lib/ids.js";
import { asRecord } from "../lib/unknown.js";
import {
  deletePropertyInOrganization,
  deleteRoomInOrganization,
  deleteRoomTypeInOrganization,
  persistPaymentUpdate,
  selectPaymentPayloadInOrganization,
  selectPaymentsForReservation,
  selectPropertyPayload,
  selectReservationPayloadInOrganization,
  selectSettingsPayload,
  upsertGuestRow,
  upsertPropertyRow,
  upsertRoomRow,
  upsertRoomTypeRow,
  upsertSettingsRow,
  upsertTaskRow,
} from "../repositories/admin-resources.js";
import {
  findRoomReadyBlocker,
  transitionTaskStatus,
} from "../housekeeping/turnover-service.js";
import { createManualReservationInOrganization } from "./create-manual-reservation.js";
import { persistReservationStayUpdate } from "./reservation-stay-patch.js";
import { paymentSummary } from "./payment-summary.js";
import { mergeWorkspaceSettings } from "../settings/workspace-defaults.js";
import {
  createRoomBlockInOrganization,
  deleteRoomBlockInOrganization,
  guestIsWritableInOrganization,
  paymentBelongsToOrganization,
  reservationBelongsToOrganization,
  roomBelongsToOrganization,
} from "../tenancy/resource-ownership.js";
import { mergePaymentPatch } from "../tenancy/payment-patch.js";
import { preservePropertyListingFields } from "../tenancy/listing-status.js";

export type ServiceFailure = {
  ok: false;
  status: number;
  message: string;
};

export function createRoomBlock(input: {
  organizationId: string;
  roomId: string;
  from: string;
  to: string;
  reason: string;
}) {
  return createRoomBlockInOrganization({
    roomId: input.roomId,
    organizationId: input.organizationId,
    from: input.from,
    to: input.to,
    reason: input.reason,
  });
}

export function deleteRoomBlock(input: {
  organizationId: string;
  roomId: string;
  blockId: string;
}) {
  return deleteRoomBlockInOrganization({
    blockId: input.blockId,
    roomId: input.roomId,
    organizationId: input.organizationId,
  });
}

export async function upsertGuest(input: {
  organizationId: string;
  id: string;
  guest: Record<string, unknown>;
}) {
  const { organizationId, id, guest } = input;
  if (!(await guestIsWritableInOrganization(id, organizationId))) {
    return null;
  }
  const payload = { ...guest, id };
  const saved = await upsertGuestRow({ id, organizationId, payload });
  return saved ? { guest: payload } : null;
}

export async function upsertProperty(input: {
  organizationId: string;
  id: string;
  property: Record<string, unknown>;
}) {
  const { organizationId, id, property } = input;
  const existingPayload = await selectPropertyPayload({ id, organizationId });
  const payload = preservePropertyListingFields(
    { ...property, id },
    existingPayload,
  );
  const saved = await upsertPropertyRow({ id, organizationId, payload });
  return saved ? { property: payload } : null;
}

export function deleteProperty(input: {
  organizationId: string;
  propertyId: string;
}) {
  return deletePropertyInOrganization({
    propertyId: input.propertyId,
    organizationId: input.organizationId,
  });
}

export function upsertRoomType(input: {
  organizationId: string;
  id: string;
  propertyId: string;
  payload: Record<string, unknown>;
}) {
  return upsertRoomTypeRow({
    id: input.id,
    propertyId: input.propertyId,
    organizationId: input.organizationId,
    payload: input.payload,
  });
}

export function deleteRoomType(input: {
  organizationId: string;
  roomTypeId: string;
}) {
  return deleteRoomTypeInOrganization({
    roomTypeId: input.roomTypeId,
    organizationId: input.organizationId,
  });
}

export async function upsertRoom(input: {
  organizationId: string;
  id: string;
  propertyId: string;
  room: Record<string, unknown>;
  payload: Record<string, unknown>;
}) {
  const { organizationId, id, propertyId, room, payload } = input;
  if (room.status === "ready") {
    const blocker = await findRoomReadyBlocker(id, organizationId);
    if (blocker) {
      return { ok: false as const, status: 409, message: blocker };
    }
  }
  const saved = await upsertRoomRow({
    id,
    propertyId,
    roomTypeId: room.roomTypeId,
    organizationId,
    payload,
  });
  if (!saved) {
    return {
      ok: false as const,
      status: 400,
      message: "Choose a valid room type for this property.",
    };
  }
  return { ok: true as const, room: payload };
}

export function deleteRoom(input: { organizationId: string; roomId: string }) {
  return deleteRoomInOrganization({
    roomId: input.roomId,
    organizationId: input.organizationId,
  });
}

export async function createPayment(input: {
  organizationId: string;
  reservationId: string;
  amount: number;
  method: string;
  status: string;
  paidAt: string;
  reference?: string;
}): Promise<
  | { ok: true; payment: unknown; reservation: unknown; transaction: unknown }
  | ServiceFailure
> {
  const {
    organizationId,
    reservationId,
    amount,
    method,
    status,
    paidAt,
    reference,
  } = input;
  const inOrg = await reservationBelongsToOrganization(
    reservationId,
    organizationId,
  );
  if (!inOrg) {
    return {
      ok: false,
      status: 404,
      message: "Reservation not found in this host workspace.",
    };
  }
  const found = await selectReservationPayloadInOrganization(
    reservationId,
    organizationId,
  );
  if (!found) {
    return {
      ok: false,
      status: 404,
      message: "Reservation not found in this host workspace.",
    };
  }
  const paymentId = bookingId("pay");
  const paymentReference =
    reference || `DESK-${paymentId.slice(-6).toUpperCase()}`;
  const payment = {
    id: paymentId,
    reservationId,
    amount,
    method,
    status,
    paidAt,
    reference: paymentReference,
    refundedAmount: 0,
  };
  const total = Number(found.totalAmount ?? 0);
  const existingPayments = await selectPaymentsForReservation(reservationId);
  const reservationPayments = [...existingPayments, payment];
  const summary = paymentSummary(total, reservationPayments, status);
  const reservation = {
    ...asRecord(found),
    paymentStatus: summary.paymentStatus,
    balance: summary.balance,
  };
  const transaction =
    status === "paid" || status === "partial"
      ? {
          id: bookingId("txn"),
          attemptId: null,
          reservationId,
          kind: "charge",
          state: "SUCCEEDED",
          amount,
          method,
          reference: paymentReference,
          createdAt: paidAt,
          note: "Payment recorded from the admin desk.",
        }
      : null;
  await persistPaymentUpdate({
    paymentId,
    reservationId,
    payment,
    reservation,
    transaction,
    organizationId,
  });
  return { ok: true, payment, reservation, transaction };
}

export async function updatePayment(input: {
  organizationId: string;
  id: string;
  patch: Record<string, unknown>;
}): Promise<
  | {
      ok: true;
      payment: unknown;
      reservation: unknown | null;
      transaction: unknown;
    }
  | ServiceFailure
> {
  const { organizationId, id, patch } = input;
  if (!(await paymentBelongsToOrganization(id, organizationId))) {
    return { ok: false, status: 404, message: "Payment not found." };
  }
  const current = await selectPaymentPayloadInOrganization(id, organizationId);
  if (!current) {
    return { ok: false, status: 404, message: "Payment not found." };
  }
  const merged = mergePaymentPatch(asRecord(current), patch);
  if (!merged.ok) {
    return { ok: false, status: 400, message: merged.message };
  }
  const payment = merged.payment;
  const reservationId = payment.reservationId;
  let reservation: Record<string, unknown> | null = null;
  if (typeof reservationId === "string") {
    const inOrg = await reservationBelongsToOrganization(
      reservationId,
      organizationId,
    );
    if (!inOrg) {
      return {
        ok: false,
        status: 404,
        message: "Payment reservation not found.",
      };
    }
    const found = await selectReservationPayloadInOrganization(
      reservationId,
      organizationId,
    );
    if (found) {
      const total = Number(found.totalAmount ?? 0);
      const existingPayments =
        await selectPaymentsForReservation(reservationId);
      const reservationPayments = existingPayments.map((item) =>
        item.id === id ? payment : item,
      );
      const summary = paymentSummary(
        total,
        reservationPayments,
        String(payment.status ?? "pending"),
      );
      reservation = {
        ...asRecord(found),
        paymentStatus: summary.paymentStatus,
        balance: summary.balance,
      };
    }
  }
  const previousRefund = Number(current.refundedAmount ?? 0);
  const nextRefund = Number(payment.refundedAmount ?? 0);
  const refundDelta = Math.max(0, nextRefund - previousRefund);
  const transaction =
    refundDelta > 0
      ? {
          id: bookingId("txn"),
          attemptId: null,
          reservationId:
            typeof reservationId === "string" ? reservationId : null,
          kind: "refund",
          state: "SUCCEEDED",
          amount: refundDelta,
          method: String(payment.method ?? "Cash"),
          reference: `RF-${String(payment.reference ?? id.slice(-6))}`,
          createdAt: new Date().toISOString(),
          note: "Refund recorded from the payments ledger.",
        }
      : null;
  await persistPaymentUpdate({
    paymentId: id,
    reservationId,
    payment,
    reservation,
    transaction,
    organizationId,
  });
  return { ok: true, payment, reservation, transaction };
}

export async function createTask(input: {
  organizationId: string;
  roomId: string;
  title: string;
  type: string;
  assignee?: string;
  dueAt?: string;
}) {
  const { organizationId, roomId, title, type, assignee, dueAt } = input;
  if (!(await roomBelongsToOrganization(roomId, organizationId))) {
    return {
      ok: false as const,
      status: 404,
      message: "Room not found in this host workspace.",
    };
  }
  const task = {
    id: bookingId("tsk"),
    title,
    type,
    status: "pending",
    assignee,
    roomId,
    dueAt,
  };
  await upsertTaskRow({ id: task.id, payload: task });
  return { ok: true as const, task };
}

export function updateTaskStatus(
  input: Parameters<typeof transitionTaskStatus>[0],
) {
  return transitionTaskStatus(input);
}

export async function updateSettings(input: {
  organizationId: string;
  patch: Record<string, unknown>;
}) {
  const { organizationId, patch } = input;
  const currentSettings = await selectSettingsPayload(organizationId);
  const mergedSettings = mergeWorkspaceSettings({
    ...currentSettings,
    ...patch,
  });
  await upsertSettingsRow({ organizationId, settings: mergedSettings });
  return { settings: mergedSettings };
}

export function createManualReservation(
  input: Parameters<typeof createManualReservationInOrganization>[0],
) {
  return createManualReservationInOrganization(input);
}

export function updateReservationStay(
  input: Parameters<typeof persistReservationStayUpdate>[0],
) {
  return persistReservationStayUpdate(input);
}
