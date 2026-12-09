import React from "react";

interface CoinIconProps {
  className?: string;
  size?: number;
}

export function CoinIcon({ className = "w-5 h-5", size = 20 }: CoinIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 inline-block select-none ${className}`}
      aria-label="Coin icon (blue ring, gold center)"
    >
      <defs>
        {/* Blue Ring Gradient */}
        <linearGradient id="coin-blue-ring" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="40%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>

        {/* Gold Center Gradient */}
        <linearGradient id="coin-gold-center" x1="15%" y1="15%" x2="85%" y2="85%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="35%" stopColor="#f59e0b" />
          <stop offset="85%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>

        {/* Inner Gold Highlight */}
        <linearGradient id="coin-inner-highlight" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Outer Glow / Drop Shadow circle */}
      <circle cx="12" cy="12" r="11" fill="#1e3a8a" opacity="0.15" />

      {/* Outer Blue Ring */}
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="url(#coin-blue-ring)"
        strokeWidth="2.5"
        fill="#1e293b"
      />

      {/* Subtle Inner Ring border */}
      <circle cx="12" cy="12" r="8.2" stroke="#60a5fa" strokeWidth="0.6" opacity="0.8" />

      {/* Gold Center Circle */}
      <circle cx="12" cy="12" r="7.5" fill="url(#coin-gold-center)" />

      {/* Gold Center Highlight */}
      <circle cx="12" cy="12" r="7.5" fill="url(#coin-inner-highlight)" />

      {/* Dotted Coin Rim */}
      <circle
        cx="12"
        cy="12"
        r="5.8"
        stroke="#78350f"
        strokeWidth="0.6"
        strokeDasharray="1.2 1.2"
        opacity="0.6"
      />

      {/* Center Star / Emblem in light gold */}
      <path
        d="M12 7.8L12.95 10.25L15.5 10.55L13.55 12.25L14.15 14.75L12 13.45L9.85 14.75L10.45 12.25L8.5 10.55L11.05 10.25L12 7.8Z"
        fill="#ffffff"
        opacity="0.9"
      />
    </svg>
  );
}

export function CoinBadge({
  points,
  size = "md",
  className = "",
}: {
  points: number | string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizeClasses = {
    sm: "text-xs px-2 py-0.5 gap-1",
    md: "text-sm px-2.5 py-1 gap-1.5",
    lg: "text-base px-3.5 py-1.5 gap-2 font-bold",
  };

  const iconSizes = {
    sm: 14,
    md: 18,
    lg: 22,
  };

  return (
    <div
      className={`inline-flex items-center rounded-full font-bold bg-amber-50 text-amber-900 border border-amber-200/90 shadow-2xs ${sizeClasses[size]} ${className}`}
    >
      <CoinIcon size={iconSizes[size]} />
      <span className="font-extrabold tracking-tight">
        {typeof points === "number" ? points.toLocaleString() : points}
      </span>
    </div>
  );
}
