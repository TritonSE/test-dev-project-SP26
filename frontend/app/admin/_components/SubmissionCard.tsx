"use client";

import Image from "next/image";
import { useState } from "react";

import { mapSubmissionToOverlayData } from "./overlayData";
import styles from "./submissionHistory.module.css";
import SubmissionPhotoOverlay from "./SubmissionPhotoOverlay";

import type { Member, Submission, Team } from "./SubmissionHistory";

type Props = {
  submission: Submission;
  teams: Team[];
  members: Member[];
  onApprove: (
    submissionId: string,
    allocations: { team: string; points: number }[],
  ) => Promise<void>;
  onReject: (submissionId: string) => Promise<void>;
};

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatDateTime(dateStr: string): string {
  const d = new Date(dateStr);
  const date = d.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" });
  const time = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${date}, ${time}`;
}

function formatSpId(id: string): string {
  return `SP-${id.slice(-4).toUpperCase()}`;
}

function getTeamName(teamId: string, teams: Team[]): string {
  return teams.find((t) => t._id === teamId)?.teamName ?? teamId.slice(-6);
}

function PhotoIcon() {
  return (
    <svg
      className={styles.photoIcon}
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="2" y="5" width="24" height="18" rx="2.5" stroke="#428BCD" strokeWidth="1.5" />
      <circle cx="9" cy="11" r="2.5" fill="#428BCD" />
      <path
        d="M2 20L8.5 13.5L12 17L17 11.5L26 20"
        stroke="#428BCD"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ApprovedIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="8" cy="8" r="7" stroke="#287354" strokeWidth="1.5" />
      <path
        d="M5 8L7 10L11 6"
        stroke="#287354"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function RejectedIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="8" cy="8" r="7" stroke="#B93B3B" strokeWidth="1.5" />
      <path
        d="M5.5 5.5L10.5 10.5M10.5 5.5L5.5 10.5"
        stroke="#B93B3B"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function SubmissionCard({ submission, teams, members, onApprove, onReject }: Props) {
  const isPending = submission.status === "pending";

  const submittedBy = members.find((m) => m._id === submission.member)?.name ?? "—";

  const taggedAttendees = (() => {
    const tags = submission.tags ?? [];
    if (tags.length === 0) return "—";
    const unique = [...new Set(tags.map((t) => t.member))];
    const names = unique.map((id) => members.find((m) => m._id === id)?.name ?? id.slice(-6));
    return names.join(", ");
  })();

  const pvpDisplay = (() => {
    if (submission.pvpHandling === "no") return "No";
    const pts = submission.pvpPoints ?? 0;
    const teamName = submission.pvpTargetTeam ? getTeamName(submission.pvpTargetTeam, teams) : "—";
    return `Yes, ${pts} pt${pts === 1 ? "" : "s"} from PVP to ${teamName}`;
  })();

  const [overlayOpen, setOverlayOpen] = useState(false);
  const overlayData = mapSubmissionToOverlayData(submission, members, teams);

  const [allocations, setAllocations] = useState(
    submission.pointAllocation.map((a) => ({ team: a.team, points: a.points })),
  );
  const [loading, setLoading] = useState(false);

  const totalPoints = allocations.reduce((sum, a) => sum + a.points, 0);

  const handlePointChange = (teamId: string, value: string) => {
    const num = parseInt(value, 10);
    setAllocations((prev) =>
      prev.map((a) => (a.team === teamId ? { ...a, points: Number.isNaN(num) ? 0 : num } : a)),
    );
  };

  const handleApprove = async () => {
    setLoading(true);
    await onApprove(submission._id, allocations);
    setLoading(false);
  };

  const handleReject = async () => {
    setLoading(true);
    await onReject(submission._id);
    setLoading(false);
  };

  const badgeClass =
    submission.status === "pending"
      ? styles.statusBadge_pending
      : submission.status === "approved"
        ? styles.statusBadge_approved
        : styles.statusBadge_rejected;

  const statusLabel = submission.status.charAt(0).toUpperCase() + submission.status.slice(1);

  return (
    <div className={styles.card}>
      {/* Header */}
      <div className={styles.cardHeader}>
        <div className={styles.cardHeaderLeft}>
          <span className={styles.eventName}>{submission.eventName}</span>
          <span className={`${styles.statusBadge} ${badgeClass}`}>{statusLabel}</span>
        </div>
        <span className={styles.cardMeta}>
          {formatSpId(submission._id)} · Submitted {formatDateTime(submission.createdAt)}
        </span>
      </div>

      {/* Body */}
      <div className={styles.cardBody}>
        {/* Left column */}
        <div className={styles.cardLeft}>
          <div className={styles.cardPhotosSection}>
            <span className={styles.photosHeader}>
              Photos · {submission.photoUrls.length} attached
            </span>

            <button
              className={styles.photoBox}
              onClick={() => setOverlayOpen(true)}
              style={{ cursor: submission.photoUrls.length > 0 ? "pointer" : "default" }}
            >
              {submission.photoUrls.length > 0 ? (
                <Image
                  src={submission.photoUrls[0]}
                  alt="photo"
                  width={36}
                  height={36}
                  className={styles.photoThumb}
                  unoptimized
                />
              ) : (
                <PhotoIcon />
              )}
              <div className={styles.photoBoxText}>
                <span className={styles.viewAllLabel}>
                  {submission.photoUrls.length > 0 ? "View all photos" : "No photos attached"}
                </span>
                <span className={styles.photoCountLabel}>
                  {submission.photoUrls.length} attached
                </span>
              </div>
            </button>
            {overlayOpen && (
              <SubmissionPhotoOverlay
                submission={overlayData}
                open={overlayOpen}
                onClose={() => setOverlayOpen(false)}
              />
            )}
          </div>

          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Event date</span>
                <span className={styles.detailValue}>{formatDate(submission.date)}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Submitted by</span>
                <span className={styles.detailValue}>{submittedBy}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>PVP members present?</span>
                <span className={styles.detailValue}>{pvpDisplay}</span>
              </div>
            </div>
            <div className={styles.formGroup}>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Location</span>
                <span className={styles.detailValue}>{submission.location}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Tagged attendees</span>
                <span className={styles.detailValue}>{taggedAttendees}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className={styles.cardRight}>
          <div className={styles.teamsHeader}>
            <span>Hosting teams &amp; allocations</span>
            <span>Points</span>
          </div>

          {allocations.map((alloc) => (
            <div key={alloc.team} className={styles.allocationRow}>
              <span className={styles.teamName}>{getTeamName(alloc.team, teams)}</span>
              {isPending ? (
                <input
                  type="number"
                  min={0}
                  value={alloc.points}
                  onChange={(e) => handlePointChange(alloc.team, e.target.value)}
                  className={styles.pointInput}
                />
              ) : (
                <input
                  type="number"
                  value={alloc.points}
                  disabled
                  readOnly
                  className={styles.pointInputLocked}
                />
              )}
            </div>
          ))}

          <div className={styles.allocationFooter}>
            {isPending ? (
              <span className={styles.adjustHint}>Adjust team points before approving</span>
            ) : (
              <span className={styles.lockedLabel}>Recorded allocation · Locked</span>
            )}
            <span className={styles.pointTotal}>{totalPoints} pts</span>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      {isPending ? (
        <div className={styles.buttonRow}>
          <button
            className={styles.approveBtn}
            onClick={() => void handleApprove()}
            disabled={loading}
          >
            Approve submission
          </button>
          <button
            className={styles.rejectBtn}
            onClick={() => void handleReject()}
            disabled={loading}
          >
            Reject submission
          </button>
        </div>
      ) : (
        <div className={styles.cardFooter}>
          <div className={styles.footerLeft}>
            {submission.status === "approved" ? <ApprovedIcon /> : <RejectedIcon />}
            <span>
              {submission.status === "approved" ? "Approved" : "Rejected"} ·{" "}
              {formatDateTime(submission.updatedAt)}
            </span>
          </div>
          <div className={styles.footerRight}>
            <button disabled className={styles.approveBtn}>
              Approve submission
            </button>
            <button disabled className={styles.rejectBtn}>
              Reject submission
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
