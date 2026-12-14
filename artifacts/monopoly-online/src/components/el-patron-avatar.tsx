import { cn } from "@/lib/utils";

/**
 * "El Patrón": an invented mafia-boss avatar (not a real person). Curly hair, thick moustache,
 * open white shirt, gold chain and a cigar, in front of a sunset villa with palms.
 */
export function ElPatronAvatar({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("block h-full w-full", className)} role="img" aria-label="El Patrón">
      <defs>
        <linearGradient id="ep-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2B1B3D" />
          <stop offset=".55" stopColor="#B5473A" />
          <stop offset="1" stopColor="#F2A541" />
        </linearGradient>
        <linearGradient id="ep-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFE38A" />
          <stop offset="1" stopColor="#C98B14" />
        </linearGradient>
        <clipPath id="ep-clip">
          <circle cx="32" cy="32" r="31" />
        </clipPath>
      </defs>
      <g clipPath="url(#ep-clip)">
        <rect width="64" height="64" fill="url(#ep-sky)" />
        {/* sun and villa */}
        <circle cx="47" cy="27" r="7" fill="#FFD36B" opacity=".9" />
        <path d="M2 40h22v-7l6-4 6 4v7h26v24H2z" fill="#3A2230" opacity=".85" />
        <rect x="7" y="35" width="3" height="3" fill="#FFD36B" opacity=".8" />
        <rect x="13" y="35" width="3" height="3" fill="#FFD36B" opacity=".8" />
        {/* palms */}
        <path d="M54 44c0-7 1-12 3-16" stroke="#1E1424" strokeWidth="1.6" fill="none" />
        <path d="M57 28c-4-2-7-1-9 1 3 0 5 0 9-1zm0 0c3-3 6-3 8-2-3 1-5 1-8 2zm0 0c-1-3-4-5-7-5 2 2 4 3 7 5zm0 0c2-3 5-4 7-3-2 1-4 2-7 3z" fill="#1E1424" />
        <path d="M6 46c0-6-1-10-3-13" stroke="#1E1424" strokeWidth="1.4" fill="none" />
        <path d="M3 33c3-2 6-1 8 1-3 0-5 0-8-1zm0 0c-2-3-5-3-7-2 3 1 4 1 7 2zm0 0c1-3 4-4 6-4-2 2-3 3-6 4z" fill="#1E1424" />

        {/* body: white open shirt, dark jacket */}
        <path d="M10 64c1-10 9-15 22-15s21 5 22 15z" fill="#1D1D24" />
        <path d="M22 50c3-1 6-1.5 10-1.5s7 .5 10 1.5l-4 14H26z" fill="#F4F1EA" />
        <path d="M28 49l4 8 4-8" fill="#C9A57A" />
        {/* gold chain */}
        <path d="M25.5 50.5c2 5 4 7.5 6.5 7.5s4.5-2.5 6.5-7.5" fill="none" stroke="url(#ep-gold)" strokeWidth="1.6" strokeDasharray="1.6 .7" />
        <circle cx="32" cy="58.5" r="1.8" fill="url(#ep-gold)" />

        {/* neck and head */}
        <path d="M27 44h10v6c-2 1.5-8 1.5-10 0z" fill="#B9825A" />
        <ellipse cx="32" cy="33" rx="10.5" ry="12" fill="#C98F63" />
        <ellipse cx="21.6" cy="34" rx="1.8" ry="2.6" fill="#B9825A" />
        <ellipse cx="42.4" cy="34" rx="1.8" ry="2.6" fill="#B9825A" />
        {/* curly hair */}
        <path
          d="M21 31c-1-7 3-12 8-13 2-2 6-2 8 0 5 1 8 6 6 13-1-3-2-5-4-6-2 1-5 1-7 0-2 1-5 1-7 0-2 1-3 3-4 6z"
          fill="#17100C"
        />
        {[22.5, 26, 30, 34, 38, 41.5].map((x, i) => (
          <circle key={i} cx={x} cy={20.5 + (i % 2) * 1.6} r="2.6" fill="#17100C" />
        ))}
        {/* eyebrows and eyes */}
        <path d="M25.5 29.2c1.5-1 3.3-1 4.6-.2M33.9 29c1.3-.8 3.1-.8 4.6.2" stroke="#17100C" strokeWidth="1.3" strokeLinecap="round" fill="none" />
        <ellipse cx="28" cy="32" rx="1.1" ry=".9" fill="#1B120D" />
        <ellipse cx="36" cy="32" rx="1.1" ry=".9" fill="#1B120D" />
        {/* nose */}
        <path d="M32 32.5v4.5c-.8.6-1.8.7-2.4.4" stroke="#9C6A45" strokeWidth="1" fill="none" strokeLinecap="round" />
        {/* thick moustache */}
        <path d="M25.8 40.3c1.8-2.6 4-3.2 6.2-2 2.2-1.2 4.4-.6 6.2 2-2.2-.4-4.3-.4-6.2.3-1.9-.7-4-.7-6.2-.3z" fill="#17100C" />
        {/* stubble */}
        <path d="M23.5 38c1.5 5 4.5 7.5 8.5 7.5s7-2.5 8.5-7.5c-1 4.5-4 8.5-8.5 8.5s-7.5-4-8.5-8.5z" fill="#2A1C14" opacity=".35" />
        {/* cigar */}
        <rect x="35.5" y="41.2" width="8.5" height="1.9" rx=".9" fill="#6B3E1F" transform="rotate(-12 35.5 41.2)" />
        <rect x="42.6" y="39.3" width="1.4" height="1.9" fill="#E8C9A0" transform="rotate(-12 42.6 39.3)" />
        <circle cx="44.6" cy="39" r=".8" fill="#FF7A2E" />
        <path d="M45.5 37.5c1-1.5 0-2.5 1-4" stroke="#E6E1DA" strokeWidth=".8" fill="none" opacity=".7" strokeLinecap="round" />
      </g>
      <circle cx="32" cy="32" r="31" fill="none" stroke="url(#ep-gold)" strokeWidth="2" />
    </svg>
  );
}
