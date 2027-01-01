import { useTranslation } from "react-i18next";
import { useGameStore } from "../state/game-store";

export function ActionFeedback() {
  const { t } = useTranslation();
  const { status, actionError, lastAction, names, snapshot } = useGameStore();
  if (actionError)
    return (
      <p className="action-feedback error" role="alert">
        {t(`actions.${actionError}`)}
      </p>
    );
  if (status === "acting")
    return (
      <p className="action-feedback" role="status">
        {t("actions.working")}
      </p>
    );
  // The news page has just said what it paid (GDD v1.51), and a championship is its own screen (v1.58).
  if (
    !lastAction ||
    lastAction.type === "collectMoments" ||
    lastAction.type === "playChampionship" ||
    // The offer itself says what they answered.
    lastAction.type === "askChampionshipDeal"
  )
    return null;
  return (
    <p className="action-feedback" role="status">
      {t(`actions.success.${lastAction.type}`, {
        country:
          "countryId" in lastAction
            ? (names?.countries[lastAction.countryId] ?? lastAction.countryId)
            : "",
        slot: "slot" in lastAction ? lastAction.slot + 1 : 0,
        trait: "axis" in lastAction ? t(`genome.axes.${lastAction.axis}`) : "",
        option:
          "axis" in lastAction ? t(`genome.options.${lastAction.axis}.${lastAction.option}`) : "",
        player:
          "playerId" in lastAction
            ? (snapshot?.flagship.players.find((p) => p.id === lastAction.playerId)?.name ?? "")
            : "",
        name: "name" in lastAction ? lastAction.name.trim().replace(/\s+/g, " ") : "",
        tier: "to" in lastAction ? t(`league.tiers.${lastAction.to}`) : "",
      })}
    </p>
  );
}
