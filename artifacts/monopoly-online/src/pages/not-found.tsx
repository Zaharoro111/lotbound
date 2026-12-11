import { Link } from "wouter";
import { Compass } from "lucide-react";
import { useI18n } from "@/lib/i18n-context";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="min-h-[70dvh] grid place-items-center px-4">
      <div className="text-center">
        <Compass className="h-12 w-12 mx-auto text-primary" />
        <div className="font-display text-7xl mt-4 gold-text">404</div>
        <h1 className="text-2xl mt-2">{t("not_found")}</h1>
        <p className="text-muted-foreground mt-2">{t("not_found_sub")}</p>
        <Link href="/" className="gold-btn inline-flex h-11 px-6 rounded-lg font-bold items-center mt-6" data-testid="link-go-home">{t("go_home")}</Link>
      </div>
    </div>
  );
}
