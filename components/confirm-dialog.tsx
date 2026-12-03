"use client";

import { useRef, useState } from "react";
import { useDialog } from "@/hooks/use-dialog";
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
  const busy = useRef(false);
  const [error, setError] = useState("");
  const cancel = () => { if (!busy.current) { setError(""); onCancel(); } };
  const dialog = useDialog(open, cancel);

  if (!open) return null;

  async function confirm() {
    if (busy.current) return;
    busy.current = true;
    setError("");
    setSubmitting(true);
    try {
      await onConfirm();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  return <div className={styles.layer} role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-description">
    <button className={styles.backdrop} onClick={cancel} aria-label="확인창 닫기" disabled={submitting} />
    <div ref={dialog} tabIndex={-1} className={styles.dialog}>
      <span className={styles.kicker}>CONFIRM ACTION</span>
      <h2 id="confirm-dialog-title">{title}</h2>
      <p id="confirm-dialog-description">{description}</p>
      {error && <p role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.cancel} onClick={cancel} disabled={submitting}>{cancelLabel}</button>
        <button className={`${styles.confirm} ${danger ? styles.danger : ""}`} onClick={confirm} disabled={submitting}>{submitting ? "처리 중…" : confirmLabel}</button>
      </div>
    </div>
  </div>;
}
