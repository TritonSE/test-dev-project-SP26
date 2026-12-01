export type SubmissionPhotoTag = {
  photoIndex: number;
  /** Member id from the submission model (`tags[].member`). */
  member: string;
  memberName: string;
  /** Horizontal position on the photo, 0–100. */
  x: number;
  /** Vertical position on the photo, 0–100. */
  y: number;
};

export type SubmissionPhotoOverlayData = {
  id: string;
  eventName: string;
  date: string | Date;
  location: string;
  submittedByName: string;
  submittedByTeam?: string;
  photoUrls: string[];
  tags: SubmissionPhotoTag[];
};

export type ApiMemberRef = string | { _id: string; name?: string; team?: string | { _id: string } };

export type ApiSubmissionTag = {
  photoIndex: number;
  member: ApiMemberRef;
  x: number;
  y: number;
};

export type ApiMember = {
  _id: string;
  name: string;
  team?: string | { _id: string; teamName?: string };
};

export type ApiTeam = {
  _id: string;
  teamName: string;
};

export type ApiSubmission = {
  _id: string;
  eventName: string;
  date: string | Date;
  location: string;
  member: ApiMemberRef;
  photoUrls?: string[];
  photoKeys?: string[];
  tags?: ApiSubmissionTag[];
};

const refId = (value: ApiMemberRef | undefined): string => {
  if (!value) {
    return "";
  }
  if (typeof value === "string") {
    return value;
  }
  return value._id;
};

const memberDisplayName = (membersById: Map<string, ApiMember>, member: ApiMemberRef): string => {
  if (typeof member === "object" && member.name) {
    return member.name;
  }
  return membersById.get(refId(member))?.name ?? "Unknown member";
};

const teamNameForMember = (
  member: ApiMember | undefined,
  teamsById: Map<string, string>,
): string | undefined => {
  if (!member?.team) {
    return undefined;
  }
  if (typeof member.team === "object") {
    return member.team.teamName ?? teamsById.get(member.team._id);
  }
  return teamsById.get(member.team);
};

/** Format a submission date as MM/DD/YYYY, matching the Figma overlay. */
export function formatEventDate(date: string | Date): string {
  if (typeof date === "string") {
    const isoDay = /^\d{4}-\d{2}-\d{2}/.exec(date);
    if (isoDay) {
      const [year, month, day] = isoDay[0].split("-");
      return `${month}/${day}/${year}`;
    }
  }

  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }

  const month = String(parsed.getUTCMonth() + 1).padStart(2, "0");
  const day = String(parsed.getUTCDate()).padStart(2, "0");
  return `${month}/${day}/${parsed.getUTCFullYear()}`;
}

export function mapSubmissionToOverlayData(
  submission: ApiSubmission,
  members: ApiMember[],
  teams: ApiTeam[],
): SubmissionPhotoOverlayData {
  const membersById = new Map(members.map((member) => [member._id, member]));
  const teamsById = new Map(teams.map((team) => [team._id, team.teamName]));
  const submitterId = refId(submission.member);
  const submitterName =
    (typeof submission.member === "object" && submission.member.name) ||
    membersById.get(submitterId)?.name ||
    "Unknown member";

  return {
    id: submission._id,
    eventName: submission.eventName,
    date: submission.date,
    location: submission.location,
    submittedByName: submitterName,
    submittedByTeam: teamNameForMember(membersById.get(submitterId), teamsById),
    photoUrls: submission.photoUrls ?? [],
    tags: (submission.tags ?? []).map((tag) => ({
      photoIndex: tag.photoIndex,
      member: refId(tag.member),
      memberName: memberDisplayName(membersById, tag.member),
      x: tag.x,
      y: tag.y,
    })),
  };
}

export async function loadSubmissionPhotoOverlays(
  signal?: AbortSignal,
): Promise<SubmissionPhotoOverlayData[]> {
  const [submissionsResponse, membersResponse, teamsResponse] = await Promise.all([
    fetch("/api/submissions", { signal }),
    fetch("/api/members", { signal }),
    fetch("/api/teams", { signal }),
  ]);

  if (!submissionsResponse.ok) {
    throw new Error(`Could not load submissions (${submissionsResponse.status}).`);
  }
  if (!membersResponse.ok) {
    throw new Error(`Could not load members (${membersResponse.status}).`);
  }
  if (!teamsResponse.ok) {
    throw new Error(`Could not load teams (${teamsResponse.status}).`);
  }

  const [submissions, members, teams] = await Promise.all([
    submissionsResponse.json() as Promise<ApiSubmission[]>,
    membersResponse.json() as Promise<ApiMember[]>,
    teamsResponse.json() as Promise<ApiTeam[]>,
  ]);

  return submissions.map((submission) => mapSubmissionToOverlayData(submission, members, teams));
}

/**
 * Design-preview data matching the Figma overlay (Joshua Tree Retreat!).
 * Photo 1 tag positions come from the Tag visibility frame. Placeholder
 * images are existing files in frontend/public.
 */
export const sampleSubmissionPhotoOverlay: SubmissionPhotoOverlayData = {
  id: "sample-joshua-tree-retreat",
  eventName: "Joshua Tree Retreat!",
  date: "2026-05-06",
  location: "Joshua Tree National Park",
  submittedByName: "Karen Yan",
  submittedByTeam: "Homestart",
  photoUrls: ["/eshaan-profile.jpg", "/avatar.png", "/social_icon.png"],
  tags: [
    { photoIndex: 0, member: "karen", memberName: "Karen Yan", x: 58.39, y: 70.48 },
    { photoIndex: 0, member: "nancy", memberName: "Nancy Liu", x: 60.5, y: 50 },
    { photoIndex: 0, member: "vivian", memberName: "Vivian Liu", x: 72.55, y: 36.14 },
    { photoIndex: 1, member: "sophie", memberName: "Sophie Zhang", x: 48, y: 42 },
  ],
};
