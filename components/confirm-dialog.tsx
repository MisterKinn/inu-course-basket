"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./confirm-dialog.module.css";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
};

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "확인",
  cancelLabel = "취소",
  danger = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onCancel();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onCancel, submitting]);

  if (!open) return null;

  async function confirm() {
    setSubmitting(true);
    try {
      await onConfirm();
    } finally {
      setSubmitting(false);
    }
  }

  return <div className={styles.layer} role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-description">
    <button className={styles.backdrop} onClick={onCancel} aria-label="확인창 닫기" disabled={submitting} />
    <div className={styles.dialog}>
      <span className={styles.kicker}>CONFIRM ACTION</span>
      <h2 id="confirm-dialog-title">{title}</h2>
      <p id="confirm-dialog-description">{description}</p>
      <div className={styles.actions}>
        <button ref={cancelButtonRef} className={styles.cancel} onClick={onCancel} disabled={submitting}>{cancelLabel}</button>
        <button className={`${styles.confirm} ${danger ? styles.danger : ""}`} onClick={confirm} disabled={submitting}>{submitting ? "처리 중…" : confirmLabel}</button>
      </div>
    </div>
  </div>;
}
