import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { GamePlayer } from "@workspace/api-client-react";
import { sfx } from "@/lib/sfx";
import { AvatarArtwork } from "@/components/avatar-artwork";

function hasAvatar(avatar?: string | null): boolean {
  return !!avatar && avatar !== "none" && avatar !== "default";
}

/**
 * Player tokens drawn in one overlay above the board.
 *
 * Tokens are positioned with transforms written straight to the DOM from a
 * requestAnimationFrame loop, so a move never re-renders the board and runs at
 * the screen's refresh rate. A move is a chain of hops, one per tile; a long
 * teleport (jail, event cards) is a single high arc instead of a walk.
 */

const TILE_COUNT = 42;
/** Longest forward move that is walked tile by tile (two dice = 12). */
const MAX_WALK_FORWARD = 12;
/** Longest backward move that is walked ("go back 3" cards). */
const MAX_WALK_BACKWARD = 3;
const STEP_MS = 230;
const FAST_STEP_MS = 185;
const JUMP_MS = 760;
/** Hop height as a share of the smaller tile side. */
const STEP_HOP = 0.32;
const JUMP_HOP = 1.1;
/** How fast resting tokens glide into their slot (per second). */
const SETTLE_RATE = 14;
/** Wait this long after a new dice roll so the dice settle before the token moves. */
const DICE_DELAY_MS = 750;
const FLOAT_MS = 1700;

function shortMoney(n: number): string {
  const v = Math.abs(n);
  const body = v >= 1_000_000 ? `${+(v / 1_000_000).toFixed(1)}M` : v >= 1000 ? `${Math.round(v / 1000)}T` : `${v}`;
  return `${n < 0 ? "−" : "+"}${body}`;
}

type Geo = { x: number; y: number; w: number; h: number };
type Segment = { to: number; ms: number; hop: number };
type Walk = { start: number; fromTile: number; fromDx: number; fromDy: number; segs: Segment[] };
type Token = {
  tile: number;
  x: number;
  y: number;
  scale: number;
  placed: boolean;
  walk: Walk | null;
  /** Index of the hop being played, to tap a sound once per landing. */
  seg: number;
  /** Money changes that wait until the token arrives. */
  pendingCash: number[];
};
type Float = { key: number; playerId: number; x: number; y: number; amount: number };
type TokenEls = { outer: HTMLDivElement | null; lift: HTMLDivElement | null; shadow: HTMLDivElement | null };

const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function route(from: number, to: number, reduced: boolean): Segment[] {
  if (from === to) return [];
  const forward = (to - from + TILE_COUNT) % TILE_COUNT;
  const backward = (from - to + TILE_COUNT) % TILE_COUNT;
  const walk = (count: number, dir: 1 | -1) => {
    const ms = reduced ? 70 : count > 7 ? FAST_STEP_MS : STEP_MS;
    const segs: Segment[] = [];
    let pos = from;
    for (let i = 0; i < count; i += 1) {
      pos = (pos + dir + TILE_COUNT) % TILE_COUNT;
      segs.push({ to: pos, ms, hop: reduced ? 0 : STEP_HOP });
    }
    return segs;
  };
  if (forward <= MAX_WALK_FORWARD) return walk(forward, 1);
  if (backward <= MAX_WALK_BACKWARD) return walk(backward, -1);
  return [{ to, ms: reduced ? 200 : JUMP_MS, hop: reduced ? 0 : JUMP_HOP }];
}

/** Offset of a token inside its tile when several tokens share it. */
function slot(index: number, count: number, g: Geo): { dx: number; dy: number; scale: number } {
  if (count <= 1) return { dx: 0, dy: 0, scale: 1 };
  if (count === 2) {
    const horizontal = g.w >= g.h;
    const d = 0.2 * (horizontal ? g.w : g.h) * (index === 0 ? -1 : 1);
    return { dx: horizontal ? d : 0, dy: horizontal ? 0 : d, scale: 0.86 };
  }
  if (count <= 4) {
    const sx = index % 2 === 0 ? -1 : 1;
    const sy = index < 2 ? -1 : 1;
    return { dx: sx * 0.2 * g.w, dy: sy * 0.2 * g.h, scale: 0.74 };
  }
  const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
  const r = 0.26 * Math.min(g.w, g.h);
  return { dx: Math.cos(angle) * r, dy: Math.sin(angle) * r, scale: 0.62 };
}

