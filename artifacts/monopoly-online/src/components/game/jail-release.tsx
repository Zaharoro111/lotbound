import { useState } from "react";
import { KeyRound, Lock } from "lucide-react";
import type { GamePlayer } from "@workspace/api-client-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useI18n } from "@/lib/i18n-context";
import { formatRentoriaMoney } from "@/components/shell";
import { RentoriaActionBtn } from "@/components/game/game-controls";

/** Mirror the server's JAIL_RELEASE_FEE and JAIL_FREE_TRIES. */
export const JAIL_RELEASE_FEE = 200000;
export const JAIL_FREE_TRIES = 3;

const TX = {
  uk: { tries: (n: number) => `У в'язниці · спроб на дубль: ${n} з 3`, none: "Спроби вичерпано: сплатіть, щоб вийти", pay: "Вийти за", title: "Вийти з в'язниці?", text: "З рахунку спишеться 200 000$, і ви одразу кидаєте кубики як звичайно.", noCash: "Не вистачає грошей: візьміть кредит у Банку або закладіть активи.", cancel: "Скасувати", ok: "Сплатити й вийти" },
  ru: { tries: (n: number) => `В тюрьме · попыток на дубль: ${n} из 3`, none: "Попытки закончились: заплатите, чтобы выйти", pay: "Выйти за", title: "Выйти из тюрьмы?", text: "Со счёта спишется 200 000$, и вы сразу бросаете кубики как обычно.", noCash: "Не хватает денег: возьмите кредит в Банке или заложите активы.", cancel: "Отмена", ok: "Заплатить и выйти" },
  en: { tries: (n: number) => `In jail · double tries left: ${n} of 3`, none: "No tries left: pay to get out", pay: "Get out for", title: "Leave jail?", text: "200 000$ is taken from your cash and you roll as usual right away.", noCash: "Not enough cash: take a Bank loan or mortgage assets.", cancel: "Cancel", ok: "Pay and leave" },
  he: { tries: (n: number) => `בכלא · ניסיונות לדאבל: ${n} מתוך 3`, none: "הניסיונות נגמרו: שלמו כדי לצאת", pay: "לצאת ב־", title: "לצאת מהכלא?", text: "‏200 000$ יירדו מהחשבון ותטילו קוביות כרגיל.", noCash: "אין מספיק כסף: קחו הלוואה בבנק או משכנו נכסים.", cancel: "ביטול", ok: "לשלם ולצאת" },
  ka: { tries: (n: number) => `ციხეში · დუბლის ცდები: ${n} / 3`, none: "ცდები ამოიწურა: გადაიხადეთ გასასვლელად", pay: "გასვლა", title: "გავიდეთ ციხიდან?", text: "ანგარიშიდან ჩამოიჭრება 200 000$ და ჩვეულებრივ აგორებთ კამათელს.", noCash: "ფული არ გყოფნით: აიღეთ სესხი ბანკში ან დააგირავეთ აქტივები.", cancel: "გაუქმება", ok: "გადახდა და გასვლა" },
  "es-MX": { tries: (n: number) => `En la cárcel · intentos de doble: ${n} de 3`, none: "Sin intentos: paga para salir", pay: "Salir por", title: "¿Salir de la cárcel?", text: "Se cobran 200 000$ y tiras los dados como siempre.", noCash: "No alcanza: pide un préstamo al Banco o hipoteca activos.", cancel: "Cancelar", ok: "Pagar y salir" },
} as const;

/** Shown at the start of a jailed player's turn: tries left, and bail confirmed in a dialog. */
export function JailRelease({ mine, onPay, pending }: { mine: GamePlayer; onPay: () => void; pending: boolean }) {
  const { lang } = useI18n();
  const tx = TX[lang as keyof typeof TX] ?? TX.en;
  const [open, setOpen] = useState(false);
  const left = Math.max(0, JAIL_FREE_TRIES - mine.jailTurns);
  const canPay = mine.cash >= JAIL_RELEASE_FEE;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-orange-400/50 bg-[#2A1A10] p-2" data-testid="jail-release">
      <span className="flex items-center gap-1.5 text-xs font-bold text-orange-200">
        <Lock className="h-3.5 w-3.5" />
        {left > 0 ? tx.tries(left) : tx.none}
      </span>
      <RentoriaActionBtn onClick={() => setOpen(true)} pending={pending} icon={KeyRound} testid="button-jail-pay">
        {tx.pay} {formatRentoriaMoney(JAIL_RELEASE_FEE)}
      </RentoriaActionBtn>
      {!canPay && <span className="text-[10px] text-amber-100/80">{tx.noCash}</span>}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tx.title}</AlertDialogTitle>
            <AlertDialogDescription>{canPay ? tx.text : tx.noCash}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tx.cancel}</AlertDialogCancel>
            <AlertDialogAction
              disabled={!canPay || pending}
              onClick={() => { setOpen(false); onPay(); }}
              data-testid="button-jail-pay-confirm"
            >
              {tx.ok}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
