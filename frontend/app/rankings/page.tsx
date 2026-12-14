"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import Leaderboard from "./_components/Leaderboard";
import Rankings from "./_components/Rankings";
import Welcome from "./_components/Welcome";
import styles from "./rankings.module.css";

type Stage = "loading" | "member" | "top-team" | "rankings" | "error";

type Member = {
  _id: string;
  name: string;
  photoUrl: string | null;
};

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
  pointAllocation: Array<{
    team: string | { _id: string };
    points: number;
  }>;
};

const preloadImage = async (imageUrl: string, label: string) =>
  new Promise<boolean>((resolve) => {
    const image = new window.Image();
    image.onload = () => resolve(true);
    image.onerror = () => {
      console.error(`Failed to load image for ${label}`);
      resolve(false);
    };
    image.src = imageUrl;
  });

function RankingsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedMemberName = searchParams.get("name");
  const [stage, setStage] = useState<Stage>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loadedTeamImages, setLoadedTeamImages] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!selectedMemberName?.trim()) {
      router.replace("/login");
    }
  }, [router, selectedMemberName]);

  useEffect(() => {
    if (!selectedMemberName?.trim()) return;

    const memberName = selectedMemberName;
    const controller = new AbortController();
    setStage("loading");
    setLoadError(null);

    async function loadPageData() {
      try {
        const [membersResponse, teamsResponse, submissionsResponse] = await Promise.all([
          fetch("/api/members", { signal: controller.signal }),
          fetch("/api/teams/", { signal: controller.signal }),
          fetch("/api/submissions/", { signal: controller.signal }),
        ]);

        if (!membersResponse.ok || !teamsResponse.ok || !submissionsResponse.ok) {
          throw new Error("Failed to fetch rankings data");
        }

        const [membersData, teamsData, submissionsData] = (await Promise.all([
          membersResponse.json(),
          teamsResponse.json(),
          submissionsResponse.json(),
        ])) as [Member[], Team[], Submission[]];

        const selectedMember = membersData.find(
          (item) => item.name.trim().toLowerCase() === memberName.trim().toLowerCase(),
        );
        if (!selectedMember) {
          throw new Error(`Selected member "${memberName}" was not found`);
        }

        const topTeams = [...teamsData].sort((a, b) => b.points - a.points).slice(0, 3);
        const [memberImageLoaded, imageEntries] = await Promise.all([
          selectedMember.photoUrl
            ? preloadImage(selectedMember.photoUrl, `member "${selectedMember.name}"`)
            : Promise.resolve(false),
          Promise.all(
            topTeams.map(async (team): Promise<[string, string] | null> => {
              const imageUrl = team.avatarUrl;
              if (!imageUrl) return null;

              const isLoaded = await preloadImage(imageUrl, `team "${team.teamName}"`);
              return isLoaded ? [team._id, imageUrl] : null;
            }),
          ),
        ]);

        if (controller.signal.aborted) return;

        setMember({
          ...selectedMember,
          photoUrl: memberImageLoaded ? selectedMember.photoUrl : null,
        });
        setLoadedTeamImages(
          Object.fromEntries(
            imageEntries.filter((entry): entry is [string, string] => entry !== null),
          ),
        );
        setTeams(teamsData);
        setSubmissions(submissionsData);
        setStage("member");
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Error loading rankings page:", error);
          setLoadError("Unable to load rankings. Please try again.");
          setStage("error");
        }
      }
    }

    void loadPageData();

    return () => controller.abort();
  }, [selectedMemberName]);

  useEffect(() => {
    if (stage !== "member" && stage !== "top-team") return;

    const timer = window.setTimeout(() => {
      setStage(stage === "member" ? "top-team" : "rankings");
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [stage]);

  const sortedTeams = useMemo(() => [...teams].sort((a, b) => b.points - a.points), [teams]);
  const topTeam = sortedTeams[0] ?? null;

  if (stage === "loading") {
    return (
      <main className={styles.loadingPage}>
        <div className={styles.loadingStatus} role="status">
          <span className={styles.loadingSpinner} aria-hidden="true" />
          <span className={styles.visuallyHidden}>Loading rankings</span>
        </div>
      </main>
    );
  }

  if (stage === "error") {
    return (
      <main className={styles.loadingPage}>
        <p className={styles.loadingError} role="alert">
          {loadError}
        </p>
      </main>
    );
  }

  if (stage === "member" && member) {
    return <Welcome memberName={member.name} photoUrl={member.photoUrl} />;
  }

  if (stage === "top-team") {
    return (
      <Leaderboard
        team={topTeam}
        imageSrc={topTeam ? (loadedTeamImages[topTeam._id] ?? null) : null}
      />
    );
  }

  return <Rankings teams={teams} submissions={submissions} loadedTeamImages={loadedTeamImages} />;
}

export default function RankingsPage() {
  return (
    <Suspense fallback={null}>
      <RankingsPageContent />
    </Suspense>
  );
}
