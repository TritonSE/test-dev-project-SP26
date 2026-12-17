"use client";

import styles from "./pointAllocation.module.css";
import TeamChip from "./TeamChip";
import teamChipStyles from "./teamChip.module.css";

type Team = {
  id: string;
  name: string;
  members: number;
  includesPvp?: boolean;
};

type Props = {
  teams: Team[];
};

export default function PointAllocation({ teams }: Props) {
  return (
    <div className={styles.container}>
      <h2 className={styles.title}>Point Allocation</h2>

      {/* Rows with team pairs and scores */}
      <div className={styles.pairsList}>
        {teams.map((team) => (
          <div key={team.id} className={styles.pairRow}>
            <div className={styles.chipGroup}>
              <TeamChip team={team} />
              {team.includesPvp && <TeamChip team={{ id: `${team.id}-pvp`, name: "PVP" }} />}
            </div>
            <span className={styles.calcLabel}>{team.members} × 1 =</span>
            <div className={teamChipStyles.scoreBubble}>{team.members}</div>
            <span className={styles.ptsLabel}>pts</span>
          </div>
        ))}
      </div>
    </div>
  );
}
