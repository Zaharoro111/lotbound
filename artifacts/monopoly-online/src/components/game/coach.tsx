import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Lightbulb, X } from "lucide-react";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";

/**
 * First-match hints: one short tip at the moment it matters (roll, buy, rent, a full colour
 * group, the quick-game round limit). Each tip shows once; a player can switch them all off.
 * Only new players (fewer than COACH_GAMES finished games) see them.
 */
export const COACH_GAMES = 3;
const SEEN_KEY = "lotbound-coach-seen";
const OFF_KEY = "lotbound-coach-off";

type TipKey = "quick" | "roll" | "buy" | "rent" | "group";

const TIPS: Record<"uk" | "ru" | "en", Record<TipKey, string> & { ok: string; off: string; title: string }> = {
  uk: {
    title: "Підказка",
    quick: "Швидка гра: {n} кіл. Після останнього кола перемагає найбагатший гравець — рахуються гроші, вулиці й будинки.",
    roll: "Твій хід! Натисни «Кинути кубики» — фішка пройде стільки клітинок, скільки випало.",
    buy: "Вільна вулиця! Купи її — тоді кожен, хто стане сюди, платитиме тобі оренду.",
    rent: "Це чужа вулиця — сплати оренду власнику. Бракує грошей? Візьми кредит у «Банку».",
    group: "Ти зібрав усю кольорову групу — оренда тут подвоюється! Тепер у «Активах» можна будувати будинки.",
    ok: "Зрозуміло",
    off: "Вимкнути підказки",
  },
  ru: {
    title: "Подсказка",
    quick: "Быстрая игра: {n} кругов. После последнего круга побеждает самый богатый — считаются деньги, улицы и дома.",
    roll: "Твой ход! Нажми «Бросить кубики» — фишка пройдёт столько клеток, сколько выпало.",
    buy: "Свободная улица! Купи её — тогда каждый, кто сюда встанет, будет платить тебе аренду.",
    rent: "Это чужая улица — заплати аренду владельцу. Не хватает денег? Возьми кредит в «Банке».",
    group: "Ты собрал всю цветную группу — аренда здесь удваивается! Теперь в «Активах» можно строить дома.",
    ok: "Понятно",
    off: "Выключить подсказки",
  },
  en: {
    title: "Tip",
    quick: "Quick game: {n} rounds. After the last round the richest player wins: cash, streets and houses all count.",
    roll: "Your turn! Press “Roll dice” and your token moves as many tiles as you rolled.",
    buy: "A free street! Buy it, and everyone who lands here will pay you rent.",
    rent: "This street belongs to someone else: pay them rent. Short of cash? Take a loan at the Bank.",
    group: "You own a whole colour group: rent here is doubled! You can now build houses under Assets.",
    ok: "Got it",
    off: "Turn tips off",
  },
};

const tipLang = (lang: Lang): "uk" | "ru" | "en" => (lang === "uk" || lang === "ru" ? lang : "en");

function readSeen(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

export function Coach({
  enabled,
  conditions,
  roundLimit,
}: {
  enabled: boolean;
  /** Which tips apply right now, in priority order. */
  conditions: Partial<Record<TipKey, boolean>>;
  roundLimit: number | null;
}) {
  const { lang } = useI18n();
  const tx = TIPS[tipLang(lang)];
  const [seen, setSeen] = useState<Set<string>>(readSeen);
  const [off, setOff] = useState(() => localStorage.getItem(OFF_KEY) === "1");

  const order: TipKey[] = ["quick", "rent", "buy", "group", "roll"];
  const active = enabled && !off ? order.find((k) => conditions[k] && !seen.has(k)) ?? null : null;

  const markSeen = (key: string) =>
    setSeen((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev).add(key);
      localStorage.setItem(SEEN_KEY, JSON.stringify([...next]));
      return next;
    });

  // A tip the player has acted on (its moment passed) counts as read. One that flashed for a
  // single frame (the token had not started moving yet) does not.
  const shownRef = useRef<{ key: TipKey; at: number } | null>(null);
  useEffect(() => {
    const prev = shownRef.current;
    if (prev?.key === active) return;
    if (prev && !conditions[prev.key] && Date.now() - prev.at >= 1500) markSeen(prev.key);
    shownRef.current = active ? { key: active, at: Date.now() } : null;
  });

  const text = active ? tx[active].replace("{n}", String(roundLimit ?? 20)) : "";

  return (
    <AnimatePresence mode="wait">
      {active && (
        <motion.div
          key={active}
          initial={{ opacity: 0, y: -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2 }}
          role="status"
          className="mb-2 flex items-start gap-2.5 rounded-lg border border-[#4D9FEC]/50 bg-[#10243A] p-2.5 pe-2 shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
          data-testid={`coach-tip-${active}`}
        >
          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#F5C518] text-[#152234]">
            <Lightbulb className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#7FB8EE]">{tx.title}</div>
            <p className="mt-0.5 text-[13px] leading-snug text-[#E3EEF9]">{text}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => markSeen(active)}
                className="h-7 rounded bg-[#4D9FEC] px-3 text-xs font-bold text-white hover:bg-[#3B8BD6]"
                data-testid="button-coach-ok"
              >
                {tx.ok}
              </button>
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem(OFF_KEY, "1");
                  setOff(true);
                }}
                className="text-[11px] text-[#94A9C0] underline-offset-2 hover:underline"
                data-testid="button-coach-off"
              >
                {tx.off}
              </button>
            </div>
          </div>
          <button type="button" aria-label={tx.ok} onClick={() => markSeen(active)} className="p-1 text-[#94A9C0] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
