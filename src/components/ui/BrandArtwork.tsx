"use client";

import React from "react";

export function MountainLakeBackdrop({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
      viewBox={compact ? "0 0 1200 260" : "0 0 1200 700"}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="rerSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#002326" />
          <stop offset="55%" stopColor="#003135" />
          <stop offset="100%" stopColor="#024950" />
        </linearGradient>
        <linearGradient id="rerWater" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#024950" />
          <stop offset="100%" stopColor="#001B1E" />
        </linearGradient>
        <radialGradient id="rerMoon" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#AFDDE5" stopOpacity="0.92" />
          <stop offset="45%" stopColor="#0FA4AF" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#003135" stopOpacity="0" />
        </radialGradient>
      </defs>

      {compact ? (
        <>
          <rect width="1200" height="260" fill="url(#rerSky)" />
          <circle cx="980" cy="70" r="68" fill="url(#rerMoon)" />
          <circle cx="980" cy="70" r="18" fill="#E3F5F8" opacity="0.88" />
          <path d="M0 210 L180 120 L360 175 L590 95 L790 165 L1010 105 L1200 160 L1200 260 L0 260 Z" fill="#03565E" opacity="0.5" />
          <path d="M0 260 L140 165 L350 220 L560 140 L780 215 L990 145 L1200 205 L1200 260 Z" fill="#003135" opacity="0.78" />
        </>
      ) : (
        <>
          <rect width="1200" height="430" fill="url(#rerSky)" />
          <circle cx="880" cy="135" r="115" fill="url(#rerMoon)" />
          <circle cx="880" cy="135" r="34" fill="#E3F5F8" opacity="0.92" />
          <path d="M0 330 L160 220 L340 295 L540 195 L740 285 L950 205 L1200 290 L1200 430 L0 430 Z" fill="#03565E" opacity="0.55" />
          <path d="M0 375 L220 260 L410 345 L640 245 L830 330 L1040 250 L1200 325 L1200 430 L0 430 Z" fill="#024950" opacity="0.85" />
          <path d="M0 430 L130 345 L320 395 L510 325 L710 400 L920 335 L1110 390 L1200 355 L1200 430 Z" fill="#003135" />
          <rect y="430" width="1200" height="270" fill="url(#rerWater)" />
          <path d="M0 430 L130 510 L320 465 L510 530 L710 460 L920 520 L1110 470 L1200 500 L1200 430 Z" fill="#00272B" opacity="0.65" />
          <ellipse cx="880" cy="465" rx="36" ry="6" fill="#AFDDE5" opacity="0.35" className="animate-ripple" />
          <ellipse cx="880" cy="496" rx="50" ry="5" fill="#0FA4AF" opacity="0.24" className="animate-ripple" />
          <line x1="120" y1="470" x2="380" y2="470" stroke="#AFDDE5" strokeWidth="1.2" opacity="0.22" className="animate-ripple" />
          <line x1="480" y1="515" x2="760" y2="515" stroke="#0FA4AF" strokeWidth="1.2" opacity="0.2" className="animate-ripple" />
        </>
      )}
    </svg>
  );
}
