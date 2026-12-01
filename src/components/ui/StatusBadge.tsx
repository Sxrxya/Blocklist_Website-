"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  StatusClearIcon,
  StatusDraftIcon,
  StatusRestrictedIcon,
  StatusWatchIcon,
} from "./Icons";

export type BadgeTone = "RESTRICTED" | "WATCH" | "POSSIBLE_MATCH" | "CLEAR" | "DRAFT";

const TONE_MAP: Record<
  BadgeTone,
  {
    label: string;
    classes: string;
    glowColor: string;
    Icon: React.ComponentType<{ size?: number; className?: string }>;
  }
> = {
  RESTRICTED: {
    label: "Restricted",
    classes:
      "bg-[#9F2F4A]/12 text-[#9F2F4A] border-[#9F2F4A]/35 dark:bg-[#9F2F4A]/30 dark:text-[#F6C4D0] dark:border-[#F6C4D0]/35",
    glowColor: "rgba(159, 47, 74, 0.25)",
    Icon: StatusRestrictedIcon,
  },
  WATCH: {
    label: "Watch",
    classes:
      "bg-[#5B4B8A]/12 text-[#5B4B8A] border-[#5B4B8A]/35 dark:bg-[#5B4B8A]/30 dark:text-[#D9D0F5] dark:border-[#D9D0F5]/35",
    glowColor: "rgba(91, 75, 138, 0.25)",
    Icon: StatusWatchIcon,
  },
  POSSIBLE_MATCH: {
    label: "Possible match",
    classes:
      "bg-[#5B4B8A]/14 text-[#5B4B8A] border-[#5B4B8A]/40 dark:bg-[#5B4B8A]/35 dark:text-[#D9D0F5] dark:border-[#D9D0F5]/40",
    glowColor: "rgba(91, 75, 138, 0.28)",
    Icon: StatusWatchIcon,
  },
  CLEAR: {
    label: "Clear",
    classes:
      "bg-[#1F6F54]/12 text-[#1F6F54] border-[#1F6F54]/35 dark:bg-[#1F6F54]/30 dark:text-[#B5EAD7] dark:border-[#B5EAD7]/35",
    glowColor: "rgba(31, 111, 84, 0.24)",
    Icon: StatusClearIcon,
  },
  DRAFT: {
    label: "Draft",
    classes:
      "bg-[#54666B]/12 text-[#54666B] border-[#54666B]/35 dark:bg-[#54666B]/30 dark:text-[#AFDDE5] dark:border-[#AFDDE5]/30",
    glowColor: "rgba(84, 102, 107, 0.22)",
    Icon: StatusDraftIcon,
  },
};

export function StatusBadge({
  tone,
  customLabel,
}: {
  tone: BadgeTone;
  customLabel?: string;
}) {
  const cfg = TONE_MAP[tone];
  const Icon = cfg.Icon;

  return (
    <motion.span
      initial={{ opacity: 0.85, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.03, boxShadow: `0 0 12px ${cfg.glowColor}` }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${cfg.classes}`}
    >
      <Icon size={12} />
      <span>{customLabel ?? cfg.label}</span>
    </motion.span>
  );
}
