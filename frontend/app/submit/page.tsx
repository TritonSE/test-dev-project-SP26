"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { useSession } from "../providers/SessionProvider";

import SubmissionForm from "./_components/SubmissionForm";
import SubmissionPreview from "./_components/SubmissionPreview";
import { clearPendingPhotos, loadPendingPhotos } from "./photoStorage";
import styles from "./submit.module.css";

import type { EventDetails } from "./_components/EventDetailsStep";

type Member = { id: string; name: string; team: string; teamName: string; isPvp: boolean };

type Tag = {
  id: string;
  x: number;
  y: number;
  memberId: string;
  memberName: string;
  teamId: string;
  teamName: string;
  isPvp: boolean;
};

let tagCounter = 0;

const ITEM_WIDTH = 343;

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function SubmitPage() {
  const router = useRouter();
  const { member: sessionMember, isLoading: isSessionLoading, error: sessionError } = useSession();

  const [pageState, setPageState] = useState<number>(0);
  const [eventDetails, setEventDetails] = useState<EventDetails>({
    eventName: "",
    eventDate: getLocalDateString(),
    location: "",
  });
  const [pvpHandling, setPvpHandling] = useState<"yes" | "no">("no");
  const [pvpTargetTeamId, setPvpTargetTeamId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const [loading, setLoading] = useState(true);
  const [photoLoadError, setPhotoLoadError] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [scrollX, setScrollX] = useState(0);
  const [tagsByPhoto, setTagsByPhoto] = useState<Tag[][]>([]);
  const [pendingTag, setPendingTag] = useState<{ x: number; y: number } | null>(null);
  const [draggingTagId, setDraggingTagId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [isDraggingCarousel, setIsDraggingCarousel] = useState(false);
  const [sheetOffset, setSheetOffset] = useState(0);

  const sheetDragStartY = useRef<number | null>(null);
  const photoRef = useRef<HTMLImageElement>(null);
  const carouselContainerRef = useRef<HTMLDivElement>(null);
  const didDragRef = useRef(false);
  const carouselStartRef = useRef<{ x: number; y: number; baseScrollX: number } | null>(null);
  const isCarouselDragging = useRef(false);
  const scrollXRef = useRef(0);
  const hasLoaded = useRef(false);
  const photoUrlsRef = useRef<string[]>([]);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    if (!isSessionLoading && !sessionError && !sessionMember) {
      router.replace("/login");
    }
  }, [isSessionLoading, router, sessionError, sessionMember]);

  useEffect(() => {
    if (hasLoaded.current) return;
    hasLoaded.current = true;

    void (async () => {
      try {
        const stored = await loadPendingPhotos();
        if (stored.length === 0) {
          router.replace("/submit/select");
          return;
        }

        await clearPendingPhotos();
        const urls = stored.map((file) => URL.createObjectURL(file));
        photoUrlsRef.current = urls;
        setPhotoFiles(stored);
        setPhotos(urls);
        setTagsByPhoto(stored.map(() => []));
      } catch (error) {
        setPhotoLoadError(
          error instanceof Error ? error.message : "Could not load the selected photos.",
        );
      } finally {
        setLoading(false);
      }
    })();

    void (async () => {
      try {
        const r = await fetch("/api/members");
        const data = (await r.json()) as Array<{
          _id: string;
          name: string;
          team: string;
          teamName: string;
          isPVP?: boolean;
        }>;
        if (Array.isArray(data) && data.length > 0) {
          setMembers(
            data.map((m) => ({
              id: m._id,
              name: m.name,
              team: m.team,
              teamName: m.teamName,
              isPvp: m.isPVP === true,
            })),
          );
        }
      } catch {
        /* keep fallback list */
      }
    })();
  }, []);

  useEffect(
    () => () => {
      photoUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );

  function getPercentPosition(clientX: number, clientY: number) {
    if (!photoRef.current) return { x: 50, y: 50 };
    const rect = photoRef.current.getBoundingClientRect();
    return {
      x: Math.max(2, Math.min(98, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(2, Math.min(98, ((clientY - rect.top) / rect.height) * 100)),
    };
  }

  const currentIdx =
    photos.length === 0
      ? 0
      : Math.max(0, Math.min(photos.length - 1, Math.round(-scrollX / ITEM_WIDTH)));

  function updateCurrentTags(updater: (prev: Tag[]) => Tag[]) {
    setTagsByPhoto((prev) => {
      if (currentIdx < 0 || currentIdx >= prev.length) return prev;

      const next = [...prev];
      next[currentIdx] = updater(next[currentIdx] ?? []);
      return next;
    });
  }

  function getPositionInCarousel(clientX: number, clientY: number) {
    if (!carouselContainerRef.current) return null;
    const rect = carouselContainerRef.current.getBoundingClientRect();
    const photoWidth = photoRef.current?.getBoundingClientRect().width || 328;
    const photoHeight = photoRef.current?.getBoundingClientRect().height || 332;

    const contentX = clientX - rect.left - 5 - scrollX;
    const photoIdx = Math.max(0, Math.min(photos.length - 1, Math.floor(contentX / ITEM_WIDTH)));
    const xWithinPhoto = contentX - photoIdx * ITEM_WIDTH;
    const xPercent = Math.max(2, Math.min(98, (xWithinPhoto / photoWidth) * 100));
    const yPercent = Math.max(2, Math.min(98, ((clientY - rect.top) / photoHeight) * 100));
    return { photoIdx, xPercent, yPercent };
  }

  function moveDraggingTag(clientX: number, clientY: number) {
    const pos = getPositionInCarousel(clientX, clientY);
    if (!pos) return;
    const { photoIdx, xPercent, yPercent } = pos;
    setTagsByPhoto((prev) => {
      const fromIdx = prev.findIndex((tags) => tags?.some((t) => t.id === draggingTagId));
      if (fromIdx === -1) return prev;
      const next = prev.map((arr) => [...(arr ?? [])]);
      if (fromIdx === photoIdx) {
        next[photoIdx] = next[photoIdx].map((t) =>
          t.id === draggingTagId ? { ...t, x: xPercent, y: yPercent } : t,
        );
      } else {
        const tag = next[fromIdx].find((t) => t.id === draggingTagId);
        if (!tag) return prev;
        // Don't land on a photo that already has this member tagged.
        if (next[photoIdx].some((t) => t.memberId === tag.memberId)) return prev;
        next[fromIdx] = next[fromIdx].filter((t) => t.id !== draggingTagId);
        next[photoIdx] = [...next[photoIdx], { ...tag, x: xPercent, y: yPercent }];
      }
      return next;
    });
  }

  function beginCarouselDrag(clientX: number, clientY: number) {
    carouselStartRef.current = {
      x: clientX,
      y: clientY,
      baseScrollX: scrollX,
    };
    isCarouselDragging.current = false;
  }

  function moveCarouselDrag(clientX: number, clientY: number) {
    if (!carouselStartRef.current) return;
    const dx = clientX - carouselStartRef.current.x;
    const dy = Math.abs(clientY - carouselStartRef.current.y);
    if (dy > Math.abs(dx) && !isCarouselDragging.current) return;
    isCarouselDragging.current = true;
    didDragRef.current = true;
    setIsDraggingCarousel(true);
    const newScrollX = Math.max(
      -(photos.length - 1) * ITEM_WIDTH,
      Math.min(0, carouselStartRef.current.baseScrollX + dx),
    );
    setScrollX(newScrollX);
  }

  function endCarouselDrag() {
    if (!carouselStartRef.current && !isCarouselDragging.current) return;
    carouselStartRef.current = null;
    if (isCarouselDragging.current || didDragRef.current) {
      const snapIdx = Math.max(
        0,
        Math.min(photos.length - 1, Math.round(-scrollXRef.current / ITEM_WIDTH)),
      );
      setScrollX(-snapIdx * ITEM_WIDTH);
    }
    isCarouselDragging.current = false;
    setIsDraggingCarousel(false);
  }

  useEffect(() => {
    if (!draggingTagId) return;

    function handleGlobalMouseMove(e: MouseEvent) {
      didDragRef.current = true;
      moveDraggingTag(e.clientX, e.clientY);
    }

    function handleGlobalMouseUp() {
      setDraggingTagId(null);
    }

    window.addEventListener("mousemove", handleGlobalMouseMove);
    window.addEventListener("mouseup", handleGlobalMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleGlobalMouseMove);
      window.removeEventListener("mouseup", handleGlobalMouseUp);
    };
  }, [draggingTagId]);

  useEffect(() => {
    scrollXRef.current = scrollX;
  }, [scrollX]);

  useEffect(() => {
    function handleGlobalMouseMove(e: MouseEvent) {
      if (!carouselStartRef.current || draggingTagId) return;
      moveCarouselDrag(e.clientX, e.clientY);
    }

    function handleGlobalMouseUp() {
      if (!carouselStartRef.current || draggingTagId) return;
      endCarouselDrag();
    }

    window.addEventListener("mousemove", handleGlobalMouseMove);
    window.addEventListener("mouseup", handleGlobalMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleGlobalMouseMove);
      window.removeEventListener("mouseup", handleGlobalMouseUp);
    };
  }, [draggingTagId, photos.length]);

  const allTaggedMembers = useMemo(() => {
    const seen = new Set<string>();
    const result: Tag[] = [];
    for (const tags of tagsByPhoto) {
      for (const tag of tags ?? []) {
        if (!seen.has(tag.memberId)) {
          seen.add(tag.memberId);
          result.push(tag);
        }
      }
    }
    return result;
  }, [tagsByPhoto]);

  const submitter = useMemo(() => {
    if (!sessionMember) return null;

    return {
      memberName: sessionMember.name,
      photoUrl: sessionMember.photoUrl,
      teamId: sessionMember.team,
      teamName: members.find((member) => member.id === sessionMember._id)?.teamName ?? "",
      isPvp: sessionMember.isPVP,
    };
  }, [members, sessionMember]);

  const teams = useMemo(() => {
    const teamMap = new Map<
      string,
      { id: string; name: string; members: number; isPvp: boolean }
    >();
    for (const tag of allTaggedMembers) {
      const team = teamMap.get(tag.teamId) ?? {
        id: tag.teamId,
        name: tag.isPvp ? "PVP" : tag.teamName,
        members: 0,
        isPvp: tag.isPvp,
      };
      team.members += 1;
      teamMap.set(tag.teamId, team);
    }
    return Array.from(teamMap.values());
  }, [allTaggedMembers]);

  const hasPvpMembers = teams.some((team) => team.isPvp);

  useEffect(() => {
    if (!hasPvpMembers && (pvpHandling !== "no" || pvpTargetTeamId)) {
      setPvpHandling("no");
      setPvpTargetTeamId("");
    }
  }, [hasPvpMembers, pvpHandling, pvpTargetTeamId]);

  // Actual points after PVP handling: never show PVP alone; merge into target team when yes.
  const pointAllocationTeams = useMemo(() => {
    const nonPvpTeams = teams.filter((team) => !team.isPvp);
    const pvpPoints = teams.find((team) => team.isPvp)?.members ?? 0;
    const canAssignPvp =
      pvpHandling === "yes" &&
      Boolean(pvpTargetTeamId) &&
      nonPvpTeams.some((team) => team.id === pvpTargetTeamId);

    // includesPvp is true only when PVP members were tagged and their points merged into a team.
    if (canAssignPvp && pvpPoints > 0) {
      return nonPvpTeams.map((team) =>
        team.id === pvpTargetTeamId
          ? { ...team, members: team.members + pvpPoints, includesPvp: true }
          : team,
      );
    }

    return nonPvpTeams;
  }, [teams, pvpHandling, pvpTargetTeamId]);

  const filteredMembers = useMemo(
    () => members.filter((m) => m.name.toLowerCase().includes(search.toLowerCase())),
    [members, search],
  );

  async function handleSubmit() {
    if (isSubmittingRef.current) return;
    if (!sessionMember) {
      setSubmitError("Please log in before submitting.");
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError("");

    try {
      const formData = new FormData();
      const tags = tagsByPhoto.flatMap((photoTags, photoIndex) =>
        photoTags.map(({ memberId, x, y }) => ({ memberId, photoIndex, x, y })),
      );
      formData.append(
        "submission",
        JSON.stringify({
          eventName: eventDetails.eventName,
          date: eventDetails.eventDate,
          location: eventDetails.location,
          tags,
          pvpHandling,
          ...(pvpHandling === "yes" ? { pvpTargetTeam: pvpTargetTeamId } : {}),
        }),
      );

      for (const [index, photo] of photoFiles.entries()) {
        formData.append("photos", photo, photo.name || `photo-${index + 1}`);
      }

      const response = await fetch("/api/submissions", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(result.error ?? "Failed to submit event.");
      }

      router.push("/submit/success");
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Failed to submit event.");
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  if (loading) return null;
  if (photoLoadError) {
    return (
      <div className={styles.mainContainer}>
        <p role="alert">{photoLoadError}</p>
        <button className={styles.nextButton} onClick={() => router.replace("/submit/select")}>
          Back to photo selection
        </button>
      </div>
    );
  }

  function handlePhotoClick(e: React.MouseEvent<HTMLDivElement>) {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    if ((e.target as HTMLElement).closest("[data-tag]")) return;
    const { x, y } = getPercentPosition(e.clientX, e.clientY);
    setSearch("");
    setPendingTag({ x, y });
  }

  function handlePhotoTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("[data-tag]")) return;
    beginCarouselDrag(e.touches[0].clientX, e.touches[0].clientY);
  }

  function handlePhotoTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("[data-tag]")) return;

    // 1. Store touch start ref and reset all touch tracking state immediately
    const startRef = carouselStartRef.current;
    carouselStartRef.current = null;
    isCarouselDragging.current = false;
    setIsDraggingCarousel(false);

    // 2. If user dragged/swiped, snap carousel to closest slide and exit
    if (didDragRef.current) {
      didDragRef.current = false;

      const snapIdx = Math.max(0, Math.min(photos.length - 1, Math.round(-scrollX / ITEM_WIDTH)));
      setScrollX(-snapIdx * ITEM_WIDTH);
      return;
    }

    // 3. Handle quick tap gesture for placing tags
    if (!startRef) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - startRef.x;
    const dy = Math.abs(touch.clientY - startRef.y);

    if (Math.abs(dx) < 8 && dy < 8 && photoRef.current) {
      const { x, y } = getPercentPosition(touch.clientX, touch.clientY);
      setSearch("");
      setPendingTag({ x, y });
    }
  }

  function goTo(idx: number) {
    setScrollX(-idx * ITEM_WIDTH);
    setPendingTag(null);
  }

  function handleSelectMember(memberId: string) {
    const member = members.find((m) => m.id === memberId);
    if (!member || !pendingTag) return;
    // Same member may appear on multiple photos; only block a second tag on this photo.
    const currentTags = tagsByPhoto[currentIdx] ?? [];
    if (currentTags.some((t) => t.memberId === memberId)) return;
    updateCurrentTags((prev) => [
      ...prev,
      {
        id: String(++tagCounter),
        x: pendingTag.x,
        y: pendingTag.y,
        memberId: member.id,
        memberName: member.name,
        teamId: member.team,
        teamName: member.teamName,
        isPvp: member.isPvp,
      },
    ]);
    setPendingTag(null);
  }

  function handleRemoveMemberFromCurrentPhoto(memberId: string) {
    updateCurrentTags((prev) => prev.filter((t) => t.memberId !== memberId));
  }

  function handleTagMouseDown(e: React.MouseEvent, tagId: string) {
    e.preventDefault();
    e.stopPropagation();
    didDragRef.current = false;
    setDraggingTagId(tagId);
    setPendingTag(null);
  }

  function handleTagTouchStart(e: React.TouchEvent, tagId: string) {
    e.stopPropagation();
    didDragRef.current = false;
    setDraggingTagId(tagId);
    setPendingTag(null);
  }

  function handleTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    if (draggingTagId && carouselContainerRef.current) {
      didDragRef.current = true;
      const touch = e.touches[0];
      moveDraggingTag(touch.clientX, touch.clientY);
      return;
    }
    const touch = e.touches[0];
    moveCarouselDrag(touch.clientX, touch.clientY);
  }

  function handleCarouselMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("[data-tag]")) return;
    if (e.button !== 0) return;
    beginCarouselDrag(e.clientX, e.clientY);
  }

  function handleTagDragTouchEnd() {
    setDraggingTagId(null);
  }

  function handleSheetHandleTouchStart(e: React.TouchEvent) {
    sheetDragStartY.current = e.touches[0].clientY;
  }

  function handleSheetHandleTouchMove(e: React.TouchEvent) {
    if (sheetDragStartY.current === null) return;
    const dy = e.touches[0].clientY - sheetDragStartY.current;
    if (dy > 0) setSheetOffset(dy);
  }

  function handleSheetHandleTouchEnd() {
    sheetDragStartY.current = null;
    if (sheetOffset > 80) {
      setSheetOffset(0);
      setPendingTag(null);
    } else {
      setSheetOffset(0);
    }
  }

  const taggedIdsOnCurrentPhoto = new Set((tagsByPhoto[currentIdx] ?? []).map((t) => t.memberId));
  const needMore = Math.max(0, 3 - allTaggedMembers.length);
  const isEventDetailsValid =
    eventDetails.eventName.trim().length > 0 &&
    eventDetails.eventName.trim().length <= 100 &&
    eventDetails.location.trim().length > 0 &&
    eventDetails.location.trim().length <= 100 &&
    Boolean(eventDetails.eventDate) &&
    !Number.isNaN(Date.parse(eventDetails.eventDate));
  const isPvpHandlingValid = !hasPvpMembers || pvpHandling === "no" || pvpTargetTeamId.length > 0;
  const canContinue =
    photos.length > 0 &&
    allTaggedMembers.length >= 3 &&
    (pageState === 0 || (isEventDetailsValid && isPvpHandlingValid));

  return (
    <div className={styles.mainContainer}>
      <div className={styles.submissionHeader}>
        <button
          className={styles.backButton}
          onClick={() => (pageState === 0 ? router.back() : setPageState((state) => state - 1))}
        >
          <svg width="9" height="18" viewBox="0 0 9 18" fill="none">
            <path
              d="M8 1L1 9L8 17"
              stroke="rgba(51,54,63,1)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <div className={styles.upperBox}>
          <h1 className={styles.submissionFormText}>Submission Form</h1>
          <p className={styles.tagMembersText}>
            {pageState === 0 ? "Tag members attended" : pageState === 1 ? "Event Info" : "Preview"}
          </p>
        </div>
      </div>

      <div className={styles.progressBar}>
        <div className={styles.yellowBar} />
        <div className={pageState >= 1 ? styles.yellowBar : styles.whiteBar} />
        <div className={pageState >= 2 ? styles.yellowBar : styles.whiteBar} />
      </div>

      <div className={pageState === 0 ? styles.taggingSection : styles.taggingSectionHidden}>
        <>
          {/* Carousel container — tags are rendered here so they stay mounted across photo changes */}
          <div
            ref={carouselContainerRef}
            className={styles.carouselContainer}
            onMouseDown={handleCarouselMouseDown}
            onTouchMove={handleTouchMove}
            onTouchEnd={(e) => {
              handleTagDragTouchEnd();
              handlePhotoTouchEnd(e);
            }}
          >
            <div
              className={styles.carouselTrack}
              style={{
                transform: `translateX(${scrollX}px)`,
                transition: draggingTagId || isDraggingCarousel ? "none" : "transform 0.3s ease",
              }}
            >
              {photos.map((photo, i) => (
                <div
                  key={i}
                  className={styles.carouselSlide}
                  style={{
                    cursor:
                      i === currentIdx ? (draggingTagId ? "grabbing" : "crosshair") : "pointer",
                  }}
                  onClick={i === currentIdx ? handlePhotoClick : () => goTo(i)}
                  onTouchStart={(e) => {
                    if ((e.target as HTMLElement).closest("[data-tag]")) return;
                    if (i === currentIdx) handlePhotoTouchStart(e);
                  }}
                >
                  <Image
                    ref={i === currentIdx ? photoRef : null}
                    src={photo}
                    alt={`Event photo ${i + 1}`}
                    fill
                    sizes="328px"
                    className={styles.carouselImage}
                    unoptimized
                    draggable={false}
                  />

                  {i === currentIdx && pendingTag && (
                    <div
                      data-tag
                      className={styles.pendingTagMarker}
                      style={{
                        left: `${pendingTag.x}%`,
                        top: `${pendingTag.y}%`,
                      }}
                    />
                  )}
                </div>
              ))}
            </div>

            {/* All tags rendered flat here so their DOM elements survive cross-photo moves */}
            {tagsByPhoto.flatMap((tags, photoIdx) =>
              (tags ?? []).map((tag) => {
                const left = 5 + scrollX + photoIdx * ITEM_WIDTH + (tag.x / 100) * 328;
                const top = (tag.y / 100) * 332;
                return (
                  <div
                    key={tag.id}
                    data-tag
                    className={styles.tagMarker}
                    style={{
                      left,
                      top,
                      cursor: draggingTagId === tag.id ? "grabbing" : "grab",
                    }}
                    onMouseDown={(e) => handleTagMouseDown(e, tag.id)}
                    onTouchStart={(e) => handleTagTouchStart(e, tag.id)}
                  >
                    <div className={styles.tagLabel}>
                      <span>{tag.memberName}</span>
                    </div>
                    <div className={styles.tagDot} />
                  </div>
                );
              }),
            )}
          </div>
          {photos.length > 1 && (
            <div className={styles.photoNav} aria-label="Photo navigation">
              <button
                type="button"
                className={styles.photoNavButton}
                aria-label="Previous photo"
                disabled={currentIdx <= 0}
                onClick={() => goTo(currentIdx - 1)}
              >
                ‹
              </button>
              <div className={styles.photoDots}>
                {photos.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={i === currentIdx ? styles.photoDotActive : styles.photoDot}
                    aria-label={`Go to photo ${i + 1}`}
                    aria-current={i === currentIdx ? "true" : undefined}
                    onClick={() => goTo(i)}
                  />
                ))}
              </div>
              <button
                type="button"
                className={styles.photoNavButton}
                aria-label="Next photo"
                disabled={currentIdx >= photos.length - 1}
                onClick={() => goTo(currentIdx + 1)}
              >
                ›
              </button>
            </div>
          )}
          {pageState === 0 && (
            <>
              <div className={styles.tagInstructionsSection}>
                <div className={styles.tagInstructions}>
                  <p className={styles.tagInstructionsText}>Tap photo to tag people.</p>
                  {needMore > 0 && (
                    <p className={styles.needMoreText}>
                      [add ≥ {needMore} member{needMore !== 1 ? "s" : ""} more!]
                    </p>
                  )}
                </div>
              </div>
              {allTaggedMembers.length > 0 && (
                <div className={styles.taggedMembersList}>
                  {allTaggedMembers.map((tag) => {
                    const teamName = tag.isPvp ? "PVP" : tag.teamName;
                    return (
                      <div key={tag.memberId} className={styles.taggedMemberRow}>
                        <div className={styles.memberIdentity}>
                          <div className={styles.taggedMemberAvatar}>
                            {tag.memberName
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .slice(0, 2)}
                          </div>
                          <span className={styles.taggedMemberName}>{tag.memberName}</span>
                        </div>
                        <div className={styles.teamBadge} title={teamName}>
                          <span
                            className={styles.teamText}
                            style={{
                              fontSize: `${Math.max(7, 12 - Math.max(0, teamName.length - 12) * 0.25)}px`,
                            }}
                          >
                            {teamName}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </>
      </div>

      {pendingTag && pageState === 0 && (
        <div className={styles.bottomSheetOverlay} onClick={() => setPendingTag(null)}>
          <div
            className={styles.bottomSheet}
            style={{
              transform: `translateY(${sheetOffset}px)`,
              transition: sheetOffset === 0 ? "transform 0.3s ease" : "none",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={styles.sheetHandleArea}
              onTouchStart={handleSheetHandleTouchStart}
              onTouchMove={handleSheetHandleTouchMove}
              onTouchEnd={handleSheetHandleTouchEnd}
            >
              <div className={styles.sheetHandle} />
            </div>

            <div className={styles.searchHeader}>
              <div className={styles.searchBox}>
                <div className={styles.searchContent}>
                  <svg className={styles.searchIcon} fill="none" viewBox="0 0 20 20">
                    <circle cx="8.5" cy="8.5" r="7.5" stroke="rgba(34,34,34,1)" strokeWidth="2" />
                    <path
                      d="M14 14L18 18"
                      stroke="rgba(34,34,34,1)"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                  <input
                    autoFocus
                    placeholder="Search for a person"
                    className={styles.searchInput}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <button onClick={() => setPendingTag(null)} className={styles.closeSearchButton}>
                    <svg className={styles.closeIcon} fill="none" viewBox="0 0 13 13">
                      <line
                        x1="0"
                        y1="0"
                        x2="13"
                        y2="13"
                        stroke="rgba(34,34,34,1)"
                        strokeWidth="1"
                        strokeLinecap="round"
                      />
                      <line
                        x1="13"
                        y1="0"
                        x2="0"
                        y2="13"
                        stroke="rgba(34,34,34,1)"
                        strokeWidth="1"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            <div className={styles.memberResults}>
              {filteredMembers.length === 0 ? (
                <p className={styles.noMembersFound}>No members found</p>
              ) : (
                filteredMembers.map((m) => {
                  const isTaggedOnCurrentPhoto = taggedIdsOnCurrentPhoto.has(m.id);
                  return (
                    <div key={m.id} className={styles.memberResultRow}>
                      <div className={styles.resultAvatar}>
                        <span className={styles.resultInitials}>
                          {m.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")
                            .slice(0, 2)}
                        </span>
                      </div>
                      <div className={styles.resultMemberInfo}>
                        <span className={styles.resultMemberName}>{m.name}</span>
                        {m.teamName === "PVP" && <span className={styles.pvpIndicator}>PVP</span>}
                      </div>
                      <button
                        className={styles.memberActionButton}
                        style={{
                          background: isTaggedOnCurrentPhoto ? "#DEBB01" : "rgba(255,255,255,1)",
                        }}
                        onClick={() =>
                          isTaggedOnCurrentPhoto
                            ? handleRemoveMemberFromCurrentPhoto(m.id)
                            : handleSelectMember(m.id)
                        }
                      >
                        <span className={styles.memberActionText}>
                          {isTaggedOnCurrentPhoto ? "Added" : "Add"}
                        </span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {pageState === 1 && (
        <SubmissionForm
          photos={photos}
          tagsByPhoto={tagsByPhoto}
          teams={teams}
          pointAllocationTeams={pointAllocationTeams}
          eventDetails={eventDetails}
          pvpHandling={pvpHandling}
          pvpTargetTeamId={pvpTargetTeamId}
          onPvpHandlingChange={(value) => {
            setPvpHandling(value);
            if (value === "no") setPvpTargetTeamId("");
          }}
          onPvpTargetTeamChange={setPvpTargetTeamId}
          onEventDetailsChange={(field, value) =>
            setEventDetails((details) => ({ ...details, [field]: value }))
          }
        />
      )}
      {pageState === 2 && (
        <SubmissionPreview
          photos={photos}
          tagsByPhoto={tagsByPhoto}
          submitter={submitter}
          teams={pointAllocationTeams}
          eventDetails={eventDetails}
          isSubmitting={isSubmitting}
          submitError={submitError}
          onSubmit={() => {
            void handleSubmit();
          }}
        />
      )}

      {pageState < 2 && (
        <div className={styles.nextButtonWrapper}>
          <button
            disabled={!canContinue}
            onClick={() => {
              if (!canContinue) return;
              if (pageState === 0) setPendingTag(null);
              setPageState((state) => state + 1);
            }}
            className={styles.nextButton}
            style={{
              opacity: canContinue ? 1 : 0.4,
              cursor: canContinue ? "pointer" : "default",
            }}
          >
            <span className={styles.nextButtonText}>Next</span>
          </button>
        </div>
      )}
    </div>
  );
}
