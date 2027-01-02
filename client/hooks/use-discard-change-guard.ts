import { useState } from "react";

export function useDiscardChangeGuard({
  isDirty,
  isSubmitting,
  onClose,
}: {
  isDirty: boolean;
  isSubmitting: boolean;
  onClose: () => void;
}) {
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

  return { requestClose, confirmDiscardOpen, setConfirmDiscardOpen };
}
