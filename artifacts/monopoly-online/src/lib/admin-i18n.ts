import { useI18n } from "@/lib/i18n-context";

/**
 * Texts of the extended admin tools. Only the owner and moderators see them, so
 * they come in Ukrainian, Russian and English; other languages show English.
 */
const en = {
  tab_tools: "Game tools",
  filter_all: "All", filter_online: "Online now", filter_banned: "Banned", filter_muted: "Muted", filter_vip: "VIP", filter_staff: "Staff", filter_inactive: "Inactive",
  sort_by: "Sort", sort_last_seen: "Last seen", sort_rating: "Rating", sort_created: "Newest", sort_games: "Most games", sort_name: "Name",
  inactive_days: "Inactive for (days)",
  found: "Found",
  last_seen: "Last seen", never: "never", joined: "Joined", in_rooms: "In rooms",
  manage: "Manage",
  tab_profile: "Profile", tab_moderation: "Moderation", tab_actions: "Actions", tab_inventory: "Inventory", chat_title: "Global chat", chat_hint: "Deletes every message in the global chat for everyone. This cannot be undone.", chat_count: "Messages now", chat_clear: "Clear the chat", chat_clear_confirm: "All {n} messages will be deleted for every player. This cannot be undone.", chat_cleared: "Chat cleared, messages deleted", inv_read_only: "Moderators can view; only an admin can change the inventory.", inv_title: "Title", inv_pass: "Battle pass", inv_pass_tier: "Tier", inv_pass_premium: "Premium pass", inv_temple: "Temple", inv_blessing: "Blessing", inv_curse: "Curse", inv_until: "until", inv_keep: "Leave as is", inv_temple_clear: "Remove the effect", inv_hours: "Hours", inv_h: "h", inv_owned: "Owned cosmetics", inv_default: "Default / none", inv_undo: "Undo", inv_revoke: "Take away", inv_grant: "Give an item", inv_search: "Search by name…", inv_all: "All categories", inv_roulette: "Roulette spins", inv_offerings: "Temple offerings", inv_checkin: "Last daily check-in", inv_discard: "Discard changes", inv_saved: "Inventory saved",
  games: "Games", wins: "Wins", level: "Level", clan: "Clan", none: "—", purchases: "Purchases",
  active_rooms: "Rooms right now", no_active_rooms: "Not in any room now.",
  host: "host", eliminated: "out", status_waiting: "waiting", status_playing: "playing",
  open_room: "Open", kick: "Remove from room",
  history: "Moderation history", no_history: "No moderation actions yet.", ip_history: "Recent IP addresses", no_visits: "No visits recorded yet.",
  reason: "Reason (saved in the audit log)", reason_hint: "At least 2 characters",
  rename: "Change nickname", new_nickname: "New nickname", rename_done: "Nickname changed",
  reset_stats: "Reset rating, wins and games", reset_stats_hint: "Rating becomes 1000, wins and games 0. Coins and items stay.", reset_done: "Statistics reset",
  close_rooms: "Close the tables this player hosts", close_rooms_done: "Tables closed",
  delete_profile: "Delete profile", delete_hint: "The player leaves all rooms, their nickname becomes free, and the profile cannot be restored. Match history and purchases stay.",
  delete_confirm_title: "Delete this profile for good?", delete_confirm_type: "Type the nickname to confirm", deleted: "Profile deleted",
  admin_only: "Admins only",
  kick_done: "Player removed from the room",
  announcement: "Announcement for all players", announcement_hint: "Shown at the top of every page until you remove it. Up to 500 characters.",
  tone: "Style", tone_info: "Info", tone_success: "Good news", tone_warning: "Warning",
  publish: "Publish", remove: "Remove", published: "Announcement published", removed: "Announcement removed", current: "Live now",
  cleanup: "Clean up inactive profiles", cleanup_hint: "Deletes profiles nobody has used for the chosen number of days. Never touches staff, active VIPs, players who paid, or anyone seated at a table.",
  cleanup_check: "Check", cleanup_found: "Profiles to delete", cleanup_run: "Delete them", cleanup_done: "Profiles deleted", cleanup_none: "Nothing to clean up.", lobby_title: "Lobby widgets", lobby_hint: "Each counter is either live or your own number. The prize is the real weekly tournament prize: the next tournaments pay this amount.", w_online: "Online now", w_rooms: "Live tables", w_games: "Games played", w_prize: "Weekly tournament prize (coins)", w_auto: "Live", w_manual: "My number", w_live_now: "live now", save: "Save", saved: "Widgets saved",
  confirm: "Confirm", cancel: "Cancel",
  ago_now: "just now", ago_min: "min ago", ago_h: "h ago", ago_d: "d ago",
};

