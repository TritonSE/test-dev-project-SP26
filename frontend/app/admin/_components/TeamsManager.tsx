"use client";

import { useEffect, useState } from "react";

import styles from "./teamsManager.module.css";

import type { Team } from "./SubmissionHistory";

type RankingEntry = {
  _id: string;
  rankings: string[];
  createdAt: string;
};

const toOrdinal = (position: number) => {
  if (position === 1) return "1st";
  if (position === 2) return "2nd";
  if (position === 3) return "3rd";
  return `${position}th`;
};

export default function TeamsManager() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [draftPoints, setDraftPoints] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTeams = async () => {
      try {
        const res = await fetch("/api/teams");
        const data = (await res.json()) as Team[];
        setTeams(data);
        setDraftPoints(Object.fromEntries(data.map((t) => [t._id, t.points])));
      } catch (err) {
        console.error("Failed to fetch teams", err);
      } finally {
        setLoading(false);
      }
    };

    void fetchTeams();
  }, []);

  const handleSave = async (teamId: string) => {
    setSaving((prev) => ({ ...prev, [teamId]: true }));

    try {
      const newPoints = draftPoints[teamId] ?? 0;

      await fetch(`/api/teams/${teamId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ points: newPoints }),
      });

      const updatedTeams = teams.map((t) => (t._id === teamId ? { ...t, points: newPoints } : t));
      const sortedAfter = [...updatedTeams].sort((a, b) => b.points - a.points);
      const sortedAfterIds = sortedAfter.map((t) => t._id);

      const rankRes = await fetch("/api/rankings");
      const allRankings = (await rankRes.json()) as RankingEntry[];
      const mostRecent = allRankings.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )[0];

      const prevIds = mostRecent?.rankings ?? [];
      const oldPositionById = new Map(prevIds.map((id, index) => [id, index]));
      let messageTeam: Team | undefined;
      let messagePosition = sortedAfter.length;

      for (const [index, team] of sortedAfter.entries()) {
        const oldPosition = oldPositionById.get(team._id);
        if (oldPosition !== undefined && index < oldPosition && index < messagePosition) {
          messageTeam = team;
          messagePosition = index;
        }
      }

      if (messageTeam) {
        await fetch("/api/rankings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: `${messageTeam.teamName} is now in ${toOrdinal(messagePosition + 1)} place!`,
            rankings: sortedAfterIds,
            source: "pointsAdjustment",
            submission: null,
          }),
        });
      }

      setTeams(updatedTeams);
    } catch (err) {
      console.error("Failed to save team points", err);
    } finally {
      setSaving((prev) => ({ ...prev, [teamId]: false }));
    }
  };

  return (
    <section className={styles.container}>
      <h2 className={styles.title}>Teams &amp; points</h2>

      {loading ? (
        <p className={styles.loading}>Loading teams…</p>
      ) : (
        <div className={styles.teamList}>
          {teams.map((team) => (
            <div key={team._id} className={styles.teamRow}>
              <span className={styles.teamName}>{team.teamName}</span>
              <div className={styles.teamRight}>
                <input
                  type="number"
                  min={0}
                  value={draftPoints[team._id] ?? team.points}
                  onChange={(e) => {
                    const num = parseInt(e.target.value, 10);
                    setDraftPoints((prev) => ({
                      ...prev,
                      [team._id]: Number.isNaN(num) ? 0 : num,
                    }));
                  }}
                  className={styles.pointInput}
                />
                <button
                  className={styles.saveBtn}
                  onClick={() => void handleSave(team._id)}
                  disabled={saving[team._id] ?? false}
                >
                  {saving[team._id] ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
