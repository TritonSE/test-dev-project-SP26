"use client";

import { Rubik } from "next/font/google";
import Image from "next/image";

import styles from "./leaderboard.module.css";

type Team = {
  _id: string;
  teamName: string;
  points: number;
};

type LeaderboardProps = {
  team: Team | null;
  imageSrc: string | null;
};

const rubik = Rubik({
  subsets: ["latin"],
  weight: ["400", "500", "800"],
  variable: "--rubik",
});

export default function Leaderboard({ team, imageSrc }: LeaderboardProps) {
  return (
    <main className={`${styles.teamContainer} ${rubik.variable}`}>
      <div className={styles.transitionContent}>
        <h1 className={styles.title}>
          {team ? (
            <>
              <span className={styles.bold}>{team.teamName}</span> in the lead🥳
            </>
          ) : (
            "No team in the lead yet"
          )}
        </h1>

        {team && <h2 className={styles.points}>{team.points}</h2>}

        <Image
          src={imageSrc || "/profile_placeholder.svg"}
          alt={team ? `Profile picture of ${team.teamName}` : "Team profile placeholder"}
          width={371}
          height={366}
          className={styles.profilePicture}
          unoptimized
        />

        {team && (
          <h3 className={styles.rank}>
            <span className={styles.rankNum}>1st</span> Place
          </h3>
        )}
      </div>
    </main>
  );
}
