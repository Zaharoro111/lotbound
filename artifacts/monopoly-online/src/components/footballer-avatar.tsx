import { useId } from "react";
import { FOOTBALLERS } from "@/lib/footballers";
import { cn } from "@/lib/utils";

/** A round avatar: the back of the player's national-team shirt with his name and number. */
export function FootballerAvatar({ id, className }: { id: string; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const f = FOOTBALLERS[id];
  if (!f) return <div className={cn("h-full w-full rounded-full bg-emerald-900", className)} />;
  const clip = `fc-${uid}`;
  const pat = `fp-${uid}`;
  const fill = f.pattern ? `url(#${pat})` : f.shirt;
  const nameSize = f.short.length > 10 ? 6.5 : f.short.length > 7 ? 8 : 9.5;
  return (
    <svg viewBox="0 0 100 100" className={cn("block h-full w-full", className)} role="img" aria-label={f.en}>
      <defs>
        <clipPath id={clip}><circle cx="50" cy="50" r="50" /></clipPath>
        {f.pattern === "stripes" && (
          <pattern id={pat} width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill={f.trim} />
            <rect width="8" height="16" fill={f.shirt} />
          </pattern>
        )}
        {f.pattern === "checks" && (
          <pattern id={pat} width="14" height="14" patternUnits="userSpaceOnUse">
            <rect width="14" height="14" fill={f.shirt} />
            <rect width="7" height="7" fill={f.trim} />
            <rect x="7" y="7" width="7" height="7" fill={f.trim} />
          </pattern>
        )}
        <radialGradient id={`${clip}-bg`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#2F855A" />
          <stop offset="100%" stopColor="#123524" />
        </radialGradient>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect width="100" height="100" fill={`url(#${clip}-bg)`} />
        {/* pitch lines */}
        <circle cx="50" cy="104" r="26" fill="none" stroke="#ffffff22" strokeWidth="1.5" />
        <line x1="0" y1="78" x2="100" y2="78" stroke="#ffffff1a" strokeWidth="1.5" />
        {/* shirt */}
        <path
          d="M30 18 L41 13 Q50 19 59 13 L70 18 L90 32 L82 46 L72 41 L72 92 L28 92 L28 41 L18 46 L10 32 Z"
          fill={fill}
          stroke={f.trim}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M41 13 Q50 19 59 13" fill="none" stroke={f.trim} strokeWidth="3" />
        <path d="M10 32 L18 46 M90 32 L82 46" stroke={f.trim} strokeWidth="4" />
        {/* name and number on the back */}
        <rect x="31" y="27" width="38" height="12" rx="3" fill={f.pattern ? "#00000055" : "transparent"} />
        <text x="50" y="36" textAnchor="middle" fontSize={nameSize} fontWeight="800" fill={f.ink} fontFamily="system-ui, sans-serif" letterSpacing="0.3">
          {f.short}
        </text>
        <text x="50" y="74" textAnchor="middle" fontSize="34" fontWeight="900" fill={f.ink} stroke={f.pattern ? "#00000066" : "none"} strokeWidth="1" fontFamily="system-ui, sans-serif">
          {f.number}
        </text>
        {f.legend && <text x="50" y="88" textAnchor="middle" fontSize="9" fill="#FCD34D">★★★</text>}
      </g>
    </svg>
  );
}
