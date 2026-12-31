"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

import styles from "../history.module.css";

import HistoryRankChangePopup from "./HistoryRankChangePopup";
import HistorySocialPopup from "./HistorySocialPopup";
import HistoryWeeklyRankingPopup from "./HistoryWeeklyRankingPopup";

import type { PhotoTag } from "./HistoryPhotoTags";

type Submission = {
  _id: string;
  eventName: string;
  date: string;
  reviewedAt: string | null;
  status: "pending" | "approved" | "rejected";
  pvpHandling: "yes" | "no";
  photoUrls?: string[];
  pointAllocation: { team: string; points: number }[]; // team is a team ID
  tags: { photoIndex: number; member: string; x: number; y: number }[]; // member is a member ID
};

// What GET /api/rankings returns (see backend/src/models/Rankings.ts)
type Ranking = {
  _id: string;
  message: string;
  createdAt: string;
  rankings: string[]; // team IDs, from 1st place to last
  submission: Submission | null;
};

// What GET /api/teams returns (see backend/src/models/Team.ts)
type Team = {
  _id: string;
  teamName: string;
  points: number;
  isPVP: boolean;
};

// What GET /api/members returns (only the fields used here)
type Member = {
  _id: string;
  name: string;
};

// One item in the feed: a social alert or a ranking alert
type Alert =
  | { type: "social"; id: string; date: Date; submission: Submission }
  | {
      type: "ranking";
      id: string;
      date: Date;
      message: string;
      rankings: string[];
      submission: Submission | null;
    };

// Track which popup is open, and the data it needs
type OpenPopup =
  | { type: "social"; submission: Submission }
  | { type: "weeklyRanking"; weekRange: string; teamIds: string[] }
  | { type: "rankChange"; submission: Submission | null }
  | null;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const SOCIAL_ICON_SIZE = 20;
const RANKING_ICON_SIZE = 30;

// Splits "TEST is now in 1st Place!" into ["TEST", " is now in ", "1st", " Place!"]
const PLACEMENT_PATTERN = /^(.+?)( is now (?:in )?)(\d+(?:st|nd|rd|th))(.*)$/i;

// Sunday 00:00 of the week the date is in (weeks run Sunday-Saturday)
function startOfWeek(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay());
  return d;
}

// Format day and month as "19 Apr"
function formatDayMonth(date: Date) {
  return `${date.getDate()} ${date.toLocaleString("en-US", { month: "short" })}`;
}

