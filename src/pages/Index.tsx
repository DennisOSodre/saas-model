import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

export default function Index() {
  const { user } = useAuth();
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="container flex h-16 items-center justify-between">
        <span className="text-lg font-bold">{t("common.appName")}</span>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          {user ? (
            <Button asChild>
              <Link to="/dashboard">{t("nav.dashboard")}</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link to="/login">{t("home.login")}</Link>
              </Button>
              <Button asChild>
                <Link to="/signup">{t("home.signup")}</Link>
              </Button>
            </>
          )}
        </div>
      </header>
      <main className="container flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">{t("home.headline")}</h1>
        <p className="max-w-xl text-muted-foreground">{t("home.subtitle")}</p>
        <Button size="lg" asChild>
          <Link to={user ? "/dashboard" : "/signup"}>{t("home.cta")}</Link>
        </Button>
      </main>
    </div>
  );
}
