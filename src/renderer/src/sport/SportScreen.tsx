import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { TurnSnapshot } from "../../../sim";
import { TraditionsSection } from "../culture/traditions";
import { Emblem } from "../identity/Emblem";
import { Rulebook } from "../identity/Rulebook";
import type { BookLink } from "./drawings";
import { StoryBook } from "./StoryBook";
import "../almanac/almanac.css";
import "./sport.css";

const TABS = ["story", "rules", "traditions"] as const;
type Tab = (typeof TABS)[number];

/**
 * Your Sport (GDD v1.63, build plan 2.55): the story of the sport as a scrapbook, its rules, and its
 * living traditions. Mounted only while it is open, so it opens on the newest chapter each time.
 */
export function SportScreen({
  snapshot,
  names,
  onPage,
}: {
  snapshot: TurnSnapshot;
  names: Names;
  /** Another page, and the heading there to show. */
  onPage: (page: "almanac" | "championship", headingId?: string) => void;
}) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("story");
  const { identity } = snapshot;
  const sport = identity.sportName;
  const own = snapshot.standings.sports.find((entry) => entry.sportId === "player");
  const follow = (link: BookLink) => {
    if ("tab" in link) setTab(link.tab);
    else if ("page" in link) onPage(link.page);
    else onPage("almanac", link.almanac);
  };
  return (
    <section
      className="almanac-screen sport-screen"
      aria-labelledby="sport-title"
      data-testid="sport-screen"
      data-tab={tab}
    >
      <div className="almanac-heading">
        <Emblem
          {...identity.emblem}
          primary={identity.colors.primary}
          secondary={identity.colors.secondary}
          size={60}
          label={t("identity.emblemLabel", {
            sport,
            color: t(`identity.colors.${identity.emblem.primary}`).toLowerCase(),
            shape: t(`identity.shapes.${identity.emblem.shape}`).toLowerCase(),
            icon: t(`identity.icons.${identity.emblem.icon}`).toLowerCase(),
          })}
        />
        <div className="almanac-title">
          <span className="eyebrow">{t(`identity.ethos.${identity.ethos}`)}</span>
          <h1 id="sport-title">{sport}</h1>
          <p>
            {t("sport.since", {
              country: names.countries[snapshot.anchorCountryId] ?? snapshot.anchorCountryId,
              year: identity.foundedYear,
              fans: (own?.casual ?? 0) + (own?.hardcore ?? 0),
            })}
          </p>
        </div>
        <fieldset className="sport-tabs" aria-label={t("sport.tabsLabel")}>
          {TABS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              data-testid={`sport-tab-${id}`}
              onClick={() => setTab(id)}
            >
              {t(`sport.tabs.${id}`)}
            </button>
          ))}
        </fieldset>
      </div>
      {tab === "story" && <StoryBook snapshot={snapshot} names={names} onLink={follow} />}
      {tab === "rules" && <Rulebook snapshot={snapshot} names={names} />}
      {tab === "traditions" && <TraditionsSection snapshot={snapshot} />}
    </section>
  );
}