function walkTotal(walk: Walk) {
  return walk.segs.reduce((sum, s) => sum + s.ms, 0);
}

/** Index of the segment being played and its progress 0..1, or null when done. */
function walkProgress(walk: Walk, now: number): { k: number; t: number } | null {
  let elapsed = now - walk.start;
  for (let k = 0; k < walk.segs.length; k += 1) {
    const seg = walk.segs[k]!;
    if (elapsed < seg.ms) return { k, t: Math.max(0, elapsed) / seg.ms };
    elapsed -= seg.ms;
  }
  return null;
}

export function BoardTokens({
  players,
  tileRefs,
  containerRef,
  rollKey,
  onMovingChange,
}: {
  players: GamePlayer[];
  tileRefs: RefObject<(HTMLElement | null)[]>;
  containerRef: RefObject<HTMLElement | null>;
  /** Changes on every dice roll; moves that come with a roll wait for the dice. */
  rollKey?: string;
  /** Called with the ids of players whose token is still on its way. */
  onMovingChange?: (movingPlayerIds: number[]) => void;
}) {
  const alive = players.filter((p) => !p.isBankrupt);
  const tokensRef = useRef(new Map<number, Token>());
  const elsRef = useRef(new Map<number, TokenEls>());
  const geoRef = useRef<Geo[]>([]);
  const frameRef = useRef<number | null>(null);
  const lastFrameRef = useRef(0);
  const reducedRef = useRef(false);
  const rollKeyRef = useRef(rollKey);
  const cashRef = useRef(new Map<number, number>());
  const reportedRef = useRef("");
  const onMovingRef = useRef(onMovingChange);
  onMovingRef.current = onMovingChange;
  const [floats, setFloats] = useState<Float[]>([]);
  const floatKeyRef = useRef(0);
  const mountedRef = useRef(true);

  const reportMoving = () => {
    const ids = [...tokensRef.current].filter(([, tok]) => tok.walk).map(([id]) => id).sort((a, b) => a - b);
    const key = ids.join(",");
    if (key === reportedRef.current) return;
    reportedRef.current = key;
    onMovingRef.current?.(ids);
  };

  const spawnFloat = (playerId: number, amount: number) => {
    const tok = tokensRef.current.get(playerId);
    if (!tok || !tok.placed || amount === 0) return;
    const g = geoRef.current[tok.tile];
    const key = (floatKeyRef.current += 1);
    const baseY = tok.y - (g ? Math.min(g.w, g.h) * 0.35 : 20);
    const x = tok.x;
    setFloats((list) => {
      const stacked = list.filter((f) => f.playerId === playerId).length;
      return [...list, { key, playerId, x, y: baseY - stacked * 20, amount }];
    });
    if (amount > 0) sfx.coin();
    else sfx.pay();
    window.setTimeout(() => {
      if (mountedRef.current) setFloats((list) => list.filter((f) => f.key !== key));
    }, FLOAT_MS);
  };

  const measure = () => {
    const els = tileRefs.current ?? [];
    const geo: Geo[] = [];
    for (let i = 0; i < TILE_COUNT; i += 1) {
      const el = els[i];
      if (!el) continue;
      geo[i] = {
        x: el.offsetLeft + el.offsetWidth / 2,
        y: el.offsetTop + el.offsetHeight / 2,
        w: el.offsetWidth,
        h: el.offsetHeight,
      };
    }
    geoRef.current = geo;
  };

  /** Where every token wants to rest: its destination tile plus its slot there. */
  const restTargets = () => {
    const byTile = new Map<number, number[]>();
    const ids = [...tokensRef.current.keys()].sort((a, b) => a - b);
    for (const id of ids) {
      const tok = tokensRef.current.get(id)!;
      const dest = tok.walk ? tok.walk.segs[tok.walk.segs.length - 1]!.to : tok.tile;
      const list = byTile.get(dest) ?? [];
      list.push(id);
      byTile.set(dest, list);
    }
    const out = new Map<number, { tile: number; x: number; y: number; scale: number }>();
    for (const [tile, list] of byTile) {
      const g = geoRef.current[tile];
      if (!g) continue;
      list.forEach((id, index) => {
        const s = slot(index, list.length, g);
        out.set(id, { tile, x: g.x + s.dx, y: g.y + s.dy, scale: s.scale });
      });
    }
    return out;
  };

  const frame = (now: number) => {
    frameRef.current = null;
    const dt = Math.min(0.05, Math.max(0, (now - (lastFrameRef.current || now)) / 1000));
    lastFrameRef.current = now;
    const geo = geoRef.current;
    const rest = restTargets();
    let busy = false;
    const arrivals: (() => void)[] = [];

    for (const [id, tok] of tokensRef.current) {
      const els = elsRef.current.get(id);
      const target = rest.get(id);
      if (!els?.outer || !els.lift || !target) {
        // Nothing to draw (yet): still finish the move on time so the game never waits on it.
        if (tok.walk && !walkProgress(tok.walk, now)) {
          tok.tile = tok.walk.segs[tok.walk.segs.length - 1]!.to;
          tok.walk = null;
          tok.pendingCash = [];
        } else if (tok.walk) busy = true;
        continue;
      }
      let lift = 0;
      let airScale = 1;

      if (!tok.placed) {
        tok.x = target.x;
        tok.y = target.y;
        tok.scale = target.scale;
        tok.placed = true;
        els.outer.style.opacity = "1";
      }

      if (tok.walk) {
        const walk = tok.walk;
        const p = walkProgress(walk, now);
        if (!p) {
          const last = walk.segs[walk.segs.length - 1]!;
          tok.tile = last.to;
          tok.walk = null;
          tok.seg = -1;
          tok.x = target.x;
          tok.y = target.y;
          if (last.hop > STEP_HOP) sfx.land();
          else sfx.step();
          const cash = tok.pendingCash.splice(0);
          if (cash.length) {
            const total = cash.reduce((a, b) => a + b, 0);
            arrivals.push(() => spawnFloat(id, total));
          }
        } else {
          busy = true;
          if (p.k > tok.seg) {
            if (tok.seg >= 0) sfx.step();
            tok.seg = p.k;
          }
          const seg = walk.segs[p.k]!;
          const fromTile = p.k === 0 ? walk.fromTile : walk.segs[p.k - 1]!.to;
          tok.tile = fromTile;
          const a = geo[fromTile];
          const b = geo[seg.to];
          if (a && b) {
            const ax = a.x + (p.k === 0 ? walk.fromDx : 0);
            const ay = a.y + (p.k === 0 ? walk.fromDy : 0);
            const isLast = p.k === walk.segs.length - 1;
            const bx = isLast ? target.x : b.x;
            const by = isLast ? target.y : b.y;
            const e = seg.hop > 0 && seg.ms >= JUMP_MS ? easeInOutCubic(p.t) : easeInOutSine(p.t);
            tok.x = ax + (bx - ax) * e;
            tok.y = ay + (by - ay) * e;
            const arc = Math.sin(Math.PI * p.t);
            lift = -arc * seg.hop * Math.min(b.w, b.h);
            airScale = 1 + arc * (seg.hop > STEP_HOP ? 0.22 : 0.08);
            const goal = isLast ? target.scale : 1;
            tok.scale += (goal - tok.scale) * Math.min(1, dt * SETTLE_RATE);
          }
        }
      }

      if (!tok.walk) {
        const k = 1 - Math.exp(-dt * SETTLE_RATE);
        tok.x += (target.x - tok.x) * k;
        tok.y += (target.y - tok.y) * k;
        tok.scale += (target.scale - tok.scale) * k;
        if (Math.abs(target.x - tok.x) > 0.3 || Math.abs(target.y - tok.y) > 0.3 || Math.abs(target.scale - tok.scale) > 0.005) {
          busy = true;
        } else {
          tok.x = target.x;
          tok.y = target.y;
          tok.scale = target.scale;
        }
      }

      els.outer.style.transform = `translate3d(${tok.x}px, ${tok.y}px, 0)`;
      els.outer.style.zIndex = tok.walk ? "3" : "1";
      els.lift.style.transform = `translate3d(0, ${lift}px, 0) scale(${tok.scale * airScale})`;
      if (els.shadow) {
        const h = Math.min(1, -lift / 40);
        els.shadow.style.transform = `translate(-50%, -50%) scale(${tok.scale * (1 - h * 0.45)})`;
        els.shadow.style.opacity = String(0.55 - h * 0.35);
      }
    }

    if (busy) frameRef.current = requestAnimationFrame(frame);
    else lastFrameRef.current = 0;
    reportMoving();
    arrivals.forEach((fn) => fn());
  };

  const elsFor = (id: number) => {
    let els = elsRef.current.get(id);
    if (!els) {
      els = { outer: null, lift: null, shadow: null };
      elsRef.current.set(id, els);
    }
    return els;
  };

  const kick = () => {
    if (frameRef.current === null) frameRef.current = requestAnimationFrame(frame);
  };

  // Track players and start walks when their server position changes.
  const signature = alive.map((p) => `${p.id}:${p.position}`).join("|");
  useLayoutEffect(() => {
    const reduced = reducedRef.current;
    const rolled = rollKey !== undefined && rollKeyRef.current !== undefined && rollKey !== rollKeyRef.current;
    rollKeyRef.current = rollKey;
    if (rolled) sfx.dice();
    const now = performance.now() + (rolled && !reduced ? DICE_DELAY_MS : 0);
    const ids = new Set(alive.map((p) => p.id));
    for (const id of [...tokensRef.current.keys()]) {
      if (!ids.has(id)) tokensRef.current.delete(id);
    }
    for (const p of alive) {
      const tok = tokensRef.current.get(p.id);
      if (!tok) {
        tokensRef.current.set(p.id, { tile: p.position, x: 0, y: 0, scale: 1, placed: false, walk: null, seg: -1, pendingCash: [] });
        continue;
      }
      const dest = tok.walk ? tok.walk.segs[tok.walk.segs.length - 1]!.to : tok.tile;
      if (dest === p.position) continue;

      if (tok.walk) {
        // New target mid-move: finish the current hop, then head for the new tile.
        const progress = walkProgress(tok.walk, performance.now());
        const k = progress?.k ?? tok.walk.segs.length - 1;
        const kept = tok.walk.segs.slice(0, k + 1);
        tok.walk.segs = kept.concat(route(kept[kept.length - 1]!.to, p.position, reduced));
      } else {
        const g = geoRef.current[tok.tile];
        tok.walk = {
          start: now,
          fromTile: tok.tile,
          fromDx: g ? tok.x - g.x : 0,
          fromDy: g ? tok.y - g.y : 0,
          segs: route(tok.tile, p.position, reduced),
        };
        if (walkTotal(tok.walk) === 0) tok.walk = null;
        tok.seg = -1;
      }
    }
    reportMoving();
    kick();
  }, [signature, rollKey]);

  // Money changes float up from the token; a moving token shows them on arrival.
  const cashSignature = alive.map((p) => `${p.id}:${p.cash}`).join("|");
  useLayoutEffect(() => {
    const seen = new Set<number>();
    for (const p of alive) {
      seen.add(p.id);
      const before = cashRef.current.get(p.id);
      cashRef.current.set(p.id, p.cash);
      if (before === undefined || before === p.cash) continue;
      const tok = tokensRef.current.get(p.id);
      if (tok?.walk) tok.pendingCash.push(p.cash - before);
      else spawnFloat(p.id, p.cash - before);
    }
    for (const id of [...cashRef.current.keys()]) if (!seen.has(id)) cashRef.current.delete(id);
  }, [cashSignature]);

  // Measure tiles now and whenever the board changes size.
  useLayoutEffect(() => {
    reducedRef.current = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    measure();
    kick();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      measure();
      // Resting tokens jump straight to their new spot instead of sliding.
      const rest = restTargets();
      for (const [id, tok] of tokensRef.current) {
        const r = rest.get(id);
        if (!tok.walk && r) {
          tok.x = r.x;
          tok.y = r.y;
        }
      }
      kick();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  return (
    <div className="absolute inset-0 z-30 pointer-events-none overflow-visible" aria-hidden>
      {alive.map((p) => (
        <div
          key={p.id}
          ref={(outer) => {
            elsFor(p.id).outer = outer;
            if (outer) kick();
          }}
          className="absolute left-0 top-0 will-change-transform"
          style={{ opacity: 0 }}
          data-testid={`token-${p.id}`}
        >
          <div
            ref={(shadow) => {
              elsFor(p.id).shadow = shadow;
            }}
            className="absolute left-0 top-0 rounded-full bg-black/60 blur-[3px]"
            style={{
              width: "clamp(22px, 2.9vw, 42px)",
              height: "clamp(22px, 2.9vw, 42px)",
              transform: "translate(-50%, -50%)",
            }}
          />
          <div
            ref={(lift) => {
              elsFor(p.id).lift = lift;
            }}
            className="absolute left-0 top-0 will-change-transform"
          >
            <div
              className="relative overflow-hidden -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] grid place-items-center font-display text-white shadow-[0_3px_10px_rgba(0,0,0,0.65)]"
              style={{
                width: "clamp(28px, 3.6vw, 52px)",
                height: "clamp(28px, 3.6vw, 52px)",
                // With an avatar the border carries the player's colour so tokens stay tellable apart.
                borderColor: hasAvatar(p.avatar) ? p.color : "#FFFFFF",
                background: `radial-gradient(circle at 35% 30%, ${p.color}, #0B1220 140%)`,
                fontSize: "clamp(12px, 1.44vw, 22px)",
              }}
            >
              {hasAvatar(p.avatar) ? <AvatarArtwork slug={p.avatar!} className="absolute inset-0" /> : p.username[0]?.toUpperCase()}
            </div>
          </div>
        </div>
      ))}
      <AnimatePresence>
        {floats.map((f) => (
          <motion.div
            key={f.key}
            className="absolute left-0 top-0 z-40"
            style={{ x: f.x, y: f.y }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: FLOAT_MS / 1000, times: [0, 0.12, 0.7, 1] }}
          >
            <motion.div
              className="-translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md px-1.5 py-0.5 font-mono font-extrabold text-[clamp(11px,1.1vw,16px)] shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
              style={{
                color: f.amount > 0 ? "#86EFAC" : "#FCA5A5",
                background: f.amount > 0 ? "rgba(20,83,45,0.92)" : "rgba(127,29,29,0.92)",
                border: `1px solid ${f.amount > 0 ? "#22C55E" : "#EF4444"}`,
              }}
              initial={{ y: 6, scale: 0.7 }}
              animate={{ y: -34, scale: [0.7, 1.12, 1] }}
              transition={{ duration: FLOAT_MS / 1000, ease: "easeOut", scale: { duration: 0.35 } }}
              data-testid={`money-float-${f.playerId}`}
            >
              {shortMoney(f.amount)}
            </motion.div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