type AdminDict = typeof en;
export type AdminKey = keyof AdminDict;

const uk: AdminDict = {
  tab_tools: "Інструменти гри",
  filter_all: "Усі", filter_online: "Зараз онлайн", filter_banned: "Заблоковані", filter_muted: "Без чату", filter_vip: "VIP", filter_staff: "Команда", filter_inactive: "Неактивні",
  sort_by: "Сортування", sort_last_seen: "Останній вхід", sort_rating: "Рейтинг", sort_created: "Нові", sort_games: "Найбільше ігор", sort_name: "Нікнейм",
  inactive_days: "Неактивні понад (днів)",
  found: "Знайдено",
  last_seen: "Останній вхід", never: "ніколи", joined: "Зареєстрований", in_rooms: "У кімнатах",
  manage: "Керувати",
  tab_profile: "Профіль", tab_moderation: "Модерація", tab_actions: "Дії", tab_inventory: "Інвентар", chat_title: "Загальний чат", chat_hint: "Видаляє всі повідомлення загального чату для всіх. Повернути їх не можна.", chat_count: "Повідомлень зараз", chat_clear: "Очистити чат", chat_clear_confirm: "Усі {n} повідомлень буде видалено для всіх гравців. Повернути їх не можна.", chat_cleared: "Чат очищено, видалено повідомлень", inv_read_only: "Модератор бачить, але змінювати інвентар може лише адміністратор.", inv_title: "Титул", inv_pass: "Бойовий пропуск", inv_pass_tier: "Рівень", inv_pass_premium: "Преміум-пропуск", inv_temple: "Храм", inv_blessing: "Благословення", inv_curse: "Прокляття", inv_until: "до", inv_keep: "Не змінювати", inv_temple_clear: "Зняти ефект", inv_hours: "Годин", inv_h: "год", inv_owned: "Косметика гравця", inv_default: "Стандарт / нічого", inv_undo: "Скасувати", inv_revoke: "Забрати", inv_grant: "Видати предмет", inv_search: "Пошук за назвою…", inv_all: "Усі категорії", inv_roulette: "Прокрутки рулетки", inv_offerings: "Дари храму", inv_checkin: "Остання щоденна нагорода", inv_discard: "Скинути зміни", inv_saved: "Інвентар збережено",
  games: "Ігор", wins: "Перемог", level: "Рівень", clan: "Клан", none: "—", purchases: "Покупки",
  active_rooms: "Зараз у кімнатах", no_active_rooms: "Зараз не грає в жодній кімнаті.",
  host: "хост", eliminated: "вибув", status_waiting: "очікування", status_playing: "гра",
  open_room: "Відкрити", kick: "Вилучити з кімнати",
  history: "Історія модерації", no_history: "Ще не було дій модерації.", ip_history: "Останні IP-адреси", no_visits: "Візитів ще не записано.",
  reason: "Причина (зберігається в журналі аудиту)", reason_hint: "Щонайменше 2 символи",
  rename: "Змінити нікнейм", new_nickname: "Новий нікнейм", rename_done: "Нікнейм змінено",
  reset_stats: "Скинути рейтинг, перемоги та ігри", reset_stats_hint: "Рейтинг стане 1000, перемоги та ігри — 0. Монети й предмети залишаться.", reset_done: "Статистику скинуто",
  close_rooms: "Закрити столи, які створив гравець", close_rooms_done: "Столи закрито",
  delete_profile: "Видалити профіль", delete_hint: "Гравець вийде з усіх кімнат, його нікнейм звільниться, а профіль не можна буде відновити. Історія матчів і покупок збережеться.",
  delete_confirm_title: "Видалити цей профіль назавжди?", delete_confirm_type: "Введіть нікнейм для підтвердження", deleted: "Профіль видалено",
  admin_only: "Лише для адміністратора",
  kick_done: "Гравця вилучено з кімнати",
  announcement: "Оголошення для всіх гравців", announcement_hint: "Показується вгорі кожної сторінки, доки ви його не приберете. До 500 символів.",
  tone: "Вигляд", tone_info: "Інформація", tone_success: "Гарна новина", tone_warning: "Попередження",
  publish: "Опублікувати", remove: "Прибрати", published: "Оголошення опубліковано", removed: "Оголошення прибрано", current: "Зараз показується",
  cleanup: "Очищення неактивних профілів", cleanup_hint: "Видаляє профілі, якими не користувалися вказану кількість днів. Не чіпає команду, активних VIP, гравців, які платили, і тих, хто зараз за столом.",
  cleanup_check: "Перевірити", cleanup_found: "Профілів до видалення", cleanup_run: "Видалити їх", cleanup_done: "Профілі видалено", cleanup_none: "Нічого очищати.", lobby_title: "Віджети лобі", lobby_hint: "Кожен лічильник — або живе значення, або ваше число. Приз — справжній приз тижневого турніру: наступні турніри виплачуватимуть саме цю суму.", w_online: "Зараз онлайн", w_rooms: "Живі столи", w_games: "Зіграно партій", w_prize: "Приз тижневого турніру (монети)", w_auto: "Живе", w_manual: "Своє число", w_live_now: "зараз насправді", save: "Зберегти", saved: "Віджети збережено",
  confirm: "Підтвердити", cancel: "Скасувати",
  ago_now: "щойно", ago_min: "хв тому", ago_h: "год тому", ago_d: "дн тому",
};

