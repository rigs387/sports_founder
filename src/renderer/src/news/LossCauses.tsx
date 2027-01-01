import { useTranslation } from "react-i18next";
import type { EventRecord } from "../../../sim";
import { useEventText } from "../components/event-text";
import "./news.css";

/** Why #1 was lost (build plan 2.54): how far ahead the rival is, and what moved it over the past year. */
export function LossCauses({ event }: { event: Pick<EventRecord, "facts"> }) {
  const { t } = useTranslation();
  const text = useEventText();
  const { topLoss, rivalId } = event.facts;
  if (!text || !topLoss || !rivalId) return null;
  const vars = {
    rival: text.sport(rivalId),
    rivalIn: t(`stories.sports.${rivalId}`),
    tournament: text.tournament(rivalId),
    ahead: topLoss.ahead,
  };
  return (
    <div className="loss-causes" data-testid="loss-causes" data-causes={topLoss.causes.length}>
      <p>{t(topLoss.ahead < 0.001 ? "topLoss.aheadThin" : "topLoss.ahead", vars)}</p>
      {topLoss.causes.length === 0 ? (
        <p>{t("topLoss.thin")}</p>
      ) : (
        <>
          <h4>{t("topLoss.heading")}</h4>
          <dl>
            {topLoss.causes.map(({ id, fans, countries }) => (
              <div key={id} data-cause={id}>
                <dt>{t(`topLoss.causes.${id}.title`, vars)}</dt>
                <dd>
                  {t(`topLoss.causes.${id}.text`, {
                    ...vars,
                    fans,
                    countries: t("topLoss.countries", { count: countries }),
                  })}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </div>
  );
}