// Format month and day as "04/25"
function formatMonthDay(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}/${day}`;
}

// Use reviewedAt (local time). If missing, use date as written, without time zone conversion.
function getReviewDate(submission: Submission) {
  if (submission.reviewedAt) return new Date(submission.reviewedAt);

  const [year, month, day] = submission.date.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day);
}

// When pvpHandling is no, nobody gets the PVP team's points, so they don't count
function getTotalPoints(submission: Submission, pvpTeamId?: string) {
  return submission.pointAllocation
    .filter((p) => !(submission.pvpHandling === "no" && p.team === pvpTeamId))
    .reduce((sum, p) => sum + p.points, 0);
}

// Turn a submission's tags into member names for the photo popups
function getPhotoTags(submission: Submission, members: Member[]): PhotoTag[] {
  return submission.tags.map((tag) => ({
    memberId: tag.member,
    name: members.find((member) => member._id === tag.member)?.name ?? "Unknown member",
    photoIndex: tag.photoIndex,
    x: tag.x,
    y: tag.y,
  }));
}

// Turn a ranking's team IDs into names, in the same order, for the weekly ranking popup
function getStandings(teamIds: string[], teams: Team[]) {
  return teamIds.map((id) => ({
    id,
    name: teams.find((team) => team._id === id)?.teamName ?? "Unknown team",
  }));
}

export default function HistoryTab() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [rankings, setRankings] = useState<Ranking[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [openPopup, setOpenPopup] = useState<OpenPopup>(null);

  useEffect(() => {
    async function loadHistory() {
      try {
        const [submissionsRes, rankingsRes, teamsRes, membersRes] = await Promise.all([
          fetch("/api/submissions"),
          fetch("/api/rankings"),
          fetch("/api/teams"),
          fetch("/api/members"),
        ]);
        if (!submissionsRes.ok || !rankingsRes.ok || !teamsRes.ok || !membersRes.ok) {
          throw new Error("Failed to fetch history");
        }
        setSubmissions((await submissionsRes.json()) as Submission[]);
        setRankings((await rankingsRes.json()) as Ranking[]);
        setTeams((await teamsRes.json()) as Team[]);
        setMembers((await membersRes.json()) as Member[]);
      } catch (error) {
        console.error("Error fetching history:", error);
      }
    }

    void loadHistory();

    // Check for new alerts every 30 seconds. The old feed stays on screen
    // while loading, so new alerts just appear without the page flashing.
    const interval = setInterval(() => void loadHistory(), 30000);
    return () => clearInterval(interval);
  }, []);

  const approvedSubmissions = submissions.filter((s) => s.status === "approved");
  const pvpTeamId = teams.find((team) => team.isPVP)?._id;

  // Put social alerts and ranking alerts into one list, newest first
  const alerts: Alert[] = [
    ...approvedSubmissions.map((s): Alert => ({
      type: "social",
      id: s._id,
      date: getReviewDate(s),
      submission: s,
    })),
    ...rankings.map((r): Alert => ({
      type: "ranking",
      id: r._id,
      date: new Date(r.createdAt),
      message: r.message,
      rankings: r.rankings,
      submission: r.submission,
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  // Group the alerts by week
  const weeks: { start: Date; alerts: Alert[] }[] = [];
  for (const alert of alerts) {
    const start = startOfWeek(alert.date);
    const lastWeek = weeks[weeks.length - 1];

    if (lastWeek && lastWeek.start.getTime() === start.getTime()) {
      lastWeek.alerts.push(alert);
    } else {
      weeks.push({ start, alerts: [alert] });
    }
  }

  // Numbers for the "This Month" card
  const now = new Date();
  const socialsThisMonth = approvedSubmissions.filter((s) => {
    const date = getReviewDate(s);
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  });
  const pointsThisMonth = socialsThisMonth.reduce(
    (sum, s) => sum + getTotalPoints(s, pvpTeamId),
    0,
  );

  const thisWeekStart = startOfWeek(now).getTime();

  return (
    <div className={styles.history}>
      <div className={styles.card}>
        <h2 className={styles.monthTitle}>This Month</h2>

        <div className={styles.monthStats}>
          <div className={styles.monthStat}>
            <span className={styles.monthNumber}>+{socialsThisMonth.length}</span>
            <span className={styles.monthLabel}>New Socials</span>
          </div>

          <div className={styles.monthStat}>
            <span className={`${styles.monthNumber} ${styles.monthPoints}`}>
              +{pointsThisMonth}
            </span>
            <span className={styles.monthLabel}>Social Points</span>
          </div>
        </div>
      </div>

      <div className={styles.card}>
        {weeks.length === 0 && <p className={styles.emptyText}>No history yet.</p>}

        {weeks.map((week) => {
          const end = new Date(week.start);
          end.setDate(end.getDate() + 6);
          const range = `${formatDayMonth(week.start)}-${formatDayMonth(end)}`;

          const weeksAgo = Math.round((thisWeekStart - week.start.getTime()) / WEEK_MS);
          const title = weeksAgo === 0 ? "This Week" : weeksAgo === 1 ? "Last Week" : range;
          // Alerts are newest first, so this is the last ranking of the week
          const latestRanking = week.alerts.find((alert) => alert.type === "ranking");

          return (
            <div key={week.start.getTime()} className={styles.week}>
              <div className={styles.weekHeader}>
                <h2 className={styles.weekTitle}>{title}</h2>
                {title !== range && <span className={styles.weekRange}>{range}</span>}
              </div>
              {/* If there was a ranking alert this week, show a button to view the weekly ranking
              popup */}
              {latestRanking?.type === "ranking" && (
                <button
                  type="button"
                  className={`${styles.alert} ${styles.clickable}`}
                  onClick={() =>
                    setOpenPopup({
                      type: "weeklyRanking",
                      weekRange: range,
                      teamIds: latestRanking.rankings,
                    })
                  }
                >
                  <span className={styles.alertIcon}>
                    <Image
                      src="/week-ranking-icon.svg"
                      alt=""
                      width={RANKING_ICON_SIZE}
                      height={RANKING_ICON_SIZE}
                    />
                  </span>

                  <span className={styles.alertText}>View this week&apos;s rankings!</span>
                </button>
              )}
              {week.alerts.map((alert) => {
                if (alert.type === "social") {
                  return (
                    <button
                      key={alert.id}
                      type="button"
                      className={`${styles.alert} ${styles.clickable}`}
                      onClick={() => setOpenPopup({ type: "social", submission: alert.submission })}
                    >
                      <span className={`${styles.alertIcon} ${styles.socialIcon}`}>
                        <Image
                          src="/social-icon.svg"
                          alt=""
                          width={SOCIAL_ICON_SIZE}
                          height={SOCIAL_ICON_SIZE}
                        />
                      </span>

                      <span className={styles.alertText}>
                        <strong>New Social Alert:</strong>
                        <br />
                        {alert.submission.eventName}.
                        <br />+{getTotalPoints(alert.submission, pvpTeamId)} points.
                      </span>

                      <span className={styles.alertDate}>{formatMonthDay(alert.date)}</span>
                    </button>
                  );
                }

                const match = PLACEMENT_PATTERN.exec(alert.message);

                // "Team X is now in 3rd place!" opens the rank change popup
                return (
                  <button
                    key={alert.id}
                    type="button"
                    className={`${styles.alert} ${styles.clickable}`}
                    onClick={() =>
                      setOpenPopup({ type: "rankChange", submission: alert.submission })
                    }
                  >
                    <span className={styles.alertIcon}>
                      <Image
                        src="/trophy-icon.svg"
                        alt=""
                        width={RANKING_ICON_SIZE}
                        height={RANKING_ICON_SIZE}
                      />
                    </span>

                    <span className={styles.alertText}>
                      {match ? (
                        <>
                          <strong>{match[1]}</strong>
                          {match[2]}
                          <strong>{match[3]}</strong>
                          {match[4]}
                        </>
                      ) : (
                        alert.message
                      )}
                    </span>

                    <span className={styles.alertDate}>{formatMonthDay(alert.date)}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {openPopup?.type === "social" && (
        <HistorySocialPopup
          eventName={openPopup.submission.eventName}
          photoUrls={openPopup.submission.photoUrls ?? []}
          tags={getPhotoTags(openPopup.submission, members)}
          onClose={() => setOpenPopup(null)}
        />
      )}

      {openPopup?.type === "weeklyRanking" && (
        <HistoryWeeklyRankingPopup
          weekRange={openPopup.weekRange}
          standings={getStandings(openPopup.teamIds, teams)}
          onClose={() => setOpenPopup(null)}
        />
      )}

      {openPopup?.type === "rankChange" && (
        <HistoryRankChangePopup
          eventName={openPopup.submission?.eventName}
          points={openPopup.submission ? getTotalPoints(openPopup.submission, pvpTeamId) : 0}
          photoUrls={openPopup.submission?.photoUrls ?? []}
          tags={openPopup.submission ? getPhotoTags(openPopup.submission, members) : []}
          onClose={() => setOpenPopup(null)}
        />
      )}
    </div>
  );
}