const ru: AdminDict = {
  tab_tools: "Инструменты игры",
  filter_all: "Все", filter_online: "Сейчас онлайн", filter_banned: "Заблокированы", filter_muted: "Без чата", filter_vip: "VIP", filter_staff: "Команда", filter_inactive: "Неактивные",
  sort_by: "Сортировка", sort_last_seen: "Последний вход", sort_rating: "Рейтинг", sort_created: "Новые", sort_games: "Больше всего игр", sort_name: "Никнейм",
  inactive_days: "Неактивны более (дней)",
  found: "Найдено",
  last_seen: "Последний вход", never: "никогда", joined: "Зарегистрирован", in_rooms: "В комнатах",
  manage: "Управлять",
  tab_profile: "Профиль", tab_moderation: "Модерация", tab_actions: "Действия", tab_inventory: "Инвентарь", chat_title: "Общий чат", chat_hint: "Удаляет все сообщения общего чата для всех. Вернуть их нельзя.", chat_count: "Сообщений сейчас", chat_clear: "Очистить чат", chat_clear_confirm: "Все {n} сообщений будут удалены для всех игроков. Вернуть их нельзя.", chat_cleared: "Чат очищен, удалено сообщений", inv_read_only: "Модератор видит, но менять инвентарь может только администратор.", inv_title: "Титул", inv_pass: "Боевой пропуск", inv_pass_tier: "Уровень", inv_pass_premium: "Премиум-пропуск", inv_temple: "Храм", inv_blessing: "Благословение", inv_curse: "Проклятие", inv_until: "до", inv_keep: "Не менять", inv_temple_clear: "Снять эффект", inv_hours: "Часов", inv_h: "ч", inv_owned: "Косметика игрока", inv_default: "Стандарт / ничего", inv_undo: "Отменить", inv_revoke: "Забрать", inv_grant: "Выдать предмет", inv_search: "Поиск по названию…", inv_all: "Все категории", inv_roulette: "Прокрутки рулетки", inv_offerings: "Дары храма", inv_checkin: "Последняя ежедневная награда", inv_discard: "Сбросить изменения", inv_saved: "Инвентарь сохранён",
  games: "Игр", wins: "Побед", level: "Уровень", clan: "Клан", none: "—", purchases: "Покупки",
  active_rooms: "Сейчас в комнатах", no_active_rooms: "Сейчас не играет ни в одной комнате.",
  host: "хост", eliminated: "выбыл", status_waiting: "ожидание", status_playing: "игра",
  open_room: "Открыть", kick: "Убрать из комнаты",
  history: "История модерации", no_history: "Действий модерации ещё не было.", ip_history: "Последние IP-адреса", no_visits: "Визитов ещё не записано.",
  reason: "Причина (сохраняется в журнале аудита)", reason_hint: "Минимум 2 символа",
  rename: "Сменить никнейм", new_nickname: "Новый никнейм", rename_done: "Никнейм изменён",
  reset_stats: "Сбросить рейтинг, победы и игры", reset_stats_hint: "Рейтинг станет 1000, победы и игры — 0. Монеты и предметы останутся.", reset_done: "Статистика сброшена",
  close_rooms: "Закрыть столы, созданные игроком", close_rooms_done: "Столы закрыты",
  delete_profile: "Удалить профиль", delete_hint: "Игрок выйдет из всех комнат, его никнейм освободится, а профиль нельзя будет восстановить. История матчей и покупок сохранится.",
  delete_confirm_title: "Удалить этот профиль навсегда?", delete_confirm_type: "Введите никнейм для подтверждения", deleted: "Профиль удалён",
  admin_only: "Только для администратора",
  kick_done: "Игрок убран из комнаты",
  announcement: "Объявление для всех игроков", announcement_hint: "Показывается вверху каждой страницы, пока вы его не уберёте. До 500 символов.",
  tone: "Вид", tone_info: "Информация", tone_success: "Хорошая новость", tone_warning: "Предупреждение",
  publish: "Опубликовать", remove: "Убрать", published: "Объявление опубликовано", removed: "Объявление убрано", current: "Сейчас показывается",
  cleanup: "Очистка неактивных профилей", cleanup_hint: "Удаляет профили, которыми не пользовались указанное число дней. Не трогает команду, активных VIP, платящих игроков и тех, кто сейчас за столом.",
  cleanup_check: "Проверить", cleanup_found: "Профилей к удалению", cleanup_run: "Удалить их", cleanup_done: "Профили удалены", cleanup_none: "Нечего очищать.", lobby_title: "Виджеты лобби", lobby_hint: "Каждый счётчик — либо живое значение, либо ваше число. Приз — настоящий приз недельного турнира: следующие турниры будут выплачивать именно эту сумму.", w_online: "Сейчас онлайн", w_rooms: "Живые столы", w_games: "Сыграно партий", w_prize: "Приз недельного турнира (монеты)", w_auto: "Живое", w_manual: "Своё число", w_live_now: "сейчас на самом деле", save: "Сохранить", saved: "Виджеты сохранены",
  confirm: "Подтвердить", cancel: "Отмена",
  ago_now: "только что", ago_min: "мин назад", ago_h: "ч назад", ago_d: "дн назад",
};

const DICTS: Partial<Record<string, AdminDict>> = { uk, ru, en };

export function useAdminT() {
  const { lang } = useI18n();
  const d = DICTS[lang] ?? en;
  const at = (key: AdminKey) => d[key];
  const ago = (iso: string | null): string => {
    if (!iso) return d.never;
    const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
    if (minutes < 2) return d.ago_now;
    if (minutes < 60) return `${minutes} ${d.ago_min}`;
    if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} ${d.ago_h}`;
    return `${Math.floor(minutes / 1440)} ${d.ago_d}`;
  };
  return { at, ago };
}
