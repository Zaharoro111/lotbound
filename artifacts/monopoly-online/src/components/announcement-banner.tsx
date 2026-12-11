import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { adminFetch, adminKeys, type Announcement } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

const DISMISSED_KEY = "lotbound-announcement-dismissed";

const TONE = {
  info: { icon: Info, box: "border-secondary/40 bg-secondary/10 text-foreground", mark: "text-secondary" },
  success: { icon: CheckCircle2, box: "border-[#2FB57A]/40 bg-[#2FB57A]/10 text-foreground", mark: "text-[#2FB57A]" },
  warning: { icon: TriangleAlert, box: "border-primary/50 bg-primary/10 text-foreground", mark: "text-primary" },
} as const;

export function AnnouncementBox({ announcement, onClose }: { announcement: Announcement; onClose?: () => void }) {
  const tone = TONE[announcement.tone] ?? TONE.info;
  const Icon = tone.icon;
  return (
    <div role="status" className={cn("flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm", tone.box)} data-testid="announcement-banner">
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", tone.mark)} />
      <p className="flex-1 whitespace-pre-line break-words">{announcement.text}</p>
      {onClose && (
        <button onClick={onClose} aria-label="Close" className="-m-1 p-1 rounded text-muted-foreground hover:text-foreground" data-testid="button-dismiss-announcement">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

/** The admin's message for everyone, shown at the top of the page until dismissed (per message). */
export function AnnouncementBanner() {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISSED_KEY);
    } catch {
      return null;
    }
  });
  const { data } = useQuery({
    queryKey: adminKeys.announcement,
    queryFn: () => adminFetch<{ announcement: Announcement | null }>("/announcement"),
    refetchInterval: 120_000,
    staleTime: 60_000,
  });
  const a = data?.announcement;
  if (!a) return null;
  const id = `${a.updatedAt}|${a.text}`;
  if (dismissed === id) return null;
  return (
    <div className="mx-auto max-w-[1400px] px-3 sm:px-6 pt-3">
      <AnnouncementBox
        announcement={a}
        onClose={() => {
          setDismissed(id);
          try {
            localStorage.setItem(DISMISSED_KEY, id);
          } catch {
            /* private mode: hide for this visit only */
          }
        }}
      />
    </div>
  );
}
