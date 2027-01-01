import { useTranslation } from "react-i18next";
import type { TurnSnapshot } from "../../../sim";
import { Emblem } from "../identity/Emblem";

/** The sport's own news site (GDD v1.55): one name everywhere, after the sport. */
export function Masthead({ snapshot, date }: { snapshot: TurnSnapshot; date: string }) {
  const { t } = useTranslation();
  const { sportName, emblem, colors } = snapshot.identity;
  return (
    <header className="news-masthead">
      <Emblem {...emblem} primary={colors.primary} secondary={colors.secondary} size={26} />
      <strong data-testid="news-site">{t("press.name", { sport: sportName })}</strong>
      <span>{date}</span>
    </header>
  );
}
