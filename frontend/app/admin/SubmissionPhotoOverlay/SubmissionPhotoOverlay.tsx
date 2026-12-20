"use client";

import { Karla } from "next/font/google";
import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { formatEventDate } from "./overlayData";
import styles from "./SubmissionPhotoOverlay.module.css";

import type { SubmissionPhotoOverlayData, SubmissionPhotoTag } from "./overlayData";
import type { RefObject } from "react";

const karla = Karla({
  subsets: ["latin"],
  weight: ["400", "700", "800"],
});

type Props = {
  submission: SubmissionPhotoOverlayData;
  /** When omitted, the overlay is shown. Pass false to hide it without unmounting helpers. */
  open?: boolean;
  onClose: () => void;
  /**
   * When true (default), name tags are drawn on the photos at their x/y positions
   * (Figma "Photo gallery dialog / Tag visibility", Tags=Visible).
   * When false, photos are shown without overlays (the default overlay frame).
   */
  tagsVisible?: boolean;
};

type ScrollProgress = {
  width: number;
  left: number;
};

const hasTagPosition = (
  tag: SubmissionPhotoTag,
): tag is SubmissionPhotoTag & { x: number; y: number } =>
  typeof tag.x === "number" && typeof tag.y === "number";

function useScrollProgress(ref: RefObject<HTMLElement | null>, itemCount: number): ScrollProgress {
  const [progress, setProgress] = useState<ScrollProgress>({ width: 100, left: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return undefined;
    }

    const update = () => {
      const maxScroll = element.scrollWidth - element.clientWidth;
      if (maxScroll <= 0) {
        setProgress({ width: 100, left: 0 });
        return;
      }

      setProgress({
        width: (element.clientWidth / element.scrollWidth) * 100,
        left: (element.scrollLeft / element.scrollWidth) * 100,
      });
    };

    update();
    element.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(element);

    return () => {
      element.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [itemCount, ref]);

  return progress;
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M5.3328 15.834L4.166 14.6672L8.8332 10L4.166 5.3328L5.3328 4.166L10 8.8332L14.6672 4.166L15.834 5.3328L11.1668 10L15.834 14.6672L14.6672 15.834L10 11.1668L5.3328 15.834Z"
        fill="#0C2B35"
      />
    </svg>
  );
}

function TagPointer() {
  return (
    <svg
      aria-hidden="true"
      width="10.3926"
      height="9"
      viewBox="0 0 10.3926 9"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M10.3926 9H0L5.19629 0L10.3926 9Z" fill="#606060" />
    </svg>
  );
}

export default function SubmissionPhotoOverlay({
  submission,
  open = true,
  onClose,
  tagsVisible = true,
}: Props) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const photoScrollerRef = useRef<HTMLDivElement>(null);
  const photoProgress = useScrollProgress(photoScrollerRef, submission.photoUrls.length);

  const attendees = useMemo(() => {
    const unique: Array<{ member: string; memberName: string }> = [];
    const seen = new Set<string>();

    for (const tag of submission.tags) {
      if (seen.has(tag.member)) {
        continue;
      }
      seen.add(tag.member);
      unique.push({ member: tag.member, memberName: tag.memberName });
    }

    return unique;
  }, [submission.tags]);

  const submittedBy = submission.submittedByTeam
    ? `${submission.submittedByName} · ${submission.submittedByTeam}`
    : submission.submittedByName;

  const photoCount = submission.photoUrls.length;
  const photoCountLabel = `${photoCount} attached`;

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    closeButtonRef.current?.focus();
    return undefined;
  }, [open]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={`${styles.panel} ${karla.className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.header}>
          <div className={styles.headerText}>
            <div className={styles.labelRow}>
              <span className={styles.sectionLabel}>Submitted photos</span>
              <span className={styles.countPill}>{photoCountLabel}</span>
            </div>
            <h2 className={styles.title} id={titleId}>
              {submission.eventName}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            className={styles.closeButton}
            type="button"
            onClick={onClose}
          >
            Close
            <CloseIcon />
          </button>
        </div>

        <div className={styles.metaStrip}>
          <div className={styles.metaDate}>
            <span className={styles.metaLabel}>Event date</span>
            <span className={styles.metaValue}>{formatEventDate(submission.date)}</span>
          </div>
          <div className={styles.metaLocation}>
            <span className={styles.metaLabel}>Location</span>
            <span className={styles.metaValue}>{submission.location}</span>
          </div>
          <div className={styles.metaSubmitter}>
            <span className={styles.metaLabel}>Submitted by</span>
            <span className={styles.metaValue}>{submittedBy}</span>
          </div>
        </div>

        <div className={styles.photoSection}>
          <div
            ref={photoScrollerRef}
            className={styles.photoScroller}
            aria-label="Submission photos"
          >
            {photoCount === 0 && (
              <article className={styles.photoCard}>
                <div className={styles.photoFrame}>
                  <div className={styles.photoPlaceholder}>No photos attached</div>
                </div>
              </article>
            )}
            {submission.photoUrls.map((url, photoIndex) => (
              <article className={styles.photoCard} key={`${photoIndex}-${url}`}>
                <div className={styles.photoFrame}>
                  {url ? (
                    <Image
                      src={url}
                      alt={`Photo ${photoIndex + 1} of ${photoCount}`}
                      fill
                      sizes="363px"
                      className={styles.photo}
                      unoptimized
                      draggable={false}
                    />
                  ) : (
                    <div className={styles.photoPlaceholder}>Photo unavailable</div>
                  )}
                  {tagsVisible &&
                    submission.tags
                      .filter((tag) => tag.photoIndex === photoIndex && hasTagPosition(tag))
                      .map((tag) => (
                        <span
                          className={styles.photoTag}
                          key={`${tag.member}-${tag.photoIndex}-${tag.x}-${tag.y}`}
                          style={{ left: `${tag.x}%`, top: `${tag.y}%` }}
                        >
                          <TagPointer />
                          <span className={styles.photoTagLabel}>{tag.memberName}</span>
                        </span>
                      ))}
                </div>
                <div className={styles.photoCaption}>
                  <span className={styles.photoTitle}>Photo {photoIndex + 1}</span>
                  <span className={styles.photoCount}>
                    {photoIndex + 1} of {photoCount}
                  </span>
                </div>
              </article>
            ))}
          </div>
          <div className={styles.progressTrack} aria-hidden="true">
            <div
              className={styles.progressThumb}
              style={{ width: `${photoProgress.width}%`, left: `${photoProgress.left}%` }}
            />
          </div>
        </div>

        <div className={styles.attendeesRow}>
          <span className={styles.attendeesLabel}>Tagged attendees</span>
          {attendees.length === 0 ? (
            <span className={styles.attendeesEmpty}>No attendees tagged</span>
          ) : (
            <div className={styles.attendeeScroller} aria-label="Tagged attendees">
              {attendees.map((attendee) => (
                <span className={styles.attendeePill} key={attendee.member}>
                  {attendee.memberName}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
