import { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Flag, Link2, LogOut, Settings } from "lucide-react";
import { useSurrenderRoom, getGetRoomStateQueryKey, getListRoomsQueryKey } from "@workspace/api-client-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n-context";
import type { Lang } from "@/lib/i18n";
import { errMsg } from "@/components/shell";

const TX: Record<Lang, {
  title: string; copy: string; copied: string; surrender: string; leave: string;
  confirmSurrender: string; confirmSurrenderText: string; confirmLeave: string; confirmLeaveText: string; confirmLeaveHost: string;
  cancel: string; surrendered: string; nothing: string;
}> = {
  uk: { title: "Налаштування столу", copy: "Скопіювати посилання на стіл", copied: "Посилання скопійовано", surrender: "Здатися", leave: "Покинути стіл", confirmSurrender: "Підняти білий прапор?", confirmSurrenderText: "Ви вибуваєте з партії: усі ваші гроші й ділянки повертаються банку, а гра триває без вас. Скасувати це не можна.", confirmLeave: "Покинути стіл?", confirmLeaveText: "Ваше місце звільниться.", confirmLeaveHost: "Ви господар: стіл закриється для всіх.", cancel: "Скасувати", surrendered: "Ви здалися. Можна дивитися партію далі.", nothing: "Ви вже не берете участі в цій партії" },
  ru: { title: "Настройки стола", copy: "Скопировать ссылку на стол", copied: "Ссылка скопирована", surrender: "Сдаться", leave: "Покинуть стол", confirmSurrender: "Поднять белый флаг?", confirmSurrenderText: "Вы выбываете из партии: все ваши деньги и участки возвращаются банку, а игра продолжается без вас. Отменить это нельзя.", confirmLeave: "Покинуть стол?", confirmLeaveText: "Ваше место освободится.", confirmLeaveHost: "Вы хозяин: стол закроется для всех.", cancel: "Отмена", surrendered: "Вы сдались. Можно смотреть партию дальше.", nothing: "Вы уже не участвуете в этой партии" },
  en: { title: "Table settings", copy: "Copy table link", copied: "Link copied", surrender: "Surrender", leave: "Leave table", confirmSurrender: "Raise the white flag?", confirmSurrenderText: "You drop out of the match: all your money and lots go back to the bank and the game goes on without you. This cannot be undone.", confirmLeave: "Leave the table?", confirmLeaveText: "Your seat will be freed.", confirmLeaveHost: "You are the host: the table closes for everyone.", cancel: "Cancel", surrendered: "You surrendered. You can keep watching the match.", nothing: "You are no longer in this match" },
  he: { title: "הגדרות השולחן", copy: "העתק קישור לשולחן", copied: "הקישור הועתק", surrender: "להיכנע", leave: "לעזוב את השולחן", confirmSurrender: "להרים דגל לבן?", confirmSurrenderText: "אתם יוצאים מהמשחק: כל הכסף והמגרשים שלכם חוזרים לבנק והמשחק ממשיך בלעדיכם. אי אפשר לבטל.", confirmLeave: "לעזוב את השולחן?", confirmLeaveText: "המקום שלכם יתפנה.", confirmLeaveHost: "אתם המארחים: השולחן ייסגר לכולם.", cancel: "ביטול", surrendered: "נכנעתם. אפשר להמשיך לצפות במשחק.", nothing: "אתם כבר לא משתתפים במשחק הזה" },
  ka: { title: "მაგიდის პარამეტრები", copy: "მაგიდის ბმულის კოპირება", copied: "ბმული დაკოპირდა", surrender: "დანებება", leave: "მაგიდის დატოვება", confirmSurrender: "ავწიოთ თეთრი დროშა?", confirmSurrenderText: "თამაშიდან გადიხართ: მთელი თქვენი ფული და ნაკვეთები ბანკს უბრუნდება, თამაში კი თქვენ გარეშე გრძელდება. ამის გაუქმება შეუძლებელია.", confirmLeave: "დავტოვოთ მაგიდა?", confirmLeaveText: "თქვენი ადგილი გათავისუფლდება.", confirmLeaveHost: "თქვენ მასპინძელი ხართ: მაგიდა ყველასთვის დაიხურება.", cancel: "გაუქმება", surrendered: "დანებდით. შეგიძლიათ თამაშს ბოლომდე უყუროთ.", nothing: "ამ თამაშში აღარ მონაწილეობთ" },
  "es-MX": { title: "Ajustes de la mesa", copy: "Copiar enlace de la mesa", copied: "Enlace copiado", surrender: "Rendirse", leave: "Salir de la mesa", confirmSurrender: "¿Levantar la bandera blanca?", confirmSurrenderText: "Quedas fuera de la partida: todo tu dinero y tus terrenos vuelven al banco y el juego sigue sin ti. No se puede deshacer.", confirmLeave: "¿Salir de la mesa?", confirmLeaveText: "Tu lugar quedará libre.", confirmLeaveHost: "Eres el anfitrión: la mesa se cierra para todos.", cancel: "Cancelar", surrendered: "Te rendiste. Puedes seguir viendo la partida.", nothing: "Ya no participas en esta partida" },
};

/** The table's settings button: copy the invite link, and surrender (white flag) or leave. */
export function RoomSettingsMenu({ roomId, waiting, inMatch, isHost }: {
  roomId: number;
  /** The match has not started yet: "leave" instead of "surrender". */
  waiting: boolean;
  /** The viewer still plays in this room (seated and not out). */
  inMatch: boolean;
  isHost: boolean;
}) {
  const { lang } = useI18n();
  const tx = TX[lang] ?? TX.en;
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, nav] = useLocation();
  const [confirm, setConfirm] = useState(false);
  const surrender = useSurrenderRoom();

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/game/${roomId}`);
      toast({ title: tx.copied });
    } catch { /* clipboard blocked: nothing to do */ }
  };

  const giveUp = () =>
    surrender.mutate({ roomId }, {
      onSuccess: (state) => {
        qc.setQueryData(getGetRoomStateQueryKey(roomId), state);
        void qc.invalidateQueries({ queryKey: getListRoomsQueryKey() });
        setConfirm(false);
        if (waiting) nav("/");
        else toast({ title: tx.surrendered });
      },
      onError: (e) => { setConfirm(false); toast({ title: errMsg(e) || tx.nothing, variant: "destructive" }); },
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" title={tx.title} aria-label={tx.title}
            className="h-10 w-10 sm:h-8 sm:w-8 rounded bg-[#1E2E42] hover:bg-[#273C56] border border-[#324A68] text-[#D0E4F7] grid place-items-center transition-colors"
            data-testid="button-room-settings">
            <Settings className="h-3.5 w-3.5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel>{tx.title}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void copyLink()} data-testid="menu-copy-room-link">
            <Link2 className="h-4 w-4 me-2" />{tx.copy}
          </DropdownMenuItem>
          {inMatch && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setConfirm(true)} className="text-destructive focus:text-destructive" data-testid="menu-surrender">
                {waiting ? <LogOut className="h-4 w-4 me-2" /> : <Flag className="h-4 w-4 me-2 fill-white text-white" />}
                {waiting ? tx.leave : tx.surrender}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              {!waiting && <Flag className="h-5 w-5 fill-white text-white" />}
              {waiting ? tx.confirmLeave : tx.confirmSurrender}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {waiting ? (isHost ? tx.confirmLeaveHost : tx.confirmLeaveText) : tx.confirmSurrenderText}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tx.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); giveUp(); }} disabled={surrender.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90" data-testid="button-confirm-surrender">
              {waiting ? tx.leave : tx.surrender}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
