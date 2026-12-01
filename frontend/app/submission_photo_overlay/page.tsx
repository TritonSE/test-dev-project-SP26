"use client";

import { Karla } from "next/font/google";
import { useEffect, useState } from "react";

import {
  formatEventDate,
  loadSubmissionPhotoOverlays,
  sampleSubmissionPhotoOverlay,
} from "../admin/SubmissionPhotoOverlay/overlayData";
import SubmissionPhotoOverlay from "../admin/SubmissionPhotoOverlay/SubmissionPhotoOverlay";

import styles from "./page.module.css";

import type { SubmissionPhotoOverlayData } from "../admin/SubmissionPhotoOverlay/overlayData";

const karla = Karla({
  subsets: ["latin"],
  weight: ["400", "700", "800"],
});

export default function SubmissionPhotoOverlayPage() {
  const [submissions, setSubmissions] = useState<SubmissionPhotoOverlayData[]>([]);
  const [selected, setSelected] = useState<SubmissionPhotoOverlayData | null>(null);
  const [tagsVisible, setTagsVisible] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadSubmissions() {
      try {
        const data = await loadSubmissionPhotoOverlays(controller.signal);
        setSubmissions(data);
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name === "AbortError") {
          return;
        }
        setError(loadError instanceof Error ? loadError.message : "Could not load submissions.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadSubmissions();

    return () => controller.abort();
  }, []);

  return (
    <div className={`${styles.container} ${karla.className}`}>
      <h1 className={styles.title}>Submission photo overlay</h1>
      <p className={styles.description}>
        Preview the admin photo gallery popup. Open the design sample or a real submission, then use
        View all photos.
      </p>

      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={tagsVisible}
          onChange={(event) => setTagsVisible(event.target.checked)}
        />
        Show name tags on photos
      </label>

      {loading && <p className={styles.status}>Loading submissions…</p>}
      {error && (
        <p className={styles.error}>{error} You can still open the design preview below.</p>
      )}
      {!loading && !error && submissions.length === 0 && (
        <p className={styles.status}>
          No submissions yet. Use the design preview to check the photo viewer.
        </p>
      )}

      <ul className={styles.list}>
        {submissions.map((submission) => (
          <li className={styles.row} key={submission.id}>
            <div className={styles.rowInfo}>
              <h2 className={styles.rowTitle}>{submission.eventName}</h2>
              <p className={styles.rowMeta}>
                {formatEventDate(submission.date)}
                {submission.location ? ` · ${submission.location}` : ""}
                {` · ${submission.photoUrls.length} attached`}
              </p>
            </div>
            <button
              className={styles.viewButton}
              type="button"
              onClick={() => setSelected(submission)}
            >
              View all photos
            </button>
          </li>
        ))}
        <li className={styles.row}>
          <div className={styles.rowInfo}>
            <h2 className={styles.rowTitle}>{sampleSubmissionPhotoOverlay.eventName}</h2>
            <p className={styles.rowMeta}>Design preview · sample tags and placeholder photos</p>
          </div>
          <button
            className={styles.previewButton}
            type="button"
            onClick={() => setSelected(sampleSubmissionPhotoOverlay)}
          >
            View all photos
          </button>
        </li>
      </ul>

      {selected && (
        <SubmissionPhotoOverlay
          submission={selected}
          open
          tagsVisible={tagsVisible}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
