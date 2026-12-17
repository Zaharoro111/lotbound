import { Suspense, lazy, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { MusicToggle } from "@/components/winter-decor";
import { Link, useLocation } from "wouter";
import { BookOpen, Coins, Crown, Gem, LayoutGrid, Settings, ShieldCheck, ShoppingBag, Ticket, Trophy, Users, Church, Grid3x3, Languages, AlertTriangle, RotateCcw, Backpack } from "lucide-react";
import { InventoryBadge, PackWatcher } from "@/components/packs";
import { useGetCurrentPlayer } from "@workspace/api-client-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useI18n } from "@/lib/i18n-context";
import { LANGS } from "@/lib/i18n";
import { AvatarArtwork } from "@/components/avatar-artwork";
import { cn } from "@/lib/utils";

// The help center carries long articles in six languages; it loads on its own.
import { AnnouncementBanner } from "@/components/announcement-banner";
import { GlobalChat } from "@/components/global-chat";
import { TempleBadge } from "@/components/temple-badge";

import { ContactButton, ContactLinks } from "@/components/contact-links";
import { ReportBugButton } from "@/components/report-bug";

const HelpCenter = lazy(() => import("@/components/help-center").then((m) => ({ default: m.HelpCenter })));

function HelpCenterPlaceholder() {
  return (
    <span className="h-9 px-2.5 rounded-md border border-border bg-card/70 flex items-center text-muted-foreground" aria-hidden>
      <BookOpen className="h-4 w-4 text-primary" />
    </span>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 shrink-0" data-testid="link-home">
      <div className="relative h-9 w-9 rounded-md gold-btn grid place-items-center rotate-45">
        <div className="-rotate-45 font-display text-[15px] leading-none">L</div>
      </div>
      <div className="leading-none hidden sm:block">
        <div className="font-display text-[15px] tracking-wide">LOTBOUND</div>
        <div className="text-[10px] uppercase tracking-[0.2em] text-primary mt-1">City of Deals</div>
      </div>
    </Link>
  );
}

/** 10 000 000 → "10M" for the narrow header; the exact amount is in the tooltip. */
function compactNumber(n: number): string {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

/**
 * Switches the top menu to icons when its labels would not fit next to the logo and the
 * coins, language and profile controls. Measured, not guessed from the window width, so it
 * also holds with more items (admins), longer translations or browser zoom.
 */
const UNCOMPACT_MARGIN = 32;

function useCompactNav(items: number, lang: string) {
  const navRef = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  const fullWidth = useRef(0);

  useLayoutEffect(() => {
    // Items or language changed: measure the labelled menu again.
    fullWidth.current = 0;
    setCompact(false);
  }, [items, lang]);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const check = () => {
      const available = nav.clientWidth;
      if (!available) return;
      if (!compact) {
        fullWidth.current = nav.scrollWidth;
        if (nav.scrollWidth > available + 1) setCompact(true);
      } else if (fullWidth.current && fullWidth.current + UNCOMPACT_MARGIN <= available) {
        // The compact menu has smaller gaps and margin, so it gets a little wider room. Without
        // this margin, widths in that gap flipped labels on and off on every frame, and the
        // endless re-rendering kept lazily loaded pages from ever showing.
        setCompact(false);
      }
    };
    check();
    // Web fonts change label widths after the first paint.
    void document.fonts?.ready.then(check);
    const observer = new ResizeObserver(check);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [compact, items, lang]);

  return { navRef, compact };
}

export function Shell({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useI18n();
  const [loc] = useLocation();
  const { data: me } = useGetCurrentPlayer();
  const isGame = loc.startsWith("/game");
  const nav = [
    { href: "/", label: t("nav_lobby"), icon: LayoutGrid },
    { href: "/leaderboard", label: t("nav_leaderboard"), icon: Trophy },
    { href: "/store", label: t("nav_store"), icon: ShoppingBag },
    { href: "/inventory", label: t("nav_inventory"), icon: Backpack },
    { href: "/battle-pass", label: t("nav_battle_pass"), icon: Ticket },
    { href: "/clans", label: t("nav_clans"), icon: Users },
    { href: "/temple", label: t("nav_temple"), icon: Church },
    { href: "/tictactoe", label: t("nav_ttt"), icon: Grid3x3 },
    { href: "/settings", label: t("nav_settings"), icon: Settings },
    ...(me && me.role !== "player" ? [{ href: "/admin", label: t("nav_admin"), icon: ShieldCheck }] : []),
  ];
  const active = (h: string) => (h === "/" ? loc === "/" || loc.startsWith("/game") : loc.startsWith(h));
  const { navRef, compact } = useCompactNav(nav.length, lang);

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto max-w-[1840px] px-3 sm:px-6 h-16 flex items-center gap-4">
          <Logo />
          <nav ref={navRef} className={cn("hidden lg:flex flex-1 min-w-0 items-center", compact ? "gap-0.5 ms-1" : "gap-1 ms-3")}>
            {nav.map((n) => (
              <Link key={n.href} href={n.href} data-testid={`link-nav-${n.href.slice(1) || "lobby"}`} title={n.label} aria-label={n.label}
                className={cn("relative shrink-0 py-2 rounded-md text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors",
                  compact ? "px-2.5" : "px-3",
                  active(n.href) ? "text-foreground bg-muted" : "text-muted-foreground hover:text-foreground")}>
                <n.icon className={cn("h-4 w-4", active(n.href) && "text-primary")} />
                {/* Labels show only when the whole menu fits; otherwise icons, with the name on hover. */}
                <span className={cn(compact && "sr-only")}>{n.label}</span>
                {active(n.href) && <span className="absolute inset-x-3 -bottom-[13px] h-[2px] bg-primary rounded-full" />}
              </Link>
            ))}
          </nav>
          <div className="ms-auto shrink-0 flex items-center gap-2">
            <InventoryBadge />
            {me && (
              <div className="hidden sm:flex items-center gap-1 rounded-full border border-border bg-card/70 ps-1 pe-3 py-1 text-sm tabular" title={`${me.coins.toLocaleString()} · ${me.gems.toLocaleString()}`}>
                <span className="flex items-center gap-1.5 px-2"><Coins className="h-4 w-4 text-primary" /><span data-testid="text-coins" className="hidden 2xl:inline">{me.coins.toLocaleString()}</span><span className="2xl:hidden">{compactNumber(me.coins)}</span></span>
                <span className="h-4 w-px bg-border" />
                <span className="flex items-center gap-1.5 px-2"><Gem className="h-4 w-4 text-secondary" /><span data-testid="text-gems">{me.gems.toLocaleString()}</span></span>
              </div>
            )}
            {me && <TempleBadge />}
            <ContactButton />
            {me && <ReportBugButton />}
            <MusicToggle />
            <Suspense fallback={<HelpCenterPlaceholder />}>
              <HelpCenter />
            </Suspense>
            <DropdownMenu>
              <DropdownMenuTrigger className="h-9 px-2.5 rounded-md border border-border bg-card/70 flex items-center gap-1.5 text-xs font-bold" data-testid="button-language">
                <Languages className="h-4 w-4 text-secondary" />{LANGS.find((l) => l.code === lang)?.short}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {LANGS.map((l) => (
                  <DropdownMenuItem key={l.code} onClick={() => setLang(l.code)} data-testid={`menu-lang-${l.code}`}
                    className={cn(l.code === lang && "text-primary")}>
                    <span className="w-7 text-[10px] font-bold text-muted-foreground">{l.short}</span>{l.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {me && (
              <Link href="/settings" className="flex items-center gap-2" data-testid="link-profile">
                <Avatar name={me.username} vip={me.isVip} avatar={me.equippedAvatar} frame={me.equippedAvatarFrame} effect={me.equippedAvatarEffect} />
                <div className="hidden 2xl:block leading-tight">
                  <div className="text-sm font-bold flex items-center gap-1"><span className={nicknameEffectClass(me.equippedNicknameEffect)}>{me.username}</span>{me.isVip && <Crown className="h-3.5 w-3.5 text-primary" />}</div>
                  <div className="text-[11px] text-muted-foreground">{t("level")} {me.level} · {me.rating}</div>
                </div>
              </Link>
            )}
          </div>
        </div>
      </header>
      {!isGame && <AnnouncementBanner />}
      <main className={cn("flex-1", isGame ? "pb-3" : "pb-20 lg:pb-0")}>{children}{!isGame && <ContactLinks className="mx-auto max-w-3xl px-4 py-8" />}</main>
      <PackWatcher />
      {!isGame && <GlobalChat />}
      {!isGame && <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background/95 backdrop-blur grid" style={{ gridTemplateColumns: `repeat(${nav.length}, 1fr)` }}>
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className={cn("flex min-w-0 flex-col items-center gap-1 py-2.5 font-semibold", nav.length > 8 ? "text-[9px]" : "text-[10px]", active(n.href) ? "text-primary" : "text-muted-foreground")}>
            <n.icon className="h-5 w-5 shrink-0" /><span className="block max-w-full truncate px-0.5">{n.label}</span>
          </Link>
        ))}
      </nav>}
    </div>
  );
}

export function Avatar({ name, vip, color, size = 36, avatar, frame, effect }: { name: string; vip?: boolean; color?: string; size?: number; avatar?: string; frame?: string; effect?: string }) {
  const hasArtwork = !!avatar && avatar !== "none" && avatar !== "default";
  return (
    <div className={cn("relative rounded-full grid place-items-center font-display text-background shrink-0", vip && "ring-2 ring-primary ring-offset-2 ring-offset-background", avatarFrameClass(frame))}
      style={{ width: size, height: size, fontSize: size * 0.38, background: color ?? "linear-gradient(135deg,#4D9FEC,#2c6fb8)" }}>
      {hasArtwork ? <AvatarArtwork slug={avatar!} className="absolute inset-0 z-0" /> : <span className="relative z-10">{name.slice(0, 2).toUpperCase()}</span>}
      {effect && effect !== "none" && <span className={cn("pointer-events-none absolute -inset-[20%] rounded-full", avatarEffectClass(effect))} aria-hidden="true" />}
    </div>
  );
}

export function nicknameEffectClass(effect?: string): string {
  if (!effect || effect === "none") return "";
  if (effect.includes("neon")) return "nickname-effect-neon";
  if (effect.includes("aurora")) return "nickname-effect-aurora";
  if (effect.includes("golden") || effect.includes("solar")) return "nickname-effect-gold";
  return "";
}

function avatarEffectClass(effect: string): string {
  if (effect.includes("orbit")) return "avatar-effect-orbit";
  if (effect.includes("prism")) return "avatar-effect-prism";
  return "";
}

function avatarFrameClass(frame?: string): string {
  if (!frame || frame === "none") return "";
  if (frame.includes("clan_champion")) return "avatar-frame-clan-gold";
  if (frame.includes("clan_runnerup")) return "avatar-frame-clan-silver";
  if (frame.includes("clan_third")) return "avatar-frame-clan-bronze";
  if (frame.includes("phoenix")) return "avatar-frame-phoenix";
  if (frame.includes("starlight")) return "avatar-frame-starlight";
  if (frame.includes("celestial")) return "avatar-frame-celestial";
  return "";
}

export function PageHeader({ kicker, title, sub, right }: { kicker?: string; title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end gap-4 justify-between mb-8 rise">
      <div>
        {kicker && <div className="text-[11px] uppercase tracking-[0.3em] text-primary font-bold mb-2">{kicker}</div>}
        <h1 className="text-3xl md:text-4xl">{title}</h1>
        {sub && <p className="text-muted-foreground mt-2 max-w-2xl">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div className="panel p-10 flex flex-col items-center text-center gap-3">
      <AlertTriangle className="h-8 w-8 text-destructive" />
      <div className="font-display text-lg">{t("error_title")}</div>
      <button onClick={onRetry} className="mt-2 px-4 py-2 rounded-md border border-border flex items-center gap-2 text-sm hover:bg-muted" data-testid="button-retry">
        <RotateCcw className="h-4 w-4" />{t("retry")}
      </button>
    </div>
  );
}

export function formatRentoriaMoney(v: number): string {
  return `${Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")}$`;
}

export function Money({ v, className }: { v: number; className?: string }) {
  return <span className={cn("tabular font-mono", className)}>{formatRentoriaMoney(v)}</span>;
}

export function errMsg(e: unknown): string {
  if (e && typeof e === "object") {
    const o = e as { data?: { error?: string; message?: string }; message?: string };
    return o.data?.error ?? o.data?.message ?? o.message ?? "Error";
  }
  return "Error";
}
