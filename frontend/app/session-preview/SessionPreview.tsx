"use client";

import { useState } from "react";

import SessionStatusModal from "../providers/SessionStatusModal";

import styles from "./sessionPreview.module.css";

export default function SessionPreview() {
  const [errorStatus, setErrorStatus] = useState<"loading" | "error">("error");

  const retryPreview = () => {
    setErrorStatus("loading");
    window.setTimeout(setErrorStatus, 900, "error");
  };

  return (
    <main className={styles.page}>
      <h1>Session status modal preview</h1>
      <p>These previews use the same modal component displayed by the app.</p>

      <div className={styles.grid}>
        <section className={styles.frame} aria-label="Loading modal preview">
          <div className={styles.mockPage}>
            <div className={styles.mockHeader} />
            <div className={styles.mockContent} />
            <div className={styles.mockContentShort} />
          </div>
          <SessionStatusModal onRetry={retryPreview} preview status="loading" />
        </section>

        <section className={styles.frame} aria-label="Error modal preview">
          <div className={styles.mockPage}>
            <div className={styles.mockHeader} />
            <div className={styles.mockContent} />
            <div className={styles.mockContentShort} />
          </div>
          <SessionStatusModal
            error="We couldn't load your session. Check your connection and try again."
            onRetry={retryPreview}
            preview
            status={errorStatus}
          />
        </section>
      </div>
    </main>
  );
}
