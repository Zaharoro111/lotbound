import { Skull, Sparkles } from "lucide-react";
import { Link } from "wouter";
import { activeEffect, useTemple } from "@/lib/temple-api";
import { useTempleT } from "@/lib/temple-i18n";
import { cn } from "@/lib/utils";

/** Small header chip while a temple blessing or curse is on the player; links to the Temple. */
export function TempleBadge() {
  const { tt, span } = useTempleT();
  const { data } = useTemple();
  const effect = activeEffect(data?.effect);
  if (!effect) return null;
  const blessed = effect.kind === "blessing";
  const left = span(Date.parse(effect.until) - Date.now());
  const label = `${blessed ? tt("blessing") : tt("curse")} · ${blessed ? "+15%" : "−15%"} · ${tt("left")} ${left}`;
  return (
    <Link href="/temple" title={label} aria-label={label} data-testid="badge-temple"
      className={cn("h-9 px-2.5 rounded-md border flex items-center gap-1.5 text-xs font-bold tabular",
        blessed ? "border-primary/50 bg-primary/10 text-primary" : "border-fuchsia-500/50 bg-fuchsia-500/10 text-fuchsia-300")}>
      {blessed ? <Sparkles className="h-4 w-4" /> : <Skull className="h-4 w-4" />}
      <span>{blessed ? "+15%" : "−15%"}</span>
      <span className="hidden 2xl:inline font-semibold opacity-80">{left}</span>
    </Link>
  );
}
