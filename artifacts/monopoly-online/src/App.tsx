import { Suspense, lazy, useEffect, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import Lobby from '@/pages/lobby';
import { Shell } from '@/components/shell';
import { GuestEntry } from '@/components/guest-entry';
import { I18nProvider, useI18n } from '@/lib/i18n-context';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { useGetCurrentPlayer } from '@workspace/api-client-react';
import { reportVisit } from '@/lib/visit';

// Pages other than the lobby load on first visit, so the first screen downloads
// only what it shows. The game page is fetched in the background right after.
const loadGame = () => import('@/pages/game');
const Game = lazy(loadGame);
const Leaderboard = lazy(() => import('@/pages/leaderboard'));
const Store = lazy(() => import('@/pages/store'));
const Inventory = lazy(() => import('@/pages/inventory'));
const Settings = lazy(() => import('@/pages/settings'));
const Admin = lazy(() => import('@/pages/admin'));
const Clans = lazy(() => import('@/pages/clans'));
const BattlePass = lazy(() => import('@/pages/battle-pass'));
const Temple = lazy(() => import('@/pages/temple'));
const TicTacToe = lazy(() => import('@/pages/tictactoe'));

function PageLoading() {
  return (
    <div className="grid min-h-[40vh] place-items-center" aria-busy="true">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
    </div>
  );
}

/** Downloads the game page once the browser is idle, so opening a table feels instant. */
function usePrefetchGame() {
  useEffect(() => {
    const run = () => void loadGame().catch(() => undefined);
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (idle) idle(run);
    else window.setTimeout(run, 1500);
  }, []);
}

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });

function Router() {
  usePrefetchGame();
  return (
    <Shell>
      <RoutedErrorBoundary>
        <Suspense fallback={<PageLoading />}>
        <Switch>
          <Route path="/" component={Lobby} />
          <Route path="/game/:roomId" component={Game} />
          <Route path="/leaderboard" component={Leaderboard} />
          <Route path="/store" component={Store} />
          <Route path="/inventory" component={Inventory} />
          <Route path="/battle-pass" component={BattlePass} />
          <Route path="/clans" component={Clans} />
          <Route path="/temple" component={Temple} />
          <Route path="/tictactoe" component={TicTacToe} />
          <Route path="/settings" component={Settings} />
          <Route path="/admin" component={Admin} />
          <Route component={NotFound} />
        </Switch>
        </Suspense>
      </RoutedErrorBoundary>
    </Shell>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function SessionGate() {
  const session = useGetCurrentPlayer({ query: { retry: false } });
  const { t } = useI18n();
  const playerId = session.data?.id ?? null;
  const unknownVisitor = (session.error as { status?: number } | null)?.status === 401;
  useEffect(() => {
    if (playerId !== null || unknownVisitor) reportVisit(playerId);
  }, [playerId, unknownVisitor]);

  if (session.data) {
    return (
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <Router />
      </WouterRouter>
    );
  }

  if (session.isPending) {
    return <main className="min-h-[100dvh] grid place-items-center text-sm text-muted-foreground">{t("guest_loading")}</main>;
  }

  const status = (session.error as { status?: number } | null)?.status;
  if (status === 401) return <GuestEntry />;

  return (
    <main className="min-h-[100dvh] grid place-items-center px-4">
      <div className="panel max-w-md p-6 text-center">
        <p className="text-sm text-muted-foreground">{t("error_title")}</p>
        <button onClick={() => session.refetch()} className="gold-btn mt-4 rounded-md px-4 py-2 text-sm font-bold">
          {t("retry")}
        </button>
      </div>
    </main>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <TooltipProvider>
          <SessionGate />
          <Toaster />
        </TooltipProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}

export default App;
