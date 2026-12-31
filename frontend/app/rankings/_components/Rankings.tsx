"use client";

import Link from "next/link";
import { useState } from "react";

import styles from "../rankings.module.css";

import HistoryTab from "./HistoryTab";
import IndividualTeam from "./IndividualTeam";
import PodiumProfile from "./PodiumProfile";
import TabSwitch from "./TabSwitch";

type Team = {
  _id: string;
  teamName: string;
  points: number;
  avatarKey?: string | null;
  avatarUrl?: string | null;
};

type Submission = {
  _id: string;
  eventName: string;
  date: string;
  status: "pending" | "approved" | "rejected";
  pointAllocation: Array<{
    team: string | { _id: string };
    points: number;
  }>;
};

type RankingsProps = {
  sortedTeams: Team[];
  submissions: Submission[];
  loadedTeamImages: Record<string, string>;
};

const getTeamId = (team: string | { _id: string }) => (typeof team === "string" ? team : team._id);

export default function Rankings({ sortedTeams, submissions, loadedTeamImages }: RankingsProps) {
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"ranks" | "history">("ranks");

  const topThree = sortedTeams.slice(0, 3);
  const runnerUp = sortedTeams.slice(3);
  const podiumTeams = topThree.length === 3 ? [topThree[1], topThree[0], topThree[2]] : topThree;

  const getRecentSubmission = (teamId: string) => {
    const match = submissions
      .filter(
        (submission) =>
          submission.status === "approved" &&
          submission.pointAllocation.some((allocation) => getTeamId(allocation.team) === teamId),
      )
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];

    if (!match) return null;

    const allocation = match.pointAllocation.find((item) => getTeamId(item.team) === teamId);

    return {
      eventName: match.eventName,
      points: allocation?.points ?? 0,
      date: match.date,
    };
  };

  return (
    <main className={styles.leaderboardContainer}>
      <TabSwitch activeTab={activeTab} onTabSwitch={setActiveTab} />

      {activeTab === "ranks" && (
        <>
          <div className={styles.topThree}>
            {podiumTeams.map((team) => {
              const rank = team === topThree[0] ? 1 : team === topThree[1] ? 2 : 3;

              return (
                <PodiumProfile
                  key={team._id}
                  rank={rank}
                  points={team.points}
                  name={team.teamName}
                  imageSrc={loadedTeamImages[team._id] || "/eshaan-profile.jpg"}
                />
              );
            })}
          </div>

          <div className={styles.leaderboard}>
            <h2 className={styles.mainLabel}>Top 3 Teams</h2>

            {topThree.map((team, index) => (
              <IndividualTeam
                key={team._id}
                rank={index + 1}
                name={team.teamName}
                points={team.points}
                containerStyle={
                  index === 0
                    ? styles.firstPlace
                    : index === 1
                      ? styles.secondPlace
                      : styles.thirdPlace
                }
                isExpanded={expandedTeamId === team._id}
                recentSubmission={getRecentSubmission(team._id)}
                onClick={() =>
                  setExpandedTeamId((current) => (current === team._id ? null : team._id))
                }
              />
            ))}

            <h2 className={styles.mainLabel}>Runner Ups</h2>

            {runnerUp.map((team, index) => (
              <IndividualTeam
                key={team._id}
                rank={index + 4}
                name={team.teamName}
                points={team.points}
                isExpanded={expandedTeamId === team._id}
                recentSubmission={getRecentSubmission(team._id)}
                onClick={() =>
                  setExpandedTeamId((current) => (current === team._id ? null : team._id))
                }
              />
            ))}
          </div>
        </>
      )}

      <div hidden={activeTab !== "history"} className={styles.historyWrapper}>
        <HistoryTab />
      </div>

      <Link className={styles.submitButton} href="/submit/select" aria-label="Submit social points">
        <span className={styles.submitPlus}>+</span>
      </Link>
    </main>
  );
}
