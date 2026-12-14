import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Items per page for the current screen width: [phone, tablet, desktop]. */
function usePerPage(sizes: [number, number, number]): number {
  const pick = () => (window.innerWidth < 640 ? sizes[0] : window.innerWidth < 1024 ? sizes[1] : sizes[2]);
  const [n, setN] = useState(pick);
  useEffect(() => {
    const onResize = () => setN(pick());
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sizes[0], sizes[1], sizes[2]]);
  return n;
}

/**
 * A long list cut into pages the player swipes sideways (touch, trackpad or the arrows),
 * so a big collection fits on one screen instead of a page tens of screens long.
 */
export function SwipePages<T>({
  items,
  perPage,
  gridClassName,
  renderItem,
  getKey,
  testId,
}: {
  items: T[];
  perPage: [number, number, number];
  gridClassName: string;
  renderItem: (item: T) => ReactNode;
  getKey: (item: T) => string | number;
  testId?: string;
}) {
  const size = usePerPage(perPage);
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) pages.push(items.slice(i, i + size));
  const scroller = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);

  // Keep the counter in step with the scroll position (swipes, trackpads, arrows).
  const onScroll = () => {
    const el = scroller.current;
    if (!el || !el.clientWidth) return;
    setPage(Math.round(Math.abs(el.scrollLeft) / el.clientWidth));
  };
  const go = (to: number) => {
    const el = scroller.current;
    if (!el) return;
    const target = Math.max(0, Math.min(pages.length - 1, to));
    const rtl = getComputedStyle(el).direction === "rtl";
    const left = (rtl ? -1 : 1) * target * el.clientWidth;
    el.scrollTo({ left, behavior: "smooth" });
    // Some browsers skip smooth scrolling (reduced motion, embedded views): jump instead.
    window.setTimeout(() => {
      if (Math.abs(el.scrollLeft - left) > 4) {
        el.style.scrollBehavior = "auto";
        el.scrollLeft = left;
        el.style.scrollBehavior = "";
      }
    }, 450);
  };
  useEffect(() => {
    if (page > pages.length - 1) go(pages.length - 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages.length]);

  return (
    <div data-testid={testId}>
      {pages.length > 1 && (
        <div className="mb-3 flex items-center justify-center gap-3">
          <button type="button" onClick={() => go(page - 1)} disabled={page === 0} aria-label="‹"
            className="grid h-10 w-10 place-items-center rounded-full border border-border bg-card hover:bg-muted disabled:opacity-30" data-testid="swipe-prev">
            <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
          </button>
          <div className="flex min-w-[88px] flex-col items-center">
            <span className="font-mono text-sm font-bold tabular-nums" data-testid="swipe-page">{page + 1} / {pages.length}</span>
            <div className="mt-1 flex gap-1">
              {pages.length <= 12
                ? pages.map((_, i) => <span key={i} className={cn("h-1.5 rounded-full transition-all", i === page ? "w-4 bg-primary" : "w-1.5 bg-muted-foreground/40")} />)
                : <span className="h-1.5 w-20 overflow-hidden rounded-full bg-muted-foreground/30"><span className="block h-full rounded-full bg-primary transition-all" style={{ width: `${((page + 1) / pages.length) * 100}%` }} /></span>}
            </div>
          </div>
          <button type="button" onClick={() => go(page + 1)} disabled={page >= pages.length - 1} aria-label="›"
            className="grid h-10 w-10 place-items-center rounded-full border border-border bg-card hover:bg-muted disabled:opacity-30" data-testid="swipe-next">
            <ChevronRight className="h-5 w-5 rtl:rotate-180" />
          </button>
        </div>
      )}
      <div
        ref={scroller}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {pages.map((chunk, i) => (
          <div key={i} className="w-full shrink-0 snap-start snap-always" aria-hidden={i !== page}>
            <div className={cn("grid content-start", gridClassName)}>
              {chunk.map((item) => (
                <div key={getKey(item)} className="min-w-0">{renderItem(item)}</div>
              ))}
            </div>
          </div>
        ))}
      </div>

    </div>
  );
}
