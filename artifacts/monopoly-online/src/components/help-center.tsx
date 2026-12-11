import { useState } from "react";
import {
  BookOpen, Building2, CircleDollarSign, Dices, Gavel, Handshake, Landmark,
  Map, Medal, ShieldCheck, Sparkles,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";

type Section = { title: string; body: string; bullets: string[] };
type Article = { label: string; eyebrow: string; title: string; intro: string; sections: Section[] };
type LocaleHelp = { trigger: string; title: string; description: string; guide: string; choose: string; articles: Article[] };

const icons = [BookOpen, Dices, Map, Building2, Gavel, Handshake, Landmark, Sparkles, Medal, ShieldCheck];

const help: Record<string, LocaleHelp> = {
  en: {
    trigger: "Help center", title: "The table guide", description: "A clear reference for every decision at Lotbound.", guide: "GAME REFERENCE", choose: "Choose a topic",
    articles: [
      { label: "The basics", eyebrow: "START HERE", title: "A game of ownership and timing", intro: "Lotbound is a competitive, social property game on a 42-tile board. Build a portfolio, manage your cash and credit, and read the table as carefully as the board.", sections: [
        { title: "What decides the game", body: "Players move around the board, acquire assets and respond to the costs and opportunities they meet.", bullets: ["The game supports 2–7 players.", "Property, cash, debt and turn position all matter; a strong move is not always the most expensive one.", "Use the player, assets, bank, deals, log and chat panels to keep the full table in view."] },
        { title: "Use the live game as authority", body: "Lotbound surfaces the available action and the exact value for the current room.", bullets: ["Room settings and on-screen prompts take precedence over general examples.", "The 42-tile board includes different kinds of spaces; read the landing result before confirming an action.", "The game log is useful when you need to review what happened."] },
      ]},
      { label: "Rooms & modes", eyebrow: "BEFORE THE FIRST ROLL", title: "Set the table to suit the match", intro: "Room settings define the conditions for a match. Check them before joining or starting, especially in a ranked room.", sections: [
        { title: "Room setup", body: "The room host configures the table before play begins.", bullets: ["Review the starting cash, credit limit, turn timer and seat count shown for the room.", "Rooms can be private or open; a private room may require its password.", "A match can include 2–7 players, with bots available for quick play."] },
        { title: "Ranked or casual", body: "Choose a mode that matches the kind of game you want.", bullets: ["Ranked games contribute to competitive rating; play with the same care you would expect from others.", "Casual tables are for a more relaxed match.", "The store does not sell a ranked win. Cosmetic choices do not change the board rules."] },
      ]},
      { label: "Turns & controls", eyebrow: "AT THE TABLE", title: "One turn, one decision at a time", intro: "The interface makes the current phase visible: waiting, roll, decision, auction, end of turn or game over.", sections: [
        { title: "Follow the phase", body: "When it is your turn, use the highlighted action and read its result before moving on.", bullets: ["Roll when the game indicates the roll phase.", "After landing, choose from the actions the game offers, such as buying or sending an unpurchased property to auction.", "Finish the turn when the available actions are complete. If the timer is active, keep an eye on it."] },
        { title: "Stay oriented", body: "The table provides context while other players act.", bullets: ["The turn indicator shows whose move is active.", "Use the log to review events and the player panel to compare positions.", "Spectators can watch; joining a table is a separate action when available."] },
      ]},
      { label: "Properties & rent", eyebrow: "BUILD YOUR PORTFOLIO", title: "Know what you own—and what it costs", intro: "Properties create income and negotiation leverage, but they also tie up capital. Check each tile's price and rent in the game before committing.", sections: [
        { title: "Buying and ownership", body: "A property offered to you is an opportunity, not an obligation.", bullets: ["Compare its displayed price with your cash, credit and next-turn needs.", "Ownership and asset status are visible in the Assets panel.", "If you decline a purchase, the game may offer an auction for that tile."] },
        { title: "Rent and building", body: "Rent is determined by the property's displayed rules and current state.", bullets: ["Check the rent value shown for the tile; it can differ as assets develop or change state.", "Build only when the game enables the action, and review its displayed cost first.", "Mortgage status can affect what you can do with an asset; use the controls and warnings shown in the game."] },
      ]},
      { label: "Auctions", eyebrow: "BID WITH INTENT", title: "A live contest for an unclaimed tile", intro: "Auctions let the table compete for property that was not purchased directly. They reward discipline as much as confidence.", sections: [
        { title: "During the auction", body: "Watch the current bid, leader and remaining time as the auction runs.", bullets: ["Submit a bid only if the displayed amount is worth the asset to you.", "A higher bid can improve your position, but it also reduces your available cash.", "The auction resolves when its timer or the game's close action ends it."] },
        { title: "A useful limit", body: "Decide what you can afford before chasing a rival's bid.", bullets: ["Factor in upcoming rent, debt and room credit settings.", "If you are not leading, the display shows the current leader and bid.", "The final result is recorded in the game log."] },
      ]},
      { label: "Deals", eyebrow: "NEGOTIATE", title: "Make the terms clear before you accept", intro: "Deals are a direct way to reshape ownership between players. A proposal is not complete until the other side accepts it.", sections: [
        { title: "Propose a deal", body: "Choose the player and specify what each side gives and receives.", bullets: ["Review both sides of the offer before sending.", "Only include assets or values that the deal form makes available.", "A pending offer can be accepted or rejected by its recipient."] },
        { title: "Keep the table informed", body: "Negotiation is part of the game, but the submitted terms are what count.", bullets: ["Read the exact offer rather than relying on chat promises.", "Check your assets and cash after a deal resolves.", "Use table chat for discussion; it does not itself transfer assets."] },
      ]},
      { label: "Bank & credit", eyebrow: "MANAGE LIQUIDITY", title: "Credit buys time, not certainty", intro: "The bank offers borrowing within the room's credit limit. Interest accrues every lap, so borrowing has a continuing cost.", sections: [
        { title: "Borrowing and repayment", body: "The Bank panel shows your available credit and current obligations.", bullets: ["Check the room's credit limit before planning around a loan.", "Choose an amount within the available limit; the interface shows the amount due.", "Repay when you can to reduce the balance and future pressure."] },
        { title: "Mortgages", body: "Mortgaging an asset is a separate way to manage cash flow.", bullets: ["Use the asset's mortgage action and read the displayed value and conditions.", "Redeeming a mortgage is available through the matching asset control when permitted.", "Avoid assuming a mortgaged asset behaves like an unencumbered one; follow its status and action prompts."] },
      ]},
      { label: "Spaces & events", eyebrow: "READ THE BOARD", title: "Every landing has its own context", intro: "Lotbound's 42 spaces are not all the same. The landing panel explains the result for the tile and event at hand.", sections: [
        { title: "On arrival", body: "Pause on the result before choosing a follow-up action.", bullets: ["Read the tile name and any amount or instruction shown.", "If the result offers a choice, decide from the current on-screen options.", "Space outcomes and event details are also reflected in the game log."] },
        { title: "Unexpected turns", body: "An event can change the economics of a match quickly.", bullets: ["Re-check cash, debt and asset status after an event.", "Do not rely on a previous turn's values if the board state has changed.", "The current game display is the source of truth for the specific effect."] },
      ]},
      { label: "Rating & titles", eyebrow: "COMPETE FAIRLY", title: "Rating is earned at the table", intro: "Ranked play is a measure of competitive results. Titles are unlocked through play, not sold as a shortcut.", sections: [
        { title: "Weekly rating", body: "The leaderboard tracks competitive performance over its weekly cycle.", bullets: ["Weekly rating resets Monday at 00:00 Kyiv time.", "Wins, games and rating are shown in the leaderboard.", "Titles have rating and win requirements; check the title panel for the exact threshold."] },
        { title: "Play the whole match", body: "A fair result depends on every player participating in good faith.", bullets: ["Use ranked rooms for genuine competition.", "Do not coordinate outcomes or exploit disconnects.", "Cosmetics and store purchases do not replace rating requirements."] },
      ]},
      { label: "Fair play & store", eyebrow: "THE LINE IS CLEAR", title: "Style is for sale. Ranked advantage is not.", intro: "Lotbound is built around fair ranked play. The store offers cosmetics and comfort items, not a way to purchase a competitive result.", sections: [
        { title: "What the store is for", body: "Items such as token skins, dice skins, board themes, avatar frames and chat packs personalize your experience.", bullets: ["Cosmetics change presentation, not the underlying game rules.", "Some boosts are specifically marked for casual play.", "Titles are earned through their listed rating and win requirements."] },
        { title: "Play fair", body: "Respect the people at your table and the integrity of the result.", bullets: ["Do not use outside coordination to manipulate ranked outcomes.", "Do not harass, spam or evade moderation.", "If something looks wrong, keep the log details and report it through the available support or moderation channel."] },
      ]},
    ],
  },
  uk: {
    trigger: "Довідка", title: "Путівник столом", description: "Зрозумілі правила для кожного рішення в Lotbound.", guide: "ДОВІДНИК ГРИ", choose: "Оберіть тему",
    articles: [
      { label: "Основи гри", eyebrow: "ПОЧНІТЬ ЗВІДСИ", title: "Гра про власність і вчасні рішення", intro: "Lotbound — змагальна соціальна гра про нерухомість на полі з 42 клітинок. Розвивайте активи, стежте за готівкою й кредитом та уважно читайте ситуацію за столом.", sections: [
        { title: "Що визначає гру", body: "Гравці рухаються полем, отримують активи та реагують на витрати й можливості.", bullets: ["У грі беруть участь 2–7 гравців.", "Важливі майно, готівка, борг і черга ходу — найдорожчий крок не завжди найкращий.", "Стежте за панелями гравців, активів, банку, угод, журналу й чату."] },
        { title: "Довіряйте поточному матчу", body: "Гра показує доступні дії та точні значення для конкретної кімнати.", bullets: ["Налаштування столу й підказки на екрані важливіші за загальні приклади.", "На полі 42 клітинки різних типів; прочитайте результат зупинки перед дією.", "Журнал допоможе відновити перебіг подій."] },
      ]},
      { label: "Кімнати й режими", eyebrow: "ДО ПЕРШОГО КИДКА", title: "Налаштуйте стіл під матч", intro: "Налаштування кімнати визначають умови партії. Перевірте їх перед входом або стартом, особливо в рейтинговій грі.", sections: [
        { title: "Параметри кімнати", body: "Господар налаштовує стіл до початку гри.", bullets: ["Перевірте стартовий капітал, кредитний ліміт, таймер і кількість місць.", "Кімнати бувають відкриті й приватні; для приватної може знадобитися пароль.", "У матчі беруть участь 2–7 гравців; швидка гра доступна з ботами."] },
        { title: "Рейтингова чи звичайна", body: "Оберіть режим відповідно до бажаного темпу й змагальності.", bullets: ["Рейтингові матчі впливають на рейтинг — грайте чесно й уважно.", "Звичайні столи підходять для невимушеної партії.", "Крамниця не продає перемогу в рейтинговій грі. Косметика не змінює правила поля."] },
      ]},
      { label: "Ходи й керування", eyebrow: "ЗА СТОЛОМ", title: "Один хід — одне рішення за раз", intro: "Інтерфейс показує поточну фазу: очікування, кидок, рішення, аукціон, кінець ходу або завершення гри.", sections: [
        { title: "Дотримуйтеся фази", body: "Коли настає ваш хід, скористайтеся доступною дією та прочитайте результат.", bullets: ["Кидайте кубики, коли гра показує фазу кидка.", "Після зупинки оберіть запропоновану дію — наприклад купівлю або аукціон на непридбану ділянку.", "Завершіть хід, коли доступні дії виконано. Якщо працює таймер — стежте за ним."] },
        { title: "Не втрачайте контекст", body: "Стіл показує, що відбувається, поки ходять інші.", bullets: ["Індикатор ходу показує активного гравця.", "Журнал допоможе згадати події, а панель гравців — порівняти позиції.", "Глядачі можуть спостерігати; приєднання доступне окремо, якщо відкрите."] },
      ]},
      { label: "Власність і оренда", eyebrow: "ЗБИРАЙТЕ АКТИВИ", title: "Знайте, чим володієте і скільки це коштує", intro: "Власність приносить дохід і дає перевагу в переговорах, але зв'язує капітал. Перевіряйте ціну й оренду на клітинці перед рішенням.", sections: [
        { title: "Купівля та власність", body: "Пропозиція купити — це можливість, а не обов'язок.", bullets: ["Порівняйте ціну з готівкою, кредитом і потребами наступного ходу.", "Власність і статус активів видно на вкладці «Активи».", "Якщо відмовитися від купівлі, гра може запропонувати аукціон на клітинку."] },
        { title: "Оренда й будівництво", body: "Оренда залежить від правил і поточного стану активу.", bullets: ["Перевіряйте показану оренду: вона може змінюватися зі станом активу.", "Будуйте лише коли дія доступна, і спершу перевірте її вартість.", "Застава може впливати на доступні дії — орієнтуйтеся на статус і попередження гри."] },
      ]},
      { label: "Аукціони", eyebrow: "СТАВТЕ З РОЗУМОМ", title: "Змагання за вільну клітинку", intro: "Аукціон дає змогу позмагатися за власність, яку не придбали одразу. Тут важлива дисципліна не менше за впевненість.", sections: [
        { title: "Під час аукціону", body: "Стежте за поточною ставкою, лідером і часом.", bullets: ["Ставте лише тоді, коли показана сума виправдана для вас.", "Вища ставка покращує позицію, але зменшує доступну готівку.", "Аукціон завершується за таймером або дією закриття гри."] },
        { title: "Визначте межу", body: "Заздалегідь вирішіть, скільки можете витратити.", bullets: ["Врахуйте майбутню оренду, борг і кредитні умови кімнати.", "Якщо ви не лідируєте, інтерфейс показує поточного лідера і ставку.", "Підсумок аукціону з'являється в журналі гри."] },
      ]},
      { label: "Угоди", eyebrow: "ДОМОВЛЯЙТЕСЯ", title: "Уточніть умови до прийняття", intro: "Угоди між гравцями змінюють власність. Пропозиція не виконується, доки інша сторона її не прийме.", sections: [
        { title: "Запропонуйте угоду", body: "Оберіть гравця та вкажіть, що кожна сторона віддає й отримує.", bullets: ["Перевірте обидві частини пропозиції перед надсиланням.", "Додавайте лише активи й суми, доступні у формі угоди.", "Отримувач може прийняти або відхилити очікувану пропозицію."] },
        { title: "Чітко фіксуйте домовленість", body: "Переговори — частина гри, але значення мають надіслані умови.", bullets: ["Читайте саму пропозицію, а не покладайтеся лише на слова в чаті.", "Після виконання перевірте активи й баланс.", "Чат призначений для обговорення; сам по собі він нічого не передає."] },
      ]},
      { label: "Банк і кредит", eyebrow: "КЕРУЙТЕ ЛІКВІДНІСТЮ", title: "Кредит дає час, але не гарантію", intro: "Банк дозволяє позичати в межах ліміту кімнати. Відсотки нараховуються щоколу, тож позика має постійну ціну.", sections: [
        { title: "Позика й погашення", body: "Вкладка «Банк» показує доступний кредит і зобов'язання.", bullets: ["Плануючи позику, перевірте кредитний ліміт столу.", "Оберіть суму в межах доступного ліміту; інтерфейс покаже зобов'язання.", "За можливості погашайте борг, щоб зменшити баланс і майбутній тиск."] },
        { title: "Застава", body: "Застава активу — окремий спосіб керувати грошовим потоком.", bullets: ["Використайте дію застави й перевірте показану суму та умови.", "Викуп доступний через відповідну дію активу, якщо це дозволено.", "Заставлений актив не слід вважати вільним від обмежень — стежте за його статусом."] },
      ]},
      { label: "Клітинки й події", eyebrow: "ЧИТАЙТЕ ПОЛЕ", title: "Кожна зупинка має свій контекст", intro: "42 клітинки Lotbound відрізняються одна від одної. Панель зупинки пояснює результат конкретної клітинки чи події.", sections: [
        { title: "Після зупинки", body: "Перш ніж діяти, прочитайте результат.", bullets: ["Перевірте назву клітинки, суму й інструкцію.", "Якщо гра пропонує вибір, обирайте з доступних варіантів.", "Результати й подробиці подій також зберігаються в журналі."] },
        { title: "Несподівані зміни", body: "Подія може швидко змінити економіку матчу.", bullets: ["Після події перевірте готівку, борг і статус активів.", "Не покладайтеся на старі значення, якщо стан поля змінився.", "Для конкретного ефекту авторитетним є поточний екран гри."] },
      ]},
      { label: "Рейтинг і титули", eyebrow: "ЗМАГАЙТЕСЯ ЧЕСНО", title: "Рейтинг заробляють за столом", intro: "Рейтингова гра відображає змагальний результат. Титули відкриваються грою, а не купуються як короткий шлях.", sections: [
        { title: "Тижневий рейтинг", body: "Таблиця лідерів відстежує результати протягом тижневого циклу.", bullets: ["Тижневий рейтинг скидається щопонеділка о 00:00 за Києвом.", "Перемоги, партії та рейтинг показані в таблиці лідерів.", "Титули мають вимоги до рейтингу й перемог — точний поріг дивіться в картці титулу."] },
        { title: "Дограйте матч", body: "Чесний результат залежить від добросовісної участі всіх.", bullets: ["Використовуйте рейтингові кімнати для справжнього змагання.", "Не домовляйтеся про результат і не зловживайте від'єднаннями.", "Косметика й покупки не замінюють вимоги рейтингу."] },
      ]},
      { label: "Чесна гра й крамниця", eyebrow: "МЕЖА ЧІТКА", title: "Стиль можна придбати. Перевагу в рейтингу — ні.", intro: "Lotbound підтримує чесну рейтингову гру. Крамниця пропонує косметику й зручності, а не спосіб купити змагальний результат.", sections: [
        { title: "Для чого крамниця", body: "Фішки, кубики, теми поля, рамки аватара й набори чату персоналізують досвід.", bullets: ["Косметика змінює вигляд, а не правила гри.", "Деякі бусти позначені лише для звичайного режиму.", "Титули здобувають за вказаними вимогами до рейтингу й перемог."] },
        { title: "Грайте чесно", body: "Поважайте людей за столом і чесність результату.", bullets: ["Не координуйте сторонні дії, щоб маніпулювати рейтингом.", "Не переслідуйте інших, не спамте й не обходьте модерацію.", "Якщо помітили проблему, збережіть дані з журналу та скористайтеся доступним каналом підтримки чи модерації."] },
      ]},
    ],
  },
  ru: {
    trigger: "Справка", title: "Путеводитель по столу", description: "Понятный справочник для каждого решения в Lotbound.", guide: "СПРАВОЧНИК ИГРЫ", choose: "Выберите тему",
    articles: [
      { label: "Основы игры", eyebrow: "НАЧНИТЕ ЗДЕСЬ", title: "Игра о собственности и верном моменте", intro: "Lotbound — соревновательная социальная игра о недвижимости на поле из 42 клеток. Развивайте активы, следите за наличными и кредитом, внимательно читайте ситуацию за столом.", sections: [
        { title: "Что влияет на исход", body: "Игроки перемещаются по полю, получают активы и реагируют на расходы и возможности.", bullets: ["В матче участвуют 2–7 игроков.", "Важны имущество, наличные, долг и очередь хода — самый дорогой ход не всегда лучший.", "Следите за панелями игроков, активов, банка, сделок, журнала и чата."] },
        { title: "Ориентируйтесь на текущую игру", body: "Игра показывает доступные действия и точные значения для комнаты.", bullets: ["Настройки стола и подсказки на экране важнее общих примеров.", "На поле 42 разные клетки; прочитайте результат остановки перед действием.", "Журнал поможет восстановить ход событий."] },
      ]},
      { label: "Комнаты и режимы", eyebrow: "ДО ПЕРВОГО БРОСКА", title: "Настройте стол под матч", intro: "Настройки комнаты определяют условия игры. Проверьте их до входа или старта, особенно в рейтинговой комнате.", sections: [
        { title: "Настройка комнаты", body: "Хозяин настраивает стол до начала матча.", bullets: ["Проверьте стартовый капитал, кредитный лимит, таймер и число мест.", "Комнаты бывают открытыми и приватными; для приватной может понадобиться пароль.", "В матче участвуют 2–7 игроков; для быстрой игры доступны боты."] },
        { title: "Рейтинг или обычная игра", body: "Выберите режим под желаемый уровень соревнования.", bullets: ["Рейтинговые матчи влияют на рейтинг — играйте честно и внимательно.", "Обычные столы подходят для спокойной партии.", "Магазин не продаёт победу в рейтинге. Косметика не меняет правила поля."] },
      ]},
      { label: "Ходы и управление", eyebrow: "ЗА СТОЛОМ", title: "Один ход — одно решение за раз", intro: "Интерфейс показывает фазу: ожидание, бросок, решение, аукцион, конец хода или завершение игры.", sections: [
        { title: "Следуйте фазам", body: "Когда наступает ваш ход, используйте доступное действие и прочитайте его результат.", bullets: ["Бросайте кубики, когда игра показывает фазу броска.", "После остановки выберите предложенное действие — например покупку или аукцион на свободный участок.", "Завершите ход, когда доступные действия выполнены. Следите за таймером, если он активен."] },
        { title: "Сохраняйте контекст", body: "Стол показывает происходящее, пока ходят другие.", bullets: ["Индикатор показывает активного игрока.", "Журнал помогает вспомнить события, панель игроков — сравнить позиции.", "Зрители могут смотреть; присоединение доступно отдельно, если открыто."] },
      ]},
      { label: "Собственность и рента", eyebrow: "СОБИРАЙТЕ АКТИВЫ", title: "Знайте, чем владеете и сколько это стоит", intro: "Собственность приносит доход и помогает в переговорах, но связывает капитал. Проверяйте цену и ренту клетки перед решением.", sections: [
        { title: "Покупка и владение", body: "Предложение купить — возможность, а не обязанность.", bullets: ["Сравните цену с наличными, кредитом и потребностями следующего хода.", "Владение и статус активов видны на вкладке активов.", "Если отказаться от покупки, игра может предложить аукцион на клетку."] },
        { title: "Рента и строительство", body: "Рента определяется правилами и текущим состоянием собственности.", bullets: ["Проверяйте показанную ренту: она может меняться с состоянием актива.", "Стройте, только когда действие доступно, предварительно проверив стоимость.", "Залог может ограничить действия с активом — следуйте его статусу и подсказкам игры."] },
      ]},
      { label: "Аукционы", eyebrow: "СТАВЬТЕ ОСОЗНАННО", title: "Соревнование за свободную клетку", intro: "Аукцион позволяет побороться за собственность, которую не купили сразу. Здесь важна дисциплина не меньше уверенности.", sections: [
        { title: "Во время аукциона", body: "Следите за текущей ставкой, лидером и временем.", bullets: ["Ставьте, только если сумма оправдана для вас.", "Высокая ставка улучшает позицию, но уменьшает доступные наличные.", "Аукцион завершается по таймеру или действию закрытия игры."] },
        { title: "Определите предел", body: "Заранее решите, сколько можете потратить.", bullets: ["Учитывайте будущую ренту, долг и кредитные условия комнаты.", "Если вы не лидер, интерфейс показывает текущего лидера и ставку.", "Итог аукциона записывается в журнал игры."] },
      ]},
      { label: "Сделки", eyebrow: "ДОГОВАРИВАЙТЕСЬ", title: "Уточните условия до принятия", intro: "Сделки меняют собственность между игроками. Предложение не исполняется, пока другая сторона его не примет.", sections: [
        { title: "Предложить сделку", body: "Выберите игрока и укажите, что каждая сторона отдаёт и получает.", bullets: ["Проверьте обе стороны предложения перед отправкой.", "Добавляйте только активы и суммы, доступные в форме сделки.", "Получатель может принять или отклонить ожидающее предложение."] },
        { title: "Фиксируйте условия", body: "Переговоры — часть игры, но важны отправленные условия.", bullets: ["Читайте само предложение, а не полагайтесь только на сообщения в чате.", "После завершения сделки проверьте активы и баланс.", "Чат нужен для обсуждения; сам по себе он ничего не передаёт."] },
      ]},
      { label: "Банк и кредит", eyebrow: "УПРАВЛЯЙТЕ ЛИКВИДНОСТЬЮ", title: "Кредит даёт время, но не гарантию", intro: "Банк позволяет занимать в пределах лимита комнаты. Проценты начисляются каждый круг, поэтому у займа есть постоянная цена.", sections: [
        { title: "Займ и погашение", body: "Вкладка банка показывает доступный кредит и обязательства.", bullets: ["Перед планированием займа проверьте кредитный лимит стола.", "Выберите сумму в пределах лимита; интерфейс покажет обязательство.", "По возможности погашайте долг, чтобы уменьшить баланс и давление в будущем."] },
        { title: "Залог", body: "Залог актива — отдельный способ управлять денежным потоком.", bullets: ["Используйте действие залога и проверьте показанную сумму и условия.", "Выкуп доступен через соответствующее действие актива, если разрешён.", "Заложенный актив не следует считать свободным от ограничений — смотрите на его статус."] },
      ]},
      { label: "Клетки и события", eyebrow: "ЧИТАЙТЕ ПОЛЕ", title: "У каждой остановки свой контекст", intro: "Все 42 клетки Lotbound отличаются. Панель остановки объясняет результат конкретной клетки или события.", sections: [
        { title: "После остановки", body: "Прочитайте результат, прежде чем действовать.", bullets: ["Проверьте название клетки, сумму и инструкцию.", "Если игра предлагает выбор, выбирайте из доступных вариантов.", "Результаты и подробности событий также сохраняются в журнале."] },
        { title: "Неожиданные перемены", body: "Событие может быстро изменить экономику матча.", bullets: ["После события проверьте наличные, долг и статус активов.", "Не полагайтесь на старые значения, если состояние поля изменилось.", "Для конкретного эффекта главным источником является текущий экран игры."] },
      ]},
      { label: "Рейтинг и звания", eyebrow: "СОРЕВНУЙТЕСЬ ЧЕСТНО", title: "Рейтинг зарабатывают за столом", intro: "Рейтинговая игра отражает соревновательный результат. Звания открываются игрой, а не покупаются.", sections: [
        { title: "Недельный рейтинг", body: "Таблица лидеров отслеживает результаты в недельном цикле.", bullets: ["Недельный рейтинг сбрасывается каждый понедельник в 00:00 по Киеву.", "Победы, игры и рейтинг показаны в таблице лидеров.", "У званий есть требования к рейтингу и победам — точный порог указан в карточке звания."] },
        { title: "Играйте до конца", body: "Честный результат зависит от добросовестного участия всех игроков.", bullets: ["Используйте рейтинговые комнаты для настоящего соревнования.", "Не договаривайтесь о результате и не злоупотребляйте отключениями.", "Косметика и покупки не заменяют требования рейтинга."] },
      ]},
      { label: "Честная игра и магазин", eyebrow: "ГРАНИЦА ЯСНА", title: "Стиль продаётся. Преимущество в рейтинге — нет.", intro: "Lotbound поддерживает честную рейтинговую игру. Магазин предлагает косметику и удобства, а не способ купить соревновательный результат.", sections: [
        { title: "Для чего магазин", body: "Фишки, кубики, темы поля, рамки аватара и наборы чата персонализируют игру.", bullets: ["Косметика меняет внешний вид, но не правила.", "Некоторые усиления предназначены только для обычного режима.", "Звания получают по указанным требованиям рейтинга и побед."] },
        { title: "Играйте честно", body: "Уважайте людей за столом и честность результата.", bullets: ["Не координируйте действия извне, чтобы манипулировать рейтингом.", "Не преследуйте игроков, не спамьте и не обходите модерацию.", "При проблеме сохраните данные журнала и обратитесь по доступному каналу поддержки или модерации."] },
      ]},
    ],
  },
  he: {
    trigger: "מרכז עזרה", title: "מדריך השולחן", description: "מידע ברור לכל החלטה ב-Lotbound.", guide: "מדריך המשחק", choose: "בחרו נושא",
    articles: [
      { label: "היסודות", eyebrow: "מתחילים כאן", title: "משחק של בעלות ותזמון", intro: "Lotbound הוא משחק נכסים תחרותי וחברתי על לוח בן 42 משבצות. בנו תיק נכסים, נהלו מזומן ואשראי וקראו את מצב השולחן.", sections: [
        { title: "מה משפיע על המשחק", body: "השחקנים נעים על הלוח, רוכשים נכסים ומתמודדים עם עלויות והזדמנויות.", bullets: ["במשחק משתתפים 2–7 שחקנים.", "נכסים, מזומן, חוב וסדר התור חשובים; המהלך היקר ביותר אינו תמיד הטוב ביותר.", "היעזרו בלשוניות השחקנים, הנכסים, הבנק, העסקאות, היומן והצ׳אט."] },
        { title: "המשחק הנוכחי הוא הקובע", body: "המשחק מציג את הפעולות והערכים הזמינים בחדר שלכם.", bullets: ["הגדרות החדר וההנחיות שעל המסך קודמות לדוגמאות כלליות.", "בלוח 42 משבצות מסוגים שונים; קראו את תוצאת הנחיתה לפני פעולה.", "היומן עוזר לבדוק מה קרה."] },
      ]},
      { label: "חדרים ומצבים", eyebrow: "לפני ההטלה הראשונה", title: "התאימו את השולחן למשחק", intro: "הגדרות החדר קובעות את תנאי המשחק. בדקו אותן לפני הצטרפות או התחלה, במיוחד בחדר מדורג.", sections: [
        { title: "הגדרת חדר", body: "מארח החדר מגדיר את השולחן לפני תחילת המשחק.", bullets: ["בדקו את המזומן ההתחלתי, מסגרת האשראי, טיימר התור ומספר המקומות.", "חדר יכול להיות פתוח או פרטי; ייתכן שסיסמה נדרשת לחדר פרטי.", "במשחק משתתפים 2–7 שחקנים; משחק מהיר זמין עם בוטים."] },
        { title: "מדורג או רגיל", body: "בחרו מצב שמתאים לסוג המשחק הרצוי.", bullets: ["משחקים מדורגים משפיעים על הדירוג — שחקו בהגינות וברצינות.", "שולחנות רגילים מתאימים למשחק נינוח.", "החנות אינה מוכרת ניצחון מדורג. פריטים קוסמטיים אינם משנים את חוקי הלוח."] },
      ]},
      { label: "תורות ובקרות", eyebrow: "בשולחן", title: "החלטה אחת בכל שלב", intro: "הממשק מציג את השלב הנוכחי: המתנה, הטלה, החלטה, מכירה פומבית, סיום תור או סוף המשחק.", sections: [
        { title: "פעלו לפי השלב", body: "כשהתור שלכם מגיע, השתמשו בפעולה המסומנת וקראו את התוצאה.", bullets: ["הטילו כשהמשחק מציג את שלב ההטלה.", "אחרי נחיתה, בחרו בין הפעולות שהמשחק מציע, כמו קנייה או מכירה פומבית.", "סיימו את התור לאחר השלמת הפעולות הזמינות. שימו לב לטיימר אם הוא פעיל."] },
        { title: "שמרו על הקשר", body: "השולחן מציג את המצב גם כשהשחקנים האחרים פועלים.", bullets: ["מחוון התור מציג מי משחק כעת.", "היומן מסכם אירועים ולוח השחקנים מאפשר להשוות מצבים.", "צופים יכולים לצפות; הצטרפות היא פעולה נפרדת כשהיא זמינה."] },
      ]},
      { label: "נכסים ושכר דירה", eyebrow: "בנו תיק נכסים", title: "דעו מה בבעלותכם ומה המחיר", intro: "נכסים יוצרים הכנסה וכוח מיקוח, אך קושרים הון. בדקו את המחיר ושכר הדירה שמוצגים לפני החלטה.", sections: [
        { title: "קנייה ובעלות", body: "הצעת קנייה היא הזדמנות, לא חובה.", bullets: ["השוו את המחיר למזומן, לאשראי ולצרכים בתור הבא.", "הבעלות ומצב הנכסים מופיעים בלשונית הנכסים.", "אם תסרבו לקנות, המשחק עשוי להציע מכירה פומבית למשבצת."] },
        { title: "שכר דירה ובנייה", body: "שכר הדירה נקבע לפי הכללים והמצב הנוכחי של הנכס.", bullets: ["בדקו את שכר הדירה שמוצג; הוא עשוי להשתנות עם מצב הנכס.", "בנו רק כשהפעולה זמינה, ובדקו קודם את העלות.", "משכון עשוי להשפיע על הפעולות הזמינות — פעלו לפי הסטטוס וההודעות במשחק."] },
      ]},
      { label: "מכירות פומביות", eyebrow: "הציעו בכוונה", title: "תחרות על משבצת פנויה", intro: "מכירה פומבית מאפשרת להתחרות על נכס שלא נקנה מיד. משמעת חשובה כאן לא פחות מביטחון.", sections: [
        { title: "במהלך המכירה", body: "עקבו אחר ההצעה הנוכחית, המוביל והזמן.", bullets: ["הציעו רק אם הסכום שמוצג מתאים לערך הנכס עבורכם.", "הצעה גבוהה משפרת את המיקום אך מפחיתה את המזומן הזמין.", "המכירה מסתיימת כשהטיימר או פעולת הסגירה במשחק מסתיימים."] },
        { title: "קבעו גבול", body: "החליטו מראש כמה תוכלו להוציא.", bullets: ["חשבו על שכר דירה עתידי, חוב ותנאי האשראי בחדר.", "אם אינכם מובילים, הממשק מציג את המוביל וההצעה הנוכחית.", "תוצאת המכירה מתועדת ביומן המשחק."] },
      ]},
      { label: "עסקאות", eyebrow: "נהלו משא ומתן", title: "ודאו את התנאים לפני אישור", intro: "עסקאות משנות בעלות בין שחקנים. הצעה אינה מתבצעת עד שהצד השני מאשר אותה.", sections: [
        { title: "הציעו עסקה", body: "בחרו שחקן והגדירו מה כל צד נותן ומקבל.", bullets: ["בדקו את שני חלקי ההצעה לפני השליחה.", "כללו רק נכסים וערכים שהטופס מאפשר.", "הנמען יכול לקבל או לדחות הצעה ממתינה."] },
        { title: "הסתמכו על התנאים הכתובים", body: "משא ומתן הוא חלק מהמשחק, אך התנאים שנשלחו הם הקובעים.", bullets: ["קראו את ההצעה עצמה ואל תסתמכו רק על הבטחות בצ׳אט.", "בדקו את הנכסים והמזומן לאחר השלמת עסקה.", "הצ׳אט מיועד לדיון; הוא אינו מעביר נכסים בעצמו."] },
      ]},
      { label: "בנק ואשראי", eyebrow: "נהלו נזילות", title: "אשראי קונה זמן, לא ודאות", intro: "הבנק מאפשר הלוואה עד למסגרת החדר. ריבית נצברת בכל סיבוב, ולכן להלוואה יש עלות מתמשכת.", sections: [
        { title: "הלוואה והחזר", body: "לשונית הבנק מציגה אשראי זמין והתחייבויות.", bullets: ["בדקו את מסגרת האשראי לפני שתתכננו הלוואה.", "בחרו סכום במסגרת הזמינה; הממשק יציג את ההתחייבות.", "החזירו כשאפשר כדי לצמצם את היתרה והלחץ בהמשך."] },
        { title: "משכנתה", body: "משכון נכס הוא דרך נפרדת לנהל תזרים מזומנים.", bullets: ["השתמשו בפעולת המשכון ובדקו את הסכום והתנאים המוצגים.", "פדיון משכון זמין דרך בקרת הנכס המתאימה כשהוא מותר.", "נכס ממושכן אינו חופשי מהגבלות — בדקו את הסטטוס וההנחיות."] },
      ]},
      { label: "משבצות ואירועים", eyebrow: "קראו את הלוח", title: "לכל נחיתה יש הקשר משלה", intro: "42 המשבצות של Lotbound אינן זהות. לוח הנחיתה מסביר את התוצאה של המשבצת או האירוע הנוכחיים.", sections: [
        { title: "עם הנחיתה", body: "עצרו וקראו את התוצאה לפני פעולה נוספת.", bullets: ["בדקו את שם המשבצת, הסכום וההוראה.", "אם מוצגת בחירה, בחרו מתוך האפשרויות שעל המסך.", "תוצאות ופרטי אירועים מופיעים גם ביומן המשחק."] },
        { title: "שינויים מפתיעים", body: "אירוע יכול לשנות במהירות את כלכלת המשחק.", bullets: ["בדקו מזומן, חוב ומצב נכסים לאחר אירוע.", "אל תסתמכו על ערכים קודמים אם מצב הלוח השתנה.", "תצוגת המשחק הנוכחית היא המקור להשפעה המסוימת."] },
      ]},
      { label: "דירוג ותארים", eyebrow: "התחרו בהגינות", title: "דירוג מרוויחים ליד השולחן", intro: "משחק מדורג משקף תוצאות תחרותיות. תארים נפתחים במשחק ואינם נמכרים כקיצור דרך.", sections: [
        { title: "דירוג שבועי", body: "טבלת המובילים עוקבת אחר ביצועים במחזור השבועי.", bullets: ["הדירוג השבועי מתאפס בכל יום שני ב-00:00 לפי שעון קייב.", "ניצחונות, משחקים ודירוג מוצגים בטבלת המובילים.", "לתארים יש דרישות דירוג וניצחונות; בדקו את הסף המדויק בפרטי התואר."] },
        { title: "שחקו עד הסוף", body: "תוצאה הוגנת דורשת השתתפות בתום לב של כולם.", bullets: ["השתמשו בחדרים מדורגים לתחרות אמיתית.", "אל תתאמו תוצאות ואל תנצלו ניתוקים.", "רכישות קוסמטיות אינן מחליפות דרישות דירוג."] },
      ]},
      { label: "משחק הוגן וחנות", eyebrow: "הגבול ברור", title: "סגנון אפשר לקנות. יתרון בדירוג — לא.", intro: "Lotbound נבנה למשחק מדורג הוגן. החנות מציעה קוסמטיקה ונוחות, לא דרך לרכוש תוצאה תחרותית.", sections: [
        { title: "למה מיועדת החנות", body: "עיצובי אסימונים וקוביות, ערכות לוח, מסגרות אווטאר וחבילות צ׳אט מתאימים את החוויה.", bullets: ["קוסמטיקה משנה מראה, לא את חוקי המשחק.", "חלק מהבוסטים מיועדים במפורש למשחק רגיל.", "תארים מרוויחים לפי דרישות הדירוג והניצחונות שמוצגות."] },
        { title: "שחקו בהגינות", body: "כבדו את המשתתפים ואת אמינות התוצאה.", bullets: ["אל תתאמו פעולות מחוץ למשחק כדי להשפיע על תוצאות מדורגות.", "אל תטרידו, תספימו או תעקפו את כלי הניהול.", "אם משהו נראה לא תקין, שמרו פרטים מהיומן ופנו לערוץ התמיכה או הניהול הזמין."] },
      ]},
    ],
  },
  ka: {
    trigger: "დახმარება", title: "თამაშის გზამკვლევი", description: "გასაგები ცნობარი Lotbound-ში ყოველი გადაწყვეტილებისთვის.", guide: "თამაშის ცნობარი", choose: "აირჩიეთ თემა",
    articles: [
      { label: "საფუძვლები", eyebrow: "დაიწყეთ აქ", title: "საკუთრებისა და სწორი დროის თამაში", intro: "Lotbound არის კონკურენტული, სოციალური ქონების თამაში 42 უჯრიან დაფაზე. განავითარეთ აქტივები, აკონტროლეთ ნაღდი ფული და კრედიტი, ყურადღებით დააკვირდით მაგიდას.", sections: [
        { title: "რა განსაზღვრავს თამაშს", body: "მოთამაშეები მოძრაობენ დაფაზე, იძენენ აქტივებს და პასუხობენ ხარჯებსა და შესაძლებლობებს.", bullets: ["თამაშში მონაწილეობს 2–7 მოთამაშე.", "მნიშვნელოვანია ქონება, ნაღდი ფული, ვალი და სვლის რიგი — ყველაზე ძვირი სვლა ყოველთვის საუკეთესო არ არის.", "გამოიყენეთ მოთამაშეების, აქტივების, ბანკის, გარიგებების, ჟურნალისა და ჩატის ჩანართები."] },
        { title: "მიმდინარე თამაშია მთავარი", body: "თამაში აჩვენებს ოთახისთვის ხელმისაწვდომ მოქმედებებსა და ზუსტ მნიშვნელობებს.", bullets: ["ოთახის პარამეტრები და ეკრანზე მოცემული მითითებები ზოგად მაგალითებზე მნიშვნელოვანია.", "42 უჯრიან დაფაზე სხვადასხვა სივრცეა; მოქმედებამდე წაიკითხეთ გაჩერების შედეგი.", "ჟურნალი დაგეხმარებათ მომხდარის გადახედვაში."] },
      ]},
      { label: "ოთახები და რეჟიმები", eyebrow: "პირველ გაგორებამდე", title: "მოარგეთ მაგიდა თამაშს", intro: "ოთახის პარამეტრები განსაზღვრავს თამაშის პირობებს. შეამოწმეთ ისინი შესვლამდე ან დაწყებამდე, განსაკუთრებით რეიტინგულ ოთახში.", sections: [
        { title: "ოთახის მოწყობა", body: "მასპინძელი თამაშის დაწყებამდე აყენებს მაგიდის პარამეტრებს.", bullets: ["შეამოწმეთ საწყისი თანხა, საკრედიტო ლიმიტი, სვლის ტაიმერი და ადგილების რაოდენობა.", "ოთახი შეიძლება ღია ან კერძო იყოს; კერძოსთვის შესაძლოა პაროლი დაგჭირდეთ.", "თამაშში მონაწილეობს 2–7 მოთამაშე; სწრაფი თამაში ბოტებთანაც ხელმისაწვდომია."] },
        { title: "რეიტინგული თუ ჩვეულებრივი", body: "აირჩიეთ სასურველი შეჯიბრის მიხედვით.", bullets: ["რეიტინგული თამაშები რეიტინგზე მოქმედებს — ითამაშეთ სამართლიანად.", "ჩვეულებრივი მაგიდები უფრო თავისუფალი თამაშისთვისაა.", "მაღაზია რეიტინგულ გამარჯვებას არ ყიდის. კოსმეტიკა დაფის წესებს არ ცვლის."] },
      ]},
      { label: "სვლები და მართვა", eyebrow: "მაგიდასთან", title: "თითო სვლაზე თითო გადაწყვეტილება", intro: "ინტერფეისი აჩვენებს მიმდინარე ფაზას: ლოდინი, გაგორება, გადაწყვეტილება, აუქციონი, სვლის დასასრული ან თამაშის დასრულება.", sections: [
        { title: "მიჰყევით ფაზას", body: "როცა თქვენი სვლაა, გამოიყენეთ მონიშნული მოქმედება და წაიკითხეთ შედეგი.", bullets: ["გააგორეთ მაშინ, როცა თამაში გაგორების ფაზას აჩვენებს.", "გაჩერების შემდეგ აირჩიეთ შეთავაზებული მოქმედება, მაგალითად ყიდვა ან აუქციონი.", "დაასრულეთ სვლა ხელმისაწვდომი მოქმედებების შემდეგ. აქტიური ტაიმერი გაითვალისწინეთ."] },
        { title: "შეინარჩუნეთ ორიენტაცია", body: "მაგიდა აჩვენებს ვითარებას, სანამ სხვები თამაშობენ.", bullets: ["სვლის ინდიკატორი აჩვენებს აქტიურ მოთამაშეს.", "ჟურნალი მოვლენებს აჯამებს, მოთამაშეების პანელი კი პოზიციების შედარებაში გეხმარებათ.", "მაყურებლებს შეუძლიათ ყურება; შეერთება ცალკე მოქმედებაა, თუ ხელმისაწვდომია."] },
      ]},
      { label: "ქონება და ქირა", eyebrow: "შექმენით აქტივები", title: "იცოდეთ რას ფლობთ და რა ღირს", intro: "ქონებას შემოსავალი და მოლაპარაკების ძალა მოაქვს, თუმცა კაპიტალს აბამს. გადაწყვეტილებამდე შეამოწმეთ უჯრის ფასი და ქირა.", sections: [
        { title: "ყიდვა და საკუთრება", body: "ყიდვის შეთავაზება შესაძლებლობაა და არა ვალდებულება.", bullets: ["შეადარეთ ფასი ნაღდ ფულს, კრედიტსა და მომდევნო სვლის საჭიროებებს.", "საკუთრება და აქტივის სტატუსი აქტივების ჩანართში ჩანს.", "უარის შემდეგ თამაშმა შესაძლოა ამ უჯრაზე აუქციონი შემოგთავაზოთ."] },
        { title: "ქირა და მშენებლობა", body: "ქირა განისაზღვრება ქონების ნაჩვენები წესებითა და მდგომარეობით.", bullets: ["შეამოწმეთ ნაჩვენები ქირა; აქტივის მდგომარეობის შეცვლასთან ერთად ის შეიძლება შეიცვალოს.", "ააშენეთ მხოლოდ მაშინ, როცა მოქმედება ხელმისაწვდომია და წინასწარ შეამოწმეთ ფასი.", "იპოთეკამ შესაძლოა აქტივის მოქმედებები შეზღუდოს — მიჰყევით თამაშის სტატუსსა და მითითებებს."] },
      ]},
      { label: "აუქციონები", eyebrow: "შეთავაზება გააზრებულად", title: "კონკურსი თავისუფალ უჯრაზე", intro: "აუქციონი საშუალებას გაძლევთ იბრძოლოთ ქონებისთვის, რომელიც მაშინვე არ შეიძინეს. აქ დისციპლინა თავდაჯერებულობასავით მნიშვნელოვანია.", sections: [
        { title: "აუქციონის დროს", body: "დააკვირდით მიმდინარე შეთავაზებას, ლიდერსა და დროს.", bullets: ["შეთავაზება გააკეთეთ მხოლოდ მაშინ, თუ ნაჩვენები თანხა აქტივისთვის მისაღებია.", "მაღალი შეთავაზება პოზიციას აუმჯობესებს, მაგრამ ხელმისაწვდომ ფულს ამცირებს.", "აუქციონი ტაიმერის ან თამაშის დახურვის მოქმედებით სრულდება."] },
        { title: "დააწესეთ ზღვარი", body: "წინასწარ გადაწყვიტეთ, რამდენის დახარჯვა შეგიძლიათ.", bullets: ["გაითვალისწინეთ მომავალი ქირა, ვალი და ოთახის საკრედიტო პირობები.", "თუ ლიდერი არ ხართ, ინტერფეისი აჩვენებს მიმდინარე ლიდერსა და შეთავაზებას.", "აუქციონის შედეგი თამაშის ჟურნალში აისახება."] },
      ]},
      { label: "გარიგებები", eyebrow: "მოლაპარაკება", title: "დადასტურებამდე შეამოწმეთ პირობები", intro: "გარიგებები მოთამაშეებს შორის საკუთრებას ცვლის. შეთავაზება სრულდება მხოლოდ მეორე მხარის მიღების შემდეგ.", sections: [
        { title: "შეთავაზეთ გარიგება", body: "აირჩიეთ მოთამაშე და მიუთითეთ, რას გასცემს და მიიღებს თითოეული მხარე.", bullets: ["გაგზავნამდე გადაამოწმეთ შეთავაზების ორივე მხარე.", "ჩართეთ მხოლოდ ფორმაში ხელმისაწვდომი აქტივები და თანხები.", "მიმღებს შეუძლია მომლოდინე შეთავაზების მიღება ან უარყოფა."] },
        { title: "პირობები მკაფიოდ დააფიქსირეთ", body: "მოლაპარაკება თამაშის ნაწილია, მაგრამ ძალაში გაგზავნილი პირობებია.", bullets: ["წაიკითხეთ თავად შეთავაზება და მხოლოდ ჩატის დაპირებებს ნუ დაეყრდნობით.", "გარიგების შემდეგ გადაამოწმეთ აქტივები და ბალანსი.", "ჩატი განხილვისთვისაა; ის თავისთავად აქტივებს არ გადასცემს."] },
      ]},
      { label: "ბანკი და კრედიტი", eyebrow: "მართეთ ლიკვიდობა", title: "კრედიტი დროს გაძლევთ, არა გარანტიას", intro: "ბანკი ოთახის საკრედიტო ლიმიტის ფარგლებში სესხს იძლევა. პროცენტი ყოველ წრეზე გროვდება, ამიტომ სესხს მუდმივი ფასი აქვს.", sections: [
        { title: "სესხი და დაფარვა", body: "ბანკის ჩანართი აჩვენებს ხელმისაწვდომ კრედიტსა და ვალდებულებებს.", bullets: ["სესხის დაგეგმვამდე შეამოწმეთ მაგიდის საკრედიტო ლიმიტი.", "აირჩიეთ ხელმისაწვდომ ლიმიტში არსებული თანხა; ინტერფეისი ვალდებულებას აჩვენებს.", "შეძლებისდაგვარად დაფარეთ ვალი, რათა ბალანსი და მომავალი წნეხი შემცირდეს."] },
        { title: "იპოთეკა", body: "აქტივის იპოთეკა ფულადი ნაკადის მართვის ცალკე გზაა.", bullets: ["გამოიყენეთ იპოთეკის მოქმედება და შეამოწმეთ ნაჩვენები თანხა და პირობები.", "გამოსყიდვა შესაბამისი აქტივის კონტროლიდანაა შესაძლებელი, თუ დაშვებულია.", "იპოთეკით დატვირთული აქტივი შეზღუდვებისგან თავისუფალი არ არის — შეამოწმეთ სტატუსი."] },
      ]},
      { label: "უჯრები და მოვლენები", eyebrow: "წაიკითხეთ დაფა", title: "ყოველ გაჩერებას თავისი კონტექსტი აქვს", intro: "Lotbound-ის 42 უჯრა ერთნაირი არ არის. გაჩერების პანელი განმარტავს კონკრეტული სივრცისა და მოვლენის შედეგს.", sections: [
        { title: "გაჩერებისას", body: "შემდეგ მოქმედებამდე წაიკითხეთ შედეგი.", bullets: ["შეამოწმეთ უჯრის სახელი, თანხა და ინსტრუქცია.", "თუ არჩევანი გამოჩნდა, აირჩიეთ ეკრანზე ხელმისაწვდომი ვარიანტებიდან.", "მოვლენების შედეგები და დეტალები თამაშის ჟურნალშიც ჩანს."] },
        { title: "მოულოდნელი ცვლილებები", body: "მოვლენამ შეიძლება თამაშის ეკონომიკა სწრაფად შეცვალოს.", bullets: ["მოვლენის შემდეგ გადაამოწმეთ ფული, ვალი და აქტივების სტატუსი.", "თუ დაფის მდგომარეობა შეიცვალა, ძველ მნიშვნელობებს ნუ დაეყრდნობით.", "კონკრეტული ეფექტის წყარო მიმდინარე თამაშის ეკრანია."] },
      ]},
      { label: "რეიტინგი და ტიტულები", eyebrow: "ითამაშეთ სამართლიანად", title: "რეიტინგი მაგიდასთან მოიპოვება", intro: "რეიტინგული თამაში კონკურენტულ შედეგს ასახავს. ტიტულები თამაშით იხსნება და არ იყიდება.", sections: [
        { title: "კვირის რეიტინგი", body: "ლიდერბორდი შედეგებს ყოველკვირეულ ციკლში ითვლის.", bullets: ["კვირის რეიტინგი ყოველ ორშაბათს, კიევის დროით 00:00-ზე ნულდება.", "გამარჯვებები, თამაშები და რეიტინგი ლიდერბორდში ჩანს.", "ტიტულებს რეიტინგისა და გამარჯვებების მოთხოვნები აქვს; ზუსტი ზღვარი ტიტულის პანელში შეამოწმეთ."] },
        { title: "დაასრულეთ მატჩი", body: "სამართლიანი შედეგი ყველა მოთამაშის კეთილსინდისიერ მონაწილეობას მოითხოვს.", bullets: ["რეიტინგული ოთახები ნამდვილი შეჯიბრისთვის გამოიყენეთ.", "ნუ შეთანხმდებით შედეგზე და ნუ გამოიყენებთ გათიშვებს ბოროტად.", "კოსმეტიკა და მაღაზიის შენაძენი რეიტინგის მოთხოვნებს არ ცვლის."] },
      ]},
      { label: "სამართლიანი თამაში და მაღაზია", eyebrow: "ზღვარი ნათელია", title: "სტილის ყიდვა შეიძლება. რეიტინგული უპირატესობის — არა.", intro: "Lotbound სამართლიანი რეიტინგული თამაშისთვისაა შექმნილი. მაღაზია კოსმეტიკასა და კომფორტს გთავაზობთ და არა შეჯიბრის შედეგის ყიდვის გზას.", sections: [
        { title: "მაღაზიის დანიშნულება", body: "ფიშკის და კამათლის იერსახეები, დაფის თემები, ავატარის ჩარჩოები და ჩატის ნაკრებები გამოცდილებას პერსონალიზებს.", bullets: ["კოსმეტიკა იერსახეს ცვლის და არა თამაშის წესებს.", "ზოგი გაძლიერება მხოლოდ ჩვეულებრივი რეჟიმისთვისაა მონიშნული.", "ტიტულები მითითებული რეიტინგისა და გამარჯვებების მოთხოვნებით მოიპოვება."] },
        { title: "ითამაშეთ სამართლიანად", body: "პატივი ეცით მაგიდასთან მყოფებსა და შედეგის სანდოობას.", bullets: ["ნუ კოორდინირებთ გარე მოქმედებებს რეიტინგული შედეგის მანიპულირებისთვის.", "ნუ შეაწუხებთ სხვებს, ნუ გააგზავნით სპამს და ნუ აუვლით გვერდს მოდერაციას.", "თუ პრობლემა შენიშნეთ, შეინახეთ ჟურნალის დეტალები და მიმართეთ მხარდაჭერის ან მოდერაციის ხელმისაწვდომ არხს."] },
      ]},
    ],
  },
  "es-MX": {
    trigger: "Centro de ayuda", title: "Guía de la mesa", description: "Una referencia clara para cada decisión en Lotbound.", guide: "GUÍA DEL JUEGO", choose: "Elige un tema",
    articles: [
      { label: "Lo esencial", eyebrow: "EMPIEZA AQUÍ", title: "Un juego de propiedad y buen timing", intro: "Lotbound es un juego social y competitivo de propiedades en un tablero de 42 casillas. Construye tu cartera, administra efectivo y crédito, y lee la mesa con atención.", sections: [
        { title: "Qué define la partida", body: "Los jugadores recorren el tablero, adquieren activos y responden a costos y oportunidades.", bullets: ["La partida admite de 2 a 7 jugadores.", "Importan las propiedades, el efectivo, la deuda y el turno; la jugada más cara no siempre es la mejor.", "Consulta los paneles de jugadores, activos, banco, tratos, registro y chat."] },
        { title: "La partida actual manda", body: "El juego muestra las acciones disponibles y los valores exactos de la sala.", bullets: ["La configuración de la sala y las indicaciones en pantalla prevalecen sobre cualquier ejemplo general.", "El tablero tiene 42 casillas de distintos tipos; lee el resultado al caer antes de actuar.", "El registro sirve para revisar lo que pasó."] },
      ]},
      { label: "Salas y modos", eyebrow: "ANTES DEL PRIMER TIRO", title: "Configura la mesa para la partida", intro: "La sala define las condiciones del juego. Revísalas antes de entrar o comenzar, sobre todo en una sala clasificatoria.", sections: [
        { title: "Configuración de sala", body: "El anfitrión configura la mesa antes de comenzar.", bullets: ["Revisa el efectivo inicial, límite de crédito, temporizador y número de lugares.", "Las salas pueden ser públicas o privadas; una sala privada puede pedir contraseña.", "Juegan de 2 a 7 personas; también hay partida rápida con bots."] },
        { title: "Clasificatoria o casual", body: "Elige el modo según el tipo de competencia que buscas.", bullets: ["Las partidas clasificatorias afectan tu rating; juega con honestidad.", "Las mesas casuales son para una partida más relajada.", "La tienda no vende victorias clasificatorias. Los cosméticos no cambian las reglas del tablero."] },
      ]},
      { label: "Turnos y controles", eyebrow: "EN LA MESA", title: "Una decisión a la vez", intro: "La interfaz muestra la fase actual: espera, tirar, decisión, subasta, fin del turno o partida terminada.", sections: [
        { title: "Sigue la fase", body: "Cuando sea tu turno, usa la acción indicada y revisa el resultado.", bullets: ["Tira cuando el juego muestre la fase correspondiente.", "Al caer, elige entre las acciones disponibles, como comprar o mandar una propiedad a subasta.", "Termina el turno cuando completes las acciones disponibles. Si hay temporizador, vigílalo."] },
        { title: "Mantén el contexto", body: "La mesa muestra qué sucede mientras juegan los demás.", bullets: ["El indicador señala quién tiene el turno.", "Usa el registro para revisar eventos y el panel de jugadores para comparar posiciones.", "Se puede observar una mesa; unirse es una acción aparte cuando está disponible."] },
      ]},
      { label: "Propiedades y renta", eyebrow: "ARMA TU CARTERA", title: "Ten claro qué tienes y cuánto cuesta", intro: "Las propiedades generan ingresos y poder de negociación, pero también comprometen capital. Revisa el precio y la renta que muestra cada casilla.", sections: [
        { title: "Compra y propiedad", body: "Una oferta de compra es una oportunidad, no una obligación.", bullets: ["Compara el precio con tu efectivo, crédito y necesidades del siguiente turno.", "La pestaña de activos muestra la propiedad y su estado.", "Si rechazas la compra, el juego puede ofrecer una subasta de esa casilla."] },
        { title: "Renta y construcción", body: "La renta depende de las reglas mostradas y el estado actual de la propiedad.", bullets: ["Revisa la renta indicada; puede cambiar cuando cambia el estado del activo.", "Construye solo cuando la acción esté disponible y confirma el costo.", "Una hipoteca puede afectar las acciones disponibles; sigue el estado y los avisos del juego."] },
      ]},
      { label: "Subastas", eyebrow: "OFERTA CON INTENCIÓN", title: "Una competencia por la casilla libre", intro: "Las subastas permiten competir por propiedades que nadie compró directamente. La disciplina importa tanto como la confianza.", sections: [
        { title: "Durante la subasta", body: "Mira la oferta actual, quién va ganando y cuánto tiempo queda.", bullets: ["Ofrece solo si el monto mostrado vale la propiedad para ti.", "Una oferta más alta mejora tu posición, pero reduce tu efectivo disponible.", "La subasta termina con el temporizador o la acción de cierre del juego."] },
        { title: "Pon un límite", body: "Decide de antemano cuánto puedes gastar.", bullets: ["Considera la renta próxima, la deuda y el crédito de la sala.", "Si no vas ganando, la interfaz muestra al líder y la oferta actual.", "El resultado queda anotado en el registro."] },
      ]},
      { label: "Tratos", eyebrow: "NEGOCIA", title: "Aclara los términos antes de aceptar", intro: "Los tratos cambian la propiedad entre jugadores. Una propuesta no se completa hasta que la otra persona la acepta.", sections: [
        { title: "Propón un trato", body: "Elige a la persona e indica qué entrega y recibe cada lado.", bullets: ["Revisa ambas partes antes de enviar.", "Incluye solo activos y montos disponibles en el formulario.", "La persona receptora puede aceptar o rechazar una propuesta pendiente."] },
        { title: "Deja claros los términos", body: "Negociar es parte del juego, pero cuentan los términos enviados.", bullets: ["Lee la propuesta; no dependas solo de promesas en el chat.", "Después de completarse, revisa tus activos y efectivo.", "El chat sirve para conversar; por sí solo no transfiere nada."] },
      ]},
      { label: "Banco y crédito", eyebrow: "ADMINISTRA LIQUIDEZ", title: "El crédito da tiempo, no certeza", intro: "El banco permite pedir prestado dentro del límite de la sala. Se acumulan intereses cada vuelta, así que el préstamo tiene un costo continuo.", sections: [
        { title: "Préstamos y pagos", body: "La pestaña del banco muestra el crédito disponible y tus obligaciones.", bullets: ["Revisa el límite de crédito antes de planear un préstamo.", "Elige un monto dentro del límite disponible; la interfaz muestra lo que debes.", "Paga cuando puedas para reducir el saldo y la presión futura."] },
        { title: "Hipotecas", body: "Hipotecar un activo es otra forma de manejar el flujo de efectivo.", bullets: ["Usa la acción de hipoteca y revisa el monto y las condiciones mostradas.", "Puedes liberar la hipoteca con el control correspondiente cuando esté permitido.", "Un activo hipotecado conserva su estado y posibles restricciones; revisa los avisos."] },
      ]},
      { label: "Casillas y eventos", eyebrow: "LEE EL TABLERO", title: "Cada llegada tiene su propio contexto", intro: "Las 42 casillas de Lotbound son distintas. El panel de llegada explica el resultado de la casilla o evento actual.", sections: [
        { title: "Al llegar", body: "Haz una pausa y lee el resultado antes de seguir.", bullets: ["Revisa el nombre de la casilla, el monto y la instrucción.", "Si aparece una opción, elige entre las alternativas disponibles en pantalla.", "Los resultados y detalles de eventos también aparecen en el registro."] },
        { title: "Cambios inesperados", body: "Un evento puede cambiar rápido la economía de la partida.", bullets: ["Después de un evento, revisa efectivo, deuda y estado de activos.", "No des por válidos valores anteriores si cambió el tablero.", "La pantalla actual del juego es la referencia para el efecto específico."] },
      ]},
      { label: "Rating y títulos", eyebrow: "COMPITE CON HONESTIDAD", title: "El rating se gana en la mesa", intro: "El modo clasificatorio refleja resultados competitivos. Los títulos se desbloquean jugando; no se compran como atajo.", sections: [
        { title: "Rating semanal", body: "La tabla de posiciones registra el desempeño durante su ciclo semanal.", bullets: ["El rating semanal se reinicia cada lunes a las 00:00, hora de Kyiv.", "La tabla muestra victorias, partidas y rating.", "Los títulos piden cierto rating y victorias; consulta el requisito exacto en su ficha."] },
        { title: "Juega la partida completa", body: "Un resultado justo requiere que todos participen de buena fe.", bullets: ["Usa salas clasificatorias para competir de verdad.", "No acuerdes resultados ni abuses de las desconexiones.", "Las compras y los cosméticos no sustituyen los requisitos de rating."] },
      ]},
      { label: "Juego limpio y tienda", eyebrow: "EL LÍMITE ES CLARO", title: "El estilo se compra. La ventaja clasificatoria, no.", intro: "Lotbound está hecho para un juego clasificatorio justo. La tienda ofrece cosméticos y comodidad, no una forma de comprar un resultado competitivo.", sections: [
        { title: "Para qué sirve la tienda", body: "Las fichas, dados, temas del tablero, marcos y paquetes de chat personalizan la experiencia.", bullets: ["Los cosméticos cambian la apariencia, no las reglas.", "Algunos potenciadores están marcados solo para el modo casual.", "Los títulos se ganan al cumplir los requisitos de rating y victorias indicados."] },
        { title: "Juega limpio", body: "Respeta a las personas de la mesa y la integridad del resultado.", bullets: ["No coordines acciones externas para manipular resultados clasificatorios.", "No acoses, envíes spam ni evadas la moderación.", "Si algo parece incorrecto, conserva los detalles del registro y usa el canal de soporte o moderación disponible."] },
      ]},
    ],
  },
};

export function HelpCenter() {
  const { lang } = useI18n();
  const copy = help[lang] ?? help.en;
  const [active, setActive] = useState(0);
  const article = copy.articles[active];
  const rtl = lang === "he";

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" data-testid="button-help-center" aria-label={copy.trigger}
          className="h-9 px-2.5 rounded-md border border-border bg-card/70 flex items-center gap-1.5 text-xs font-bold text-muted-foreground transition-colors hover:text-primary hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <BookOpen className="h-4 w-4 text-primary" /><span className="hidden 2xl:inline">{copy.trigger}</span>
        </button>
      </DialogTrigger>
      <DialogContent dir={rtl ? "rtl" : "ltr"} className="flex h-[min(88dvh,820px)] max-h-[88dvh] w-[calc(100%-1rem)] max-w-6xl flex-col gap-0 overflow-hidden rounded-xl border-border bg-[#0b1321] p-0 shadow-2xl sm:w-[calc(100%-2rem)]">
        <DialogHeader className="relative shrink-0 border-b border-border/80 bg-[#101b2c] px-5 py-4 text-start sm:px-7">
          <div className="mb-1 flex items-center gap-2 text-[10px] font-bold tracking-[0.24em] text-primary">
            <BookOpen className="h-3.5 w-3.5" />{copy.guide}
          </div>
          <DialogTitle className="font-display text-xl leading-tight text-foreground sm:text-2xl">{copy.title}</DialogTitle>
          <DialogDescription className="mt-1 max-w-xl text-xs text-muted-foreground sm:text-sm">{copy.description}</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[205px_minmax(0,1fr)] md:grid-rows-1">
          <nav aria-label={copy.choose} className="min-w-0 border-b border-border/80 bg-[#0e1929] px-3 py-2.5 md:overflow-y-auto md:border-b-0 md:border-e md:px-3 md:py-4">
            <div className="mb-2 hidden px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground md:block">{copy.choose}</div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0">
              {copy.articles.map((item, index) => {
                const Icon = icons[index] ?? BookOpen;
                return <button key={item.label} type="button" onClick={() => setActive(index)}
                  aria-current={index === active ? "page" : undefined}
                  data-testid={`button-help-category-${index}`}
                  className={cn("flex min-h-10 shrink-0 items-center gap-2.5 rounded-md border px-3 py-2 text-start text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:w-full md:border-transparent md:px-2.5",
                    index === active ? "border-primary/35 bg-primary/10 text-primary md:border-primary/20" : "border-border/70 bg-card/30 text-muted-foreground hover:border-border hover:bg-muted/70 hover:text-foreground md:bg-transparent")}>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap md:whitespace-normal">{item.label}</span>
                </button>;
              })}
            </div>
          </nav>
          <article key={`${lang}-${active}`} className="min-h-0 min-w-0 overflow-y-auto px-5 py-6 md:px-9 md:py-8" data-testid="article-help-content">
            <div className="mx-auto max-w-3xl">
              <div className="mb-3 flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] text-primary">
                <span className="h-px w-6 bg-primary/70" />{article.eyebrow}
              </div>
              <h2 className="font-display text-2xl leading-tight text-foreground sm:text-3xl">{article.title}</h2>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-[15px]">{article.intro}</p>
              <div className="my-6 h-px bg-gradient-to-r from-primary/45 via-border to-transparent" />
              <div className="space-y-7">
                {article.sections.map((section, index) => (
                  <section key={section.title} className="grid gap-3 sm:grid-cols-[minmax(130px,0.7fr)_minmax(0,1.5fr)] sm:gap-7">
                    <div>
                      <div className="mb-2 text-[10px] font-bold tracking-[0.16em] text-primary/75">{String(index + 1).padStart(2, "0")}</div>
                      <h3 className="font-display text-base leading-snug text-primary sm:text-lg">{section.title}</h3>
                    </div>
                    <div>
                      <p className="text-sm leading-6 text-foreground/80">{section.body}</p>
                      <ul className="mt-3 space-y-2.5">
                        {section.bullets.map((bullet) => (
                          <li key={bullet} className="flex gap-2.5 text-[13px] leading-6 text-muted-foreground">
                            <span className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary/80" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </section>
                ))}
              </div>
              <div className="mt-8 flex items-center gap-2 border-t border-border/70 pt-4 text-[11px] text-muted-foreground">
                <CircleDollarSign className="h-4 w-4 text-primary/80" />
                <span>{copy.guide}</span>
              </div>
            </div>
          </article>
        </div>
      </DialogContent>
    </Dialog>
  );
}
