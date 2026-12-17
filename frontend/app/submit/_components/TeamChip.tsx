"use client";

import { useLayoutEffect, useRef } from "react";

import teamChipStyles from "./teamChip.module.css";

type Team = {
  id: string;
  name: string;
};

type TeamChipProps = {
  team: Team;
};

const BASE_FONT_SIZE = 12;
const MIN_FONT_SIZE = 4;

export function getTeamVariantClassName(name: string) {
  const normalizedName = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const teamKey = normalizedName.startsWith("f3") ? "f3" : normalizedName;
  return teamChipStyles[teamKey as keyof typeof teamChipStyles] ?? "";
}

export default function TeamChip({ team }: TeamChipProps) {
  const chipRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const variantClassName = getTeamVariantClassName(team.name);
  const className = [teamChipStyles.teamChip, variantClassName].filter(Boolean).join(" ");

  // Every chip has the same fixed size; long names shrink their text to fit instead.
  useLayoutEffect(() => {
    const chip = chipRef.current;
    const label = labelRef.current;
    if (!chip || !label) return;

    function fitLabel() {
      if (!chip || !label) return;
      label.style.fontSize = `${BASE_FONT_SIZE}px`;
      const chipStyles = getComputedStyle(chip);
      const availableWidth =
        chip.clientWidth -
        Number.parseFloat(chipStyles.paddingLeft) -
        Number.parseFloat(chipStyles.paddingRight);
      const textWidth = label.getBoundingClientRect().width;
      if (textWidth > availableWidth && textWidth > 0) {
        const fittedSize = (BASE_FONT_SIZE * availableWidth) / textWidth;
        label.style.fontSize = `${Math.max(MIN_FONT_SIZE, fittedSize)}px`;
      }
    }

    fitLabel();
    // Re-fit once web fonts finish loading, since they change the text width.
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) fitLabel();
    });
    return () => {
      cancelled = true;
    };
  }, [team.name]);

  return (
    <div ref={chipRef} className={className}>
      <span ref={labelRef} className={teamChipStyles.label}>
        {team.name}
      </span>
    </div>
  );
}
