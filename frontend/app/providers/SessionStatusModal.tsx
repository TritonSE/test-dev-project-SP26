"use client";

import { useId } from "react";

import styles from "./sessionProvider.module.css";

type SessionStatusModalProps = {
  status: "loading" | "error";
  error?: string;
  onRetry: () => void;
  preview?: boolean;
};

export default function SessionStatusModal({
  status,
  error,
  onRetry,
  preview = false,
}: SessionStatusModalProps) {
  const titleId = useId();

  return (
    <div className={`${styles.overlay} ${preview ? styles.previewOverlay : ""}`}>
      <section
        aria-labelledby={titleId}
        aria-modal={!preview}
        className={styles.dialog}
        role="dialog"
      >
        {status === "loading" ? (
          <div role="status">
            <span aria-hidden="true" className={styles.spinner} />
            <h2 id={titleId}>Loading your session</h2>
          </div>
        ) : (
          <>
            <h2 id={titleId}>Session unavailable</h2>
            <p>{error}</p>
            <button className={styles.retryButton} onClick={onRetry} type="button">
              Try again
            </button>
          </>
        )}
      </section>
    </div>
  );
}
