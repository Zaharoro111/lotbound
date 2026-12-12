import type { Lang } from "@/lib/i18n";

/**
 * Gachi avatars (avatar_gachi_01 … _50): original drawn gym characters,
 * clothed and non-explicit. Each number gets its own pose + outfit pair
 * (10 poses × 10 outfits; numbers with the same pose never share an outfit).
 */
export const GACHI_POSES = ["double_biceps", "thumbs_up", "arms_crossed", "hands_on_hips", "dumbbell", "barbell", "pointing", "waving", "one_biceps", "salute"] as const;
export const GACHI_OUTFITS = ["tank", "leather_vest", "singlet", "suit", "suspenders", "gi", "sailor", "tracksuit", "plaid", "hoodie"] as const;
export type GachiPose = (typeof GACHI_POSES)[number];
export type GachiOutfit = (typeof GACHI_OUTFITS)[number];

export function gachiLook(index: number) {
  const pose = GACHI_POSES[index % 10]!;
  const outfit = GACHI_OUTFITS[(Math.floor(index / 10) * 3 + index) % 10]!;
  return {
    pose,
    outfit,
    skin: index % 5,
    hair: (index * 7 + 2) % 5,
    hairColor: (index * 3 + 1) % 5,
    beard: (index * 5 + Math.floor(index / 10)) % 4,
    headwear: (index * 11 + 3) % 7,
    glasses: index % 3 === 1,
    mouth: (index + Math.floor(index / 5)) % 3,
    background: index % 8,
  };
}

const POSE_NAMES: Record<Lang, Record<GachiPose, string>> = {
  uk: { double_biceps: "Подвійний біцепс", thumbs_up: "Клас!", arms_crossed: "Руки схрещені", hands_on_hips: "Руки в боки", dumbbell: "Гантеля", barbell: "Штанга над головою", pointing: "Ти наступний!", waving: "Привіт, качалко!", one_biceps: "Біцепс", salute: "Салют" },
  ru: { double_biceps: "Двойной бицепс", thumbs_up: "Класс!", arms_crossed: "Руки скрещены", hands_on_hips: "Руки в боки", dumbbell: "Гантеля", barbell: "Штанга над головой", pointing: "Ты следующий!", waving: "Привет, качалка!", one_biceps: "Бицепс", salute: "Салют" },
  en: { double_biceps: "Double Biceps", thumbs_up: "Nice!", arms_crossed: "Arms Crossed", hands_on_hips: "Hands on Hips", dumbbell: "Dumbbell", barbell: "Overhead Press", pointing: "You're Next!", waving: "Hi, Gym!", one_biceps: "Biceps", salute: "Salute" },
  he: { double_biceps: "דאבל בייספס", thumbs_up: "!אחלה", arms_crossed: "ידיים שלובות", hands_on_hips: "ידיים על המותניים", dumbbell: "משקולת", barbell: "מוט מעל הראש", pointing: "!אתה הבא", waving: "!היי, חדר כושר", one_biceps: "בייספס", salute: "הצדעה" },
  ka: { double_biceps: "ორმაგი ბიცეპსი", thumbs_up: "კლასი!", arms_crossed: "გადაჯვარედინებული ხელები", hands_on_hips: "ხელები წელზე", dumbbell: "ჰანტელი", barbell: "შტანგა თავზე", pointing: "შემდეგი შენ ხარ!", waving: "სალამი, დარბაზო!", one_biceps: "ბიცეპსი", salute: "სალუტი" },
  "es-MX": { double_biceps: "Doble bíceps", thumbs_up: "¡Bien!", arms_crossed: "Brazos cruzados", hands_on_hips: "Manos en la cintura", dumbbell: "Mancuerna", barbell: "Barra arriba", pointing: "¡Sigues tú!", waving: "¡Hola, gym!", one_biceps: "Bíceps", salute: "Saludo" },
};

const OUTFIT_NAMES: Record<Lang, Record<GachiOutfit, string>> = {
  uk: { tank: "Качок у майці", leather_vest: "Байкер у шкірі", singlet: "Борець", suit: "Бос качалки", suspenders: "Пожежник", gi: "Каратист", sailor: "Моряк", tracksuit: "Спортсмен", plaid: "Лісоруб", hoodie: "Тренер" },
  ru: { tank: "Качок в майке", leather_vest: "Байкер в коже", singlet: "Борец", suit: "Босс качалки", suspenders: "Пожарный", gi: "Каратист", sailor: "Моряк", tracksuit: "Спортсмен", plaid: "Лесоруб", hoodie: "Тренер" },
  en: { tank: "Tank Top Lifter", leather_vest: "Leather Biker", singlet: "Wrestler", suit: "Boss of the Gym", suspenders: "Firefighter", gi: "Karateka", sailor: "Sailor", tracksuit: "Athlete", plaid: "Lumberjack", hoodie: "Coach" },
  he: { tank: "מרים משקולות", leather_vest: "אופנוען בעור", singlet: "מתאבק", suit: "הבוס של חדר הכושר", suspenders: "כבאי", gi: "קראטיסט", sailor: "מלח", tracksuit: "ספורטאי", plaid: "חוטב עצים", hoodie: "מאמן" },
  ka: { tank: "ძალოსანი მაისურში", leather_vest: "ბაიკერი ტყავში", singlet: "მოჭიდავე", suit: "დარბაზის ბოსი", suspenders: "მეხანძრე", gi: "კარატისტი", sailor: "მეზღვაური", tracksuit: "სპორტსმენი", plaid: "მეტყევე", hoodie: "მწვრთნელი" },
  "es-MX": { tank: "Mamado en tirantes", leather_vest: "Motociclista de cuero", singlet: "Luchador", suit: "Jefe del gym", suspenders: "Bombero", gi: "Karateca", sailor: "Marinero", tracksuit: "Atleta", plaid: "Leñador", hoodie: "Entrenador" },
};

export function gachiIndex(slug: string): number | null {
  const m = slug.match(/^avatar_gachi_(\d{2})$/);
  return m ? Math.max(0, Number(m[1]) - 1) : null;
}

export function gachiName(index: number, lang: Lang): string {
  const { pose, outfit } = gachiLook(index);
  return `${(OUTFIT_NAMES[lang] ?? OUTFIT_NAMES.en)[outfit]} · ${(POSE_NAMES[lang] ?? POSE_NAMES.en)[pose]}`;
}
