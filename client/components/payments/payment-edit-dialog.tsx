"use client";

import { useAppData } from "@/components/providers/app-data-provider";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { userFacingError } from "@/lib/api-error";
import { useQueryClient } from "@tanstack/react-query";
import { manilaDateOf } from "@/lib/dates";
import type { PaymentLedgerEntry } from "@/controllers/app-data-queries";
import type { Payment } from "@/controllers/domain-types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

const paymentSchema = z
  .object({
    reference: z.string().trim().min(3, "Enter a payment reference."),
    amount: z
      .number({ error: "Enter a payment amount." })
      .min(0, "Amount cannot be negative."),
    method: z.enum(["GCash", "QR Ph"]),
    status: z.enum(["paid", "partial", "pending", "overdue", "refunded"]),
    paidAt: z.string().min(10, "Choose a payment date."),
    refundedAmount: z
      .number({ error: "Enter a refund amount." })
      .min(0, "Refund cannot be negative."),
  })
  .superRefine((values, context) => {
    if (values.refundedAmount > values.amount) {
      context.addIssue({
        code: "custom",
        path: ["refundedAmount"],
        message: "Refund cannot exceed the payment amount.",
      });
    }
  });

type PaymentFormValues = z.infer<typeof paymentSchema>;

function valuesFromPayment(payment: Payment): PaymentFormValues {
  return {
    reference: payment.reference,
    amount: payment.amount,
    method: payment.method,
    status: payment.status,
    paidAt: manilaDateOf(payment.paidAt),
    refundedAmount: payment.refundedAmount,
  };
}

export function PaymentEditDialog({
  entry,
  onClose,
}: {
  entry: PaymentLedgerEntry;
  onClose: () => void;
}) {
  const { updatePayment } = useAppData();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    mode: "onBlur",
    defaultValues: valuesFromPayment(entry.payment),
  });

  useEffect(() => {
    reset(valuesFromPayment(entry.payment));
  }, [entry.payment, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      const originalDate = manilaDateOf(entry.payment.paidAt);
      const resolvedPaidAt =
        values.paidAt === originalDate && entry.payment.paidAt
          ? entry.payment.paidAt
          : `${values.paidAt}T11:00:00.000Z`;
      await updatePayment(entry.payment.id, {
        reference: values.reference,
        amount: values.amount,
        method: values.method,
        status: values.status,
        paidAt: resolvedPaidAt,
        refundedAmount: values.refundedAmount,
      });
      await queryClient.invalidateQueries({
        queryKey: ["admin-list", "payments"],
      });
      toast.success("Payment updated", {
        description: `${values.reference} now shows ${values.status}.`,
      });
      onClose();
    } catch (error) {
      toast.error("Could not save payment", {
        description: userFacingError(error, "Check the form and try again."),
      });
    }
  });

  return (
    <Dialog
      open
      onClose={onClose}
      title="Edit payment"
      titleClassName="font-heading text-xl font-normal"
      headerMeta={
        <span className="text-[11px] text-muted">
          Required fields marked with <span className="text-danger">*</span>
        </span>
      }
      description={`${entry.code} · ${entry.guest?.fullName ?? "Guest"}`}
      size="lg"
      bodyClassName="overflow-y-auto p-0"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => reset(valuesFromPayment(entry.payment))}
            disabled={!isDirty}
          >
            Reset
          </Button>
          <Button
            type="submit"
            form="payment-edit-form"
            size="sm"
            loading={isSubmitting}
            disabled={!isDirty}
          >
            Save payment
          </Button>
        </>
      }
    >
      <form
        id="payment-edit-form"
        onSubmit={onSubmit}
        noValidate
        className="divide-y divide-line"
      >
        <section className="space-y-4 px-5 py-5 sm:px-6">
          <h3 className="font-brand text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
            Payment record
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Reference"
              htmlFor="payment-reference"
              required
              error={errors.reference?.message}
            >
              <Input
                id="payment-reference"
                className="font-mono"
                invalid={Boolean(errors.reference)}
                {...register("reference")}
              />
            </Field>
            <Field label="Booking" htmlFor="payment-booking">
              <Input
                id="payment-booking"
                value={entry.code}
                className="font-mono"
                disabled
                readOnly
              />
            </Field>
            <Field
              label="Method"
              htmlFor="payment-method"
              required
              error={errors.method?.message}
            >
              <Select
                id="payment-method"
                invalid={Boolean(errors.method)}
                {...register("method")}
              >
                <option value="GCash">GCash</option>
                <option value="QR Ph">QR Ph</option>
              </Select>
            </Field>
            <Field
              label="Payment date"
              htmlFor="payment-date"
              required
              error={errors.paidAt?.message}
              hint="Date the payment was received"
            >
              <Input
                id="payment-date"
                type="date"
                invalid={Boolean(errors.paidAt)}
                {...register("paidAt")}
              />
            </Field>
          </div>
        </section>

        <section className="space-y-4 px-5 py-5 sm:px-6">
          <h3 className="font-brand text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
            Amounts &amp; settlement
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Amount"
              htmlFor="payment-amount"
              required
              error={errors.amount?.message}
            >
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-muted">
                  ₱
                </span>
                <Input
                  id="payment-amount"
                  type="number"
                  min={0}
                  step={0.01}
                  className="pl-7 tabular-nums"
                  invalid={Boolean(errors.amount)}
                  {...register("amount", { valueAsNumber: true })}
                />
              </div>
            </Field>
            <Field
              label="Refunded amount"
              htmlFor="payment-refunded"
              error={errors.refundedAmount?.message}
              hint="Set to zero unless the payment was refunded"
            >
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-muted">
                  ₱
                </span>
                <Input
                  id="payment-refunded"
                  type="number"
                  min={0}
                  step={0.01}
                  className="pl-7 tabular-nums"
                  invalid={Boolean(errors.refundedAmount)}
                  {...register("refundedAmount", {
                    setValueAs: (value: unknown) =>
                      value === "" || value === null || value === undefined
                        ? 0
                        : Number(value),
                  })}
                />
              </div>
            </Field>
            <Field
              label="Status"
              htmlFor="payment-status"
              required
              error={errors.status?.message}
              className="sm:col-span-2"
            >
              <Select
                id="payment-status"
                invalid={Boolean(errors.status)}
                {...register("status")}
              >
                <option value="paid">Paid</option>
                <option value="partial">Partial</option>
                <option value="pending">Pending</option>
                <option value="overdue">Overdue</option>
                <option value="refunded">Refunded</option>
              </Select>
            </Field>
          </div>
          <p className="rounded-control border border-line bg-canvas/50 px-3 py-2.5 text-xs leading-5 text-muted">
            Saving a payment recalculates the linked reservation balance in the
            workspace database.
          </p>
        </section>
      </form>
    </Dialog>
  );
}
