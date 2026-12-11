export const WEEKLY_CHECKIN_REWARDS = [25, 50, 50, 75, 75, 100, 125] as const;
export const WEEKLY_CHECKIN_TOTAL_GEMS = WEEKLY_CHECKIN_REWARDS.reduce((sum, reward) => sum + reward, 0);

export interface KyivWeek {
  todayDate: string;
  weekStartDate: string;
  weekEndDate: string;
  currentDayIndex: number;
}

function dateInKyiv(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Kyiv",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

export function shiftCalendarDate(date: string, days: number): string {
  const midnightUtc = Date.parse(`${date}T00:00:00.000Z`);
  return new Date(midnightUtc + days * 86_400_000).toISOString().slice(0, 10);
}

export function getKyivWeek(now = new Date()): KyivWeek {
  const todayDate = dateInKyiv(now);
  const weekday = new Date(`${todayDate}T00:00:00.000Z`).getUTCDay();
  const currentDayIndex = (weekday + 6) % 7;
  const weekStartDate = shiftCalendarDate(todayDate, -currentDayIndex);
  return {
    todayDate,
    weekStartDate,
    weekEndDate: shiftCalendarDate(weekStartDate, 6),
    currentDayIndex,
  };
}
