"use client";

import { useEffect, useRef, useState } from "react";

import SubmissionCard from "./SubmissionCard";
import styles from "./submissionHistory.module.css";

export type Submission = {
  _id: string;
  photoKeys: string[];
  photoUrls: string[];
  eventName: string;
  date: string;
  location: string;
  pointAllocation: { team: string; points: number }[];
  tags: { photoIndex: number; member: string; x: number; y: number }[];
  pvpHandling: "yes" | "no";
  pvpTargetTeam?: string;
  pvpPoints?: number;
  status: "pending" | "approved" | "rejected";
  member: string;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Team = {
  _id: string;
  teamName: string;
  points: number;
  avatarKey?: string;
};

export type Member = {
  _id: string;
  name: string;
  team: string;
  role: string;
  isPVP: boolean;
  photoKey?: string | null;
};

type FilterTab = "all" | "pending" | "approved" | "rejected";

const ITEMS_PER_PAGE = 10;

export default function SubmissionHistory() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const justNavigatedRef = useRef(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [subRes, teamRes, memberRes] = await Promise.all([
          fetch("/api/submissions"),
          fetch("/api/teams"),
          fetch("/api/members"),
        ]);
        const subData = (await subRes.json()) as Submission[];
        const teamData = (await teamRes.json()) as Team[];
        const memberData = (await memberRes.json()) as Member[];
        setSubmissions(subData);
        setTeams(teamData);
        setMembers(memberData);
      } catch (err) {
        console.error("Failed to fetch data", err);
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, []);

  const toOrdinal = (n: number): string => {
    if (n === 1) return "1st";
    if (n === 2) return "2nd";
    if (n === 3) return "3rd";
    return `${n}th`;
  };

  const handleApprove = async (
    submissionId: string,
    adjustedAllocations: { team: string; points: number }[],
  ) => {
    // Capture the ranking order before applying new points; tie-break by name for stability
    const sortedBefore = [...teams]
      .sort((a, b) => b.points - a.points || a.teamName.localeCompare(b.teamName))
      .map((t) => t._id);

    await fetch(`/api/submissions/${submissionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "approved",
        pointAllocation: adjustedAllocations,
        reviewedAt: new Date().toISOString(),
      }),
    });

    const updatedTeams = teams.map((t) => ({ ...t }));
    const teamsToUpdate: { id: string; newPoints: number }[] = [];
    for (const alloc of adjustedAllocations) {
      const team = updatedTeams.find((t) => t._id === alloc.team);
      if (team) {
        team.points += alloc.points;
        teamsToUpdate.push({ id: team._id, newPoints: team.points });
      }
    }
    await Promise.all(
      teamsToUpdate.map(async ({ id, newPoints }) =>
        fetch(`/api/teams/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ points: newPoints }),
        }),
      ),
    );

    const sortedAfter = [...updatedTeams].sort(
      (a, b) => b.points - a.points || a.teamName.localeCompare(b.teamName),
    );
    const newRankingOrder = sortedAfter.map((t) => t._id);

    // Find the team that moved up to the highest new position across all positions
    const oldPositionById = new Map(sortedBefore.map((id, i) => [id, i]));
    let bestMovedTeam: (typeof sortedAfter)[0] | null = null;
    let bestMovedNewIndex = sortedAfter.length;
    for (let i = 0; i < sortedAfter.length; i++) {
      const team = sortedAfter[i];
      const oldPos = oldPositionById.get(team._id) ?? i;
      if (i < oldPos && i < bestMovedNewIndex) {
        bestMovedNewIndex = i;
        bestMovedTeam = team;
      }
    }

    const rankingsRes = await fetch("/api/rankings");
    const existingRankings = (await rankingsRes.json()) as Array<{
      _id: string;
      rankings: string[];
      createdAt: string;
    }>;

    let shouldCreate: boolean;
    if (existingRankings.length === 0) {
      shouldCreate = true;
    } else {
      const now = Date.now();
      const closest = existingRankings.reduce((best, r) =>
        Math.abs(new Date(r.createdAt).getTime() - now) <
        Math.abs(new Date(best.createdAt).getTime() - now)
          ? r
          : best,
      );
      const isSame =
        closest.rankings.length === newRankingOrder.length &&
        closest.rankings.every((id, i) => id.toString() === newRankingOrder[i]);
      shouldCreate = !isSame;
    }

    if (shouldCreate) {
      const featuredTeam = bestMovedTeam ?? sortedAfter[0];
      const featuredIndex = bestMovedTeam !== null ? bestMovedNewIndex : 0;
      await fetch("/api/rankings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `${featuredTeam.teamName} is now in ${toOrdinal(featuredIndex + 1)} place!`,
          rankings: newRankingOrder,
          source: "submission",
          submission: submissionId,
        }),
      });
    }

    const now = new Date().toISOString();
    setSubmissions((prev) =>
      prev.map((s) =>
        s._id === submissionId
          ? {
              ...s,
              status: "approved",
              pointAllocation: adjustedAllocations,
              reviewedAt: now,
              updatedAt: now,
            }
          : s,
      ),
    );
    setTeams(updatedTeams);
  };

  const handleReject = async (submissionId: string) => {
    const now = new Date().toISOString();
    await fetch(`/api/submissions/${submissionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "rejected", reviewedAt: now }),
    });

    setSubmissions((prev) =>
      prev.map((s) =>
        s._id === submissionId ? { ...s, status: "rejected", reviewedAt: now, updatedAt: now } : s,
      ),
    );
  };

  const counts: Record<FilterTab, number> = {
    all: submissions.length,
    pending: submissions.filter((s) => s.status === "pending").length,
    approved: submissions.filter((s) => s.status === "approved").length,
    rejected: submissions.filter((s) => s.status === "rejected").length,
  };

  const filtered =
    activeFilter === "all" ? submissions : submissions.filter((s) => s.status === activeFilter);

  const sorted = [...filtered].sort((a, b) => {
    const aDate = a.status === "pending" ? a.createdAt : (a.reviewedAt ?? a.createdAt);
    const bDate = b.status === "pending" ? b.createdAt : (b.reviewedAt ?? b.createdAt);
    return new Date(bDate).getTime() - new Date(aDate).getTime();
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / ITEMS_PER_PAGE));
  const paginated = sorted.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);
  const sortLabel =
    activeFilter === "pending"
      ? "Newest submitted first"
      : activeFilter === "all"
        ? "Newest first"
        : "Newest reviewed first";

  const goToPage = (target: number) => {
    const clamped = Math.min(totalPages, Math.max(1, target));
    justNavigatedRef.current = true;
    setPage(clamped);
    setPageInput(String(clamped));
  };

  const handleFilterChange = (tab: FilterTab) => {
    setActiveFilter(tab);
    setPage(1);
    setPageInput("1");
  };

  const handlePageInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const num = parseInt(pageInput, 10);
    if (Number.isNaN(num)) {
      setPageInput(String(page));
    } else {
      goToPage(num);
    }
    e.currentTarget.blur();
  };

  const handlePageInputBlur = () => {
    if (justNavigatedRef.current) {
      justNavigatedRef.current = false;
      return;
    }
    setPageInput(String(page));
  };

  return (
    <section className={styles.container}>
      <div className={styles.heading}>
        <div className={styles.headingLeft}>
          <h2 className={styles.title}>Submission history</h2>
          <span className={styles.recordCount}>{counts.all} records</span>
        </div>
        {counts.pending > 0 && (
          <span className={styles.needReview}>{counts.pending} need review</span>
        )}
      </div>

      <p className={styles.subtitle}>
        All submissions, including completed reviews. Approval saves allocations and applies points
        to team totals.
      </p>

      <div className={styles.filterRow}>
        {(["all", "pending", "approved", "rejected"] as FilterTab[]).map((tab) => {
          const statusClass: Record<FilterTab, string> = {
            all: "",
            pending: styles.filterTab_pending,
            approved: styles.filterTab_approved,
            rejected: styles.filterTab_rejected,
          };
          return (
            <button
              key={tab}
              onClick={() => handleFilterChange(tab)}
              className={[
                styles.filterTab,
                statusClass[tab],
                activeFilter === tab ? styles.filterTabActive : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)} {counts[tab]}
            </button>
          );
        })}
        <span className={styles.sortLabel}>
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{ flexShrink: 0 }}
          >
            <path
              d="M8 2V14M8 14L3.5 9.5M8 14L12.5 9.5"
              stroke="#8FA3AC"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {sortLabel}
        </span>
      </div>

      {loading ? (
        <p className={styles.loading}>Loading submissions…</p>
      ) : paginated.length === 0 ? (
        <p className={styles.empty}>No submissions found.</p>
      ) : (
        <div className={styles.cardList}>
          {paginated.map((submission) => (
            <SubmissionCard
              key={submission._id}
              submission={submission}
              teams={teams}
              members={members}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          ))}
        </div>
      )}

      <div className={styles.pagination}>
        <button className={styles.pageBtn} onClick={() => goToPage(1)} disabled={page === 1}>
          «
        </button>
        <button className={styles.pageBtn} onClick={() => goToPage(page - 1)} disabled={page === 1}>
          ‹
        </button>
        <input
          className={styles.pageInput}
          type="text"
          inputMode="numeric"
          value={pageInput}
          onChange={(e) => setPageInput(e.target.value)}
          onKeyDown={handlePageInputKeyDown}
          onBlur={handlePageInputBlur}
          aria-label={`Page ${page} of ${totalPages}`}
        />
        <button
          className={styles.pageBtn}
          onClick={() => goToPage(page + 1)}
          disabled={page === totalPages}
        >
          ›
        </button>
        <button
          className={styles.pageBtn}
          onClick={() => goToPage(totalPages)}
          disabled={page === totalPages}
        >
          »
        </button>
      </div>
    </section>
  );
}
