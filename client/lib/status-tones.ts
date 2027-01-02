export function publicationTone(
  status: string,
): "neutral" | "primary" | "success" | "danger" {
  if (status === "approved") {
    return "success";
  }
  if (status === "pending") {
    return "primary";
  }
  if (status === "rejected") {
    return "danger";
  }
  return "neutral";
}

export function paymentTextTone(status: string): string {
  switch (status) {
    case "partial":
    case "pending":
      return "text-warning";
    case "overdue":
      return "text-danger";
    case "refunded":
      return "text-muted";
    default:
      return "text-ink";
  }
}

export function registrationTextTone(status: string): string {
  switch (status) {
    case "under_review":
      return "text-warning";
    case "submitted":
      return "text-primary";
    case "not_started":
    case "in_progress":
      return "text-muted";
    default:
      return "text-ink";
  }
}
