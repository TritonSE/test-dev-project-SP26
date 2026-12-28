"use client";

import { useEffect, useState } from "react";

import styles from "./teamsManager.module.css";

import type { Team } from "./SubmissionHistory";

type RankingEntry = {
  _id: string;
  rankings: string[];
  createdAt: string;
};

const POSITIONS = ["1st", "2nd", "3rd"] as const;

export default function TeamsManager() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [draftPoints, setDraftPoints] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetchTeams();
  }, []);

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
      const rankingChanged = !mostRecent || sortedAfterIds.some((id, i) => id !== prevIds[i]);

      if (rankingChanged) {
        const firstChange = sortedAfter
          .slice(0, 3)
          .findIndex((t, i) => t._id !== (prevIds[i] ?? ""));
        const changeIdx = firstChange >= 0 ? firstChange : 0;
        const messageTeam = sortedAfter[changeIdx];

        await fetch("/api/rankings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: `${messageTeam?.teamName ?? "A team"} is now in ${POSITIONS[changeIdx]} place!`,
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
