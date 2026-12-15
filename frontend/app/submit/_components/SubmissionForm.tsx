"use client";

import Image from "next/image";

import EventDetailsStep from "./EventDetailsStep";
import PointAllocation from "./PointAllocation";
import styles from "./submissionForm.module.css";
import TeamHosting from "./TeamHosting";

import type { EventDetails } from "./EventDetailsStep";

type TaggedMember = {
  id: string;
  memberId: string;
  memberName: string;
  teamId: string;
  teamName: string;
  isPvp: boolean;
  x: number;
  y: number;
};

type TeamRow = { id: string; name: string; members: number; isPvp?: boolean };

type SubmissionFormProps = {
  photos: string[];
  tagsByPhoto: TaggedMember[][];
  teams: TeamRow[];
  pointAllocationTeams: TeamRow[];
  eventDetails: EventDetails;
  pvpHandling: "yes" | "no";
  pvpTargetTeamId: string;
  onPvpHandlingChange: (value: "yes" | "no") => void;
  onPvpTargetTeamChange: (teamId: string) => void;
  onEventDetailsChange: (field: keyof EventDetails, value: string) => void;
};

export default function SubmissionForm({
  photos,
  tagsByPhoto,
  teams,
  pointAllocationTeams,
  eventDetails,
  pvpHandling,
  pvpTargetTeamId,
  onPvpHandlingChange,
  onPvpTargetTeamChange,
  onEventDetailsChange,
}: SubmissionFormProps) {
  const pvpMembers = (() => {
    const seen = new Set<string>();
    const result: TaggedMember[] = [];
    for (const tag of tagsByPhoto.flat()) {
      if (!tag.isPvp || seen.has(tag.memberId)) continue;
      seen.add(tag.memberId);
      result.push(tag);
    }
    return result;
  })();
  const awardableTeams = teams.filter((team) => !team.isPvp);

  return (
    <div className={styles.formContainer}>
      <div
        className={`${styles.photoPreview} ${photos.length === 1 ? styles.photoPreviewCentered : ""}`}
        aria-label="Photos and tagged members"
      >
        {photos.map((photo, photoIndex) => (
          <div className={styles.photoSlide} key={`${photoIndex}-${photo.slice(0, 24)}`}>
            <Image
              src={photo}
              alt={`Tagged event photo ${photoIndex + 1}`}
              fill
              sizes="144px"
              className={styles.photoImage}
              unoptimized
              draggable={false}
            />
            {(tagsByPhoto[photoIndex] ?? []).map((tag) => (
              <span
                className={styles.photoTag}
                key={tag.id}
                style={{ left: `${tag.x}%`, top: `${tag.y}%` }}
              >
                {tag.memberName}
              </span>
            ))}
          </div>
        ))}
      </div>
      <EventDetailsStep value={eventDetails} onChange={onEventDetailsChange} />
      <TeamHosting teams={teams} />
      {pvpMembers.length > 0 && (
        <section className={styles.pvpSection}>
          <h2 className={styles.sectionTitle}>PVP members present?</h2>
          <div className={styles.pvpChoices}>
            <label>
              <input
                type="radio"
                name="pvpHandling"
                value="no"
                checked={pvpHandling === "no"}
                onChange={() => onPvpHandlingChange("no")}
              />
              No
            </label>
            <label>
              <input
                type="radio"
                name="pvpHandling"
                value="yes"
                checked={pvpHandling === "yes"}
                onChange={() => onPvpHandlingChange("yes")}
              />
              Yes (assign PVP pts to a team)
            </label>
            {pvpHandling === "yes" && (
              <label className={styles.pvpTargetTeamField}>
                Award points to
                <select
                  value={pvpTargetTeamId}
                  onChange={(event) => onPvpTargetTeamChange(event.target.value)}
                >
                  <option value="">Select a team</option>
                  {awardableTeams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p className={styles.pvpMemberNames}>
              Tagged PVP members: {pvpMembers.map((tag) => tag.memberName).join(", ")}
              {pvpHandling === "yes" ? ` (${pvpMembers.length} pts)` : ""}
            </p>
          </div>
        </section>
      )}
      <PointAllocation teams={pointAllocationTeams} />
    </div>
  );
}
