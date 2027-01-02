import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { fandomLevel } from "../../content/fandom-levels";
import type { TurnSnapshot } from "../../sim";
import { AlmanacScreen } from "./almanac/AlmanacScreen";
import { ChampionshipScreen } from "./championship/ChampionshipScreen";
import { TournamentScreen } from "./championship/TournamentScreen";
import { ActionFeedback } from "./components/ActionFeedback";
import { CampaignOverview, type Overview } from "./components/CampaignOverview";
import { CampaignSetupScreen } from "./components/CampaignSetupScreen";
import { CountryCard } from "./components/CountryCard";
import { EventBoard } from "./components/EventBoard";
import { EventLayer, useLeftDecisions } from "./components/EventPopup";
import { FocusControls } from "./components/FocusControls";
import { LeagueControls } from "./components/LeagueControls";
import { SaveLoadControls } from "./components/SaveLoadControls";
import { toAnswer } from "./decisions/decisions";
import { EliteStatus } from "./elite/EliteStatus";
import { FanBubble, FanOnCard, useFanBubble } from "./fans/FanVoice";
import { FlagshipScreen } from "./flagship/FlagshipScreen";
import { BackedStars } from "./flagship/StarsPanel";
import { GrowthScreen } from "./growth/GrowthScreen";
import { Emblem } from "./identity/Emblem";
import { LensFacts } from "./lens/LensFacts";
import { LensKey } from "./lens/LensKey";
import { isKeyLens, LENS_IDS, type LensId, lensView } from "./lens/lens";
import { heatBands, mapSettings } from "./map/model";
import { type MapCommand, type MapHover, type MarkHover, WorldMap } from "./map/WorldMap";
import { MarkStory } from "./news/MarkStory";
import { storyOf, unread } from "./news/news";
import { NewTag, useIsNew } from "./notes/Note";
import { isNote, type NoteId } from "./notes/notes";
import { needAnswer, PAGES } from "./offseason/matters";
import { OffseasonScreen } from "./offseason/OffseasonScreen";
import { RecapLine, RecapTip } from "./recap/RecapLine";
import { useRecap } from "./recap/useRecap";
import { RetireControl } from "./retrospective/RetireControl";
import { RetrospectiveScreen } from "./retrospective/RetrospectiveScreen";
import { ReversalLines, ReversalStrip } from "./reversals/ReversalStrip";
import { SportScreen } from "./sport/SportScreen";
import { SPORT_ORDER } from "./sports/palette";
import { SportChip } from "./sports/SportChip";
import { TopSportLegend } from "./sports/TopSportLegend";
import { StandingsPanel, sportName } from "./standings/StandingsPanel";
import { useGameStore } from "./state/game-store";

/** The notes that wait on the offseason page. */
const OFFSEASON_NOTES: readonly NoteId[] = [
  "offseason",
  ...PAGES.flatMap((page) => page.matters.flatMap((id) => (isNote(id) ? [id] : []))),
];

export function App() {
  const { t } = useTranslation();
  const {
    status,
    snapshot,
    names,
    history,
    selectedCountryId,
    error,
    loadSetup,
    endTurn,
    selectCountry,
    dispatchAction,
    campaignRevision,
  } = useGameStore();
  const fan = useFanBubble(snapshot, selectedCountryId);
  const [command, setCommand] = useState<MapCommand>({ kind: "home", serial: 0 });
  const [hover, setHover] = useState<MapHover | null>(null);
  const [patterns, setPatterns] = useState(false);
  const [lens, setLens] = useState<LensId>("fandom");
  const topSport = lens === "topSport";
  // The country pointed at in the key's list, as if on the map (GDD v1.48).
  // Whose leagues the League health lens shows (GDD v1.50).
  const [leaguesOf, setLeaguesOf] = useState("player");
  const [listed, setListed] = useState<string | null>(null);
  const [standings, setStandings] = useState(false);
  const [rivals, setRivals] = useState(true);
  const [overview, setOverview] = useState<Overview | null>(null);
  // The turn recap (GDD v1.51): while it plays, windows, toasts and pages that open themselves wait.
  const recap = useRecap(snapshot, campaignRevision, overview === null);
  const [mark, setMark] = useState<MarkHover | null>(null);
  // The story opened from a gold mark; it closes with its turn.
  const [opened, setOpened] = useState<{ id: number; revision: number; turn: number } | null>(null);
  const story =
    snapshot && opened?.revision === campaignRevision && opened.turn === snapshot.turn
      ? storyOf(snapshot, opened.id)
      : null;
  const closeStory = useCallback(() => setOpened(null), []);
  useEffect(() => {
    if (campaignRevision === 0) return;
    setOverview(null);
    setHover(null);
    setLeaguesOf("player");
    setCommand((previous) => ({ kind: "home", serial: previous.serial + 1 }));
  }, [campaignRevision]);
  useEffect(() => {
    void loadSetup();
  }, [loadSetup]);
  // A lens's colors, marks and list (GDD v1.48), worked out once a snapshot.
  const view = useMemo(
    () => (snapshot && isKeyLens(lens) ? lensView(lens, snapshot, leaguesOf) : null),
    [snapshot, lens, leaguesOf],
  );
  const news = snapshot ? unread(snapshot.events) : 0;
  const decisions = snapshot && !snapshot.outcome ? toAnswer(snapshot.events).length : 0;
  // League business that would otherwise be settled without the player (GDD v1.64).
  const matters = snapshot ? needAnswer(snapshot).length : 0;
  const [asked, setAsked] = useState(0);
  const fullPage =
    overview === "sport" ||
    overview === "growth" ||
    overview === "flagship" ||
    overview === "almanac" ||
    overview === "offseason" ||
    overview === "championship" ||
    overview === "tournament" ||
    overview === "retrospective";
  // On narrow screens the nav scrolls; keep the current view's tab in sight.
  useEffect(() => {
    document
      .querySelector(`.game-nav [data-view="${overview ?? "world"}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [overview]);
  // The offseason opens on its own screen (GDD v1.24), once each time it opens, if the player is
  // on the world map; elsewhere its tab appears and waits. The season's big news comes first
  // (GDD v1.26): the screen opens once it has been read.
  // A World Championship under way comes before it (GDD v1.58): its screen opens whenever the player
  // is on the map, until the final has been played; then its news, then the offseason screen.
  // Both wait for the turn recap too (GDD v1.51), so the order is the map, the news, the page.
  const offseasonOpen = snapshot?.offseasonOpen ?? false;
  const ended = !!snapshot?.outcome;
  const wasOpen = useRef(offseasonOpen);
  const owed = useRef(false);
  const cup = !ended && !!snapshot?.worldChampionship.live;
  useEffect(() => {
    if (offseasonOpen && !wasOpen.current) owed.current = overview === null;
    if (!offseasonOpen) owed.current = false;
    // A finished campaign has no league business left: the page does not open itself.
    if (ended) owed.current = false;
    const free = news === 0 && overview === null && !recap.playing;
    if (cup && free) setOverview("tournament");
    else if (owed.current && free) {
      owed.current = false;
      setOverview("offseason");
    }
    if (!offseasonOpen && overview === "offseason") setOverview(null);
    wasOpen.current = offseasonOpen;
  }, [offseasonOpen, overview, news, cup, ended, recap.playing]);
  // A retired campaign opens on its retrospective (GDD v1.38): when the player retires, and when
  // a retired save is loaded.
  const retired = !!snapshot?.retrospective;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a loaded campaign opens it again
  useEffect(() => {
    if (retired) setOverview("retrospective");
  }, [retired, campaignRevision]);
  const left = useLeftDecisions(snapshot, campaignRevision);
  // A pop-up card outlines its country on the map (GDD v1.25), leaving the selection alone.
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const navigate = (kind: MapCommand["kind"], market?: string) =>
    setCommand((previous) => ({ kind, market, serial: previous.serial + 1 }));
  const countryName = (id: string) => names?.countries[id] ?? id;
  const player = snapshot?.sports.find((sport) => sport.kind === "player");
  const selected = snapshot?.countries.find((country) => country.countryId === selectedCountryId);
  const hovered = hover
    ? snapshot?.countries.find((country) => country.countryId === hover.id)
    : null;
  const established =
    snapshot?.countries.filter((country) => country.share >= mapSettings.establishedThreshold)
      .length ?? 0;
  const compact = (value: number) => t("format.compact", { value });
  const stateMessage = snapshot
    ? t(
        snapshot.win.rank === 1
          ? snapshot.win.won
            ? "win.top"
            : snapshot.win.holding
              ? "win.holding"
              : "win.topTooEarly"
          : snapshot.win.won
            ? "win.retake"
            : "win.chasing",
        {
          count: snapshot.win.turnsHeld,
          hold: snapshot.win.holdTurns,
          rank: snapshot.win.rank,
          leader: names?.sports[snapshot.win.leadingRivalId ?? ""] ?? "",
          tier: snapshot.win.requiredTier,
          name: t(`tiers.${snapshot.win.requiredTier}`),
        },
      )
    : "";
  // The objective card shows only when it carries something to act on or watch: a tier at risk,
  // focus slots to drop, a tier-up coming, the hold under way, or the win and Retire. The win
  // rule itself lives in the Standings panel.
  const needsAttention = !!snapshot?.tierTrack.atRisk || (snapshot?.tierTrack.slotsToDrop ?? 0) > 0;
  const objectiveDue =
    needsAttention ||
    !!snapshot?.tierTrack.pendingTierUp ||
    !!snapshot?.win.holding ||
    (!!snapshot?.win.won && !retired);

  if (!snapshot) return <CampaignSetupScreen />;

  return (
    <main
      className="game-screen"
      data-testid="game"
      data-status={status}
      data-turn={snapshot?.turn}
      data-quarter={snapshot?.quarter}
      data-recap={recap.playing ? "playing" : "done"}
      data-player-fandom-score={player?.fandomScore}
      data-pp-income={snapshot?.ppIncomePerTurn}
      data-invested={snapshot?.growth.reduce((sum, track) => sum + track.units, 0)}
      data-fund={snapshot?.federation.cash}
      data-anchor={snapshot.anchorCountryId}
      data-seed={snapshot.seed}
      data-genome={JSON.stringify(snapshot.genome)}
    >
      <header className="game-topbar">
        <div className="game-brand">
          <span className="brand-emblem" aria-hidden="true">
            {t("map.monogram")}
            <small>&#9733;</small>
          </span>
          <span>
            {t("map.brandFirst")}
            <strong>{t("map.brandSecond")}</strong>
          </span>
        </div>
        <nav className="game-nav" aria-label={t("map.navigation")}>
          <button
            type="button"
            className={overview ? undefined : "active"}
            data-view="world"
            onClick={() => setOverview(null)}
            aria-current={overview ? undefined : "page"}
          >
            {t("map.nav.world")}
          </button>
          {(["sport", "leagues", "flagship", "growth", "almanac"] as const).map((view) => (
            <button
              type="button"
              key={view}
              data-view={view}
              className={overview === view ? "active" : undefined}
              aria-current={overview === view ? "page" : undefined}
              disabled={!snapshot}
              onClick={() => setOverview(view)}
            >
              {t(`map.nav.${view}`)}
              {view === "growth" && <NewOn show={["growth"]} snapshot={snapshot} />}
            </button>
          ))}
          {snapshot.worldChampionship.founded !== null && (
            <button
              type="button"
              data-view="championship"
              className={overview === "championship" ? "active" : undefined}
              aria-current={overview === "championship" ? "page" : undefined}
              onClick={() => setOverview("championship")}
            >
              {t("map.nav.championship")}
            </button>
          )}
          {retired && (
            <button
              type="button"
              data-view="retrospective"
              className={overview === "retrospective" ? "active" : undefined}
              aria-current={overview === "retrospective" ? "page" : undefined}
              onClick={() => setOverview("retrospective")}
            >
              {t("map.nav.retrospective")}
            </button>
          )}
          {offseasonOpen && !ended && (
            <button
              type="button"
              data-view="offseason"
              className={`nav-offseason${overview === "offseason" ? " active" : ""}`}
              aria-current={overview === "offseason" ? "page" : undefined}
              onClick={() => setOverview("offseason")}
            >
              {t("map.nav.offseason")}
              <NewOn show={OFFSEASON_NOTES} snapshot={snapshot} />
            </button>
          )}
        </nav>
        <div className="resources">
          <div>
            <span aria-hidden="true">&#10022;</span>
            <div>
              <small>{t("map.prestige")}</small>
              <b title={t("map.prestigeNote")}>
                {t("map.prestigeIncome", { value: compact(snapshot?.ppIncomePerTurn ?? 0) })}
              </b>
            </div>
          </div>
          <div
            data-testid="federation-fund"
            title={t("map.fundNote", { ...snapshot.federation.last })}
          >
            <span aria-hidden="true">&#9878;</span>
            <div>
              <small>{t("map.fund")}</small>
              <b>{t("map.fundValue", { value: snapshot.federation.cash })}</b>
            </div>
          </div>
          <button
            type="button"
            className="stat-button"
            data-testid="open-standings"
            disabled={!snapshot}
            aria-label={t("standings.open", { rank: snapshot?.win.rank ?? 1 })}
            onClick={() => setStandings(true)}
          >
            <span aria-hidden="true">&#9672;</span>
            <div>
              <small>{t("fans.score")}</small>
              <b>
                {t("fans.scoreRank", {
                  score: compact(player?.fandomScore ?? 0),
                  rank: snapshot?.win.rank ?? 1,
                })}
              </b>
            </div>
          </button>
        </div>
        <SaveLoadControls />
        {snapshot && (
          <StandingsPanel
            snapshot={snapshot}
            names={names}
            open={standings}
            onClose={() => setStandings(false)}
          />
        )}
        <button
          type="button"
          className="icon-button"
          title={t("map.home")}
          data-testid="map-home"
          aria-label={t("map.home")}
          onClick={() => {
            setOverview(null);
            navigate("home");
          }}
        >
          &#8982;
        </button>
      </header>
      <GrowthScreen
        snapshot={snapshot}
        error={error}
        active={overview === "growth"}
        busy={status !== "ready"}
        onAction={(action) => void dispatchAction(action)}
      />
      {names && (
        <FlagshipScreen
          snapshot={snapshot}
          names={names}
          active={overview === "flagship"}
          busy={status !== "ready"}
          onAction={(action) => void dispatchAction(action)}
        />
      )}
      {names && snapshot && overview === "sport" && (
        <SportScreen
          key={campaignRevision}
          snapshot={snapshot}
          names={names}
          onPage={(page, headingId) => {
            setOverview(page);
            // The page is shown first; only then can it be scrolled.
            if (headingId)
              requestAnimationFrame(() => document.getElementById(headingId)?.scrollIntoView());
          }}
        />
      )}
      {names && snapshot && (
        <AlmanacScreen
          snapshot={snapshot}
          names={names}
          active={overview === "almanac"}
          onCountry={(id) => {
            setOverview(null);
            selectCountry(id);
            navigate("locate", id);
          }}
        />
      )}
      {names && (
        <ChampionshipScreen
          snapshot={snapshot}
          names={names}
          active={overview === "championship"}
          onContinue={() => {
            owed.current = false;
            setOverview(offseasonOpen ? "offseason" : null);
          }}
          onCountry={(id) => {
            setOverview(null);
            selectCountry(id);
            navigate("locate", id);
          }}
        />
      )}
      {names && overview === "tournament" && (
        <TournamentScreen
          key={campaignRevision}
          snapshot={snapshot}
          names={names}
          busy={status !== "ready"}
          onAction={(action) => void dispatchAction(action)}
          onDone={() => setOverview(null)}
        />
      )}
      {names && (
        <OffseasonScreen
          snapshot={snapshot}
          names={names}
          active={overview === "offseason"}
          busy={status !== "ready"}
          onAction={(action) => void dispatchAction(action)}
          asked={asked}
          onWorld={() => setOverview(null)}
        />
      )}
      {names && (
        <RetrospectiveScreen
          snapshot={snapshot}
          names={names}
          active={overview === "retrospective"}
          onWorld={() => setOverview(null)}
        />
      )}
      <section
        className={`world-stage${view && selected ? " has-lens-bar" : ""}`}
        hidden={fullPage}
        aria-label={t("map.stage")}
      >
        {snapshot && (
          <WorldMap
            countryNames={names?.countries ?? {}}
            snapshot={snapshot}
            selected={selectedCountryId}
            highlighted={overview === null ? highlighted : null}
            command={command}
            patterns={patterns}
            lens={lens}
            view={view}
            pointed={lens === "spread" ? (hover?.id ?? listed) : null}
            rivals={rivals}
            onSelect={(id) => {
              closeStory();
              selectCountry(id);
            }}
            onHover={setHover}
            recapPlaying={recap.playing}
            recapPlays={recap.plays}
            onMark={setMark}
            onStory={(id) => setOpened({ id, revision: campaignRevision, turn: snapshot.turn })}
            pinned={recap.playing ? null : (fan.voice?.countryId ?? null)}
          >
            {fan.voice && !recap.playing && (
              <FanBubble
                voice={fan.voice}
                snapshot={snapshot}
                names={names}
                onOpen={() => selectCountry(fan.voice?.countryId ?? null)}
                onClose={fan.close}
              />
            )}
          </WorldMap>
        )}
        {names && (
          <ReversalStrip
            snapshot={snapshot}
            names={names}
            onLocate={(id) => {
              selectCountry(id);
              navigate("locate", id);
            }}
          />
        )}
        {topSport && names && <TopSportLegend snapshot={snapshot} names={names} />}
        {view && names && (
          <LensKey
            view={view}
            snapshot={snapshot}
            names={names}
            selected={selectedCountryId}
            onPoint={setListed}
            onSelect={(id) => {
              setListed(null);
              selectCountry(id);
              navigate("locate", id);
            }}
          />
        )}
        {overview === null && !recap.playing && (
          <EventLayer
            key={campaignRevision}
            left={left}
            onHighlight={setHighlighted}
            onBurst={(id) => navigate("burst", id)}
          />
        )}
        {story && !recap.playing && (
          <MarkStory
            event={story}
            onClose={closeStory}
            onCountry={() => {
              closeStory();
              selectCountry(story.countryId);
            }}
          />
        )}
        <div className="campaign-heading">
          <span className="eyebrow">{t("map.chapter")}</span>
          <h1>
            {t("map.headlineFirst")}
            <em>{t("map.headlineSecond")}</em>
          </h1>
          <p>
            {snapshot ? (
              <Emblem
                {...snapshot.identity.emblem}
                primary={snapshot.identity.colors.primary}
                secondary={snapshot.identity.colors.secondary}
                size={18}
              />
            ) : (
              <span aria-hidden="true">&#9675;</span>
            )}
            {t("map.campaignIdentity", {
              sport: snapshot?.identity.sportName ?? t("map.nav.sport"),
              tier: snapshot ? t(`tiers.${snapshot.ppTier}`) : t("status.loading"),
            })}
          </p>
        </div>
        <div className="world-note" hidden={snapshot.reversals.length > 0}>
          <i />
          {t("map.established", {
            count: established,
            threshold: t("format.percent", { value: mapSettings.establishedThreshold }),
          })}
        </div>
        {status === "loading" && (
          <p className="loading-notice" role="status">
            {t("status.loading")}
          </p>
        )}
        {error && (
          <p className="error-notice" role="alert">
            {t("status.error", { message: error })}
          </p>
        )}
        {snapshot.outcome?.kind === "anchorCollapse" && (
          <p className="outcome-notice" role="alert">
            {t("campaign.over", {
              country: countryName(snapshot.outcome.countryId),
              turn: snapshot.outcome.turn,
            })}
          </p>
        )}
        {snapshot.retrospective && (
          <p className="outcome-notice retired" role="status" data-testid="retired-notice">
            {t("campaign.retired", { year: snapshot.retrospective.retiredYear })}
          </p>
        )}
        {!overview && (
          <div className="world-action-feedback">
            <ActionFeedback />
          </div>
        )}
        <div className="map-controls">
          <div className="zoom-controls">
            <button
              type="button"
              aria-label={t("map.zoomIn")}
              onClick={() => navigate("in")}
              data-testid="zoom-in"
            >
              +
            </button>
            <button type="button" aria-label={t("map.zoomOut")} onClick={() => navigate("out")}>
              &minus;
            </button>
            <span>{t("map.dragHint")}</span>
          </div>
          <label className="market-picker">
            <span>{t("map.findCountry")}</span>
            <select
              value={selectedCountryId ?? ""}
              onChange={(event) => {
                const id = event.currentTarget.value;
                selectCountry(id);
                navigate("locate", id);
              }}
              data-testid="market-picker"
            >
              <option value="" disabled>
                {t("map.chooseCountry")}
              </option>
              {snapshot?.countries.map((country) => (
                <option value={country.countryId} key={country.countryId}>
                  {countryName(country.countryId)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {selected && names && snapshot && (
          <CountryCard
            country={selected}
            names={names}
            history={history[selected.countryId] ?? []}
            anchor={snapshot.anchorCountryId}
            seat={snapshot.flagship.countryId}
            turn={snapshot.turn}
            culture={snapshot.culture}
            waiting={snapshot.budget.waiting.find((c) => c.countryId === selected.countryId)}
            supported={snapshot.budget.carried.find((c) => c.countryId === selected.countryId)}
            youth={snapshot.youth.find((row) => row.countryId === selected.countryId)}
            resentment={
              selected.countryId === snapshot.anchorCountryId ? snapshot.resentment : undefined
            }
            terms={snapshot.identity.terms}
            inductees={snapshot.hallOfFame.inductees
              .filter((i) => i.countryId === selected.countryId)
              .map((i) => snapshot.flagship.players.find((p) => p.id === i.playerId)?.name ?? "")}
            onClose={() => selectCountry(null)}
            onLocate={() => navigate("locate", selected.countryId)}
            reversalLines={
              <ReversalLines countryId={selected.countryId} snapshot={snapshot} names={names} />
            }
            fan={<FanOnCard countryId={selected.countryId} snapshot={snapshot} names={names} />}
            lensFacts={
              view && (
                <section className="lens-card">
                  <h3>
                    {t(`lens.card.${view.sportId === "player" ? view.id : "rivalHealth"}`, {
                      sport: sportName(snapshot, names, view.sportId),
                    })}
                  </h3>
                  <LensFacts
                    lens={view.id}
                    sportId={view.sportId}
                    country={selected}
                    snapshot={snapshot}
                    names={names}
                  />
                </section>
              )
            }
            leagueControls={
              selected.league && (
                <details
                  className="country-league-controls"
                  key={`controls/${selected.countryId}`}
                  data-testid="country-league-controls"
                >
                  <summary>{t("league.manage.heading")}</summary>
                  <LeagueControls
                    country={selected}
                    countryName={countryName(selected.countryId)}
                    snapshot={snapshot}
                    busy={status !== "ready"}
                    onAction={(action) => void dispatchAction(action)}
                  />
                </details>
              )
            }
          >
            <FocusControls
              country={selected}
              snapshot={snapshot}
              names={names}
              busy={status !== "ready"}
              onAction={(action) => void dispatchAction(action)}
            />
          </CountryCard>
        )}
        {mark && <RecapTip hover={mark} snapshot={snapshot} names={names} />}
        {hover && hovered && hovered.countryId !== selectedCountryId && (
          <div
            className="quick-stat"
            data-testid="map-tooltip"
            role="tooltip"
            style={{
              left: Math.max(12, Math.min(hover.x + 18, window.innerWidth - 275)),
              top: Math.max(140, Math.min(hover.y + 16, window.innerHeight - (view ? 430 : 310))),
            }}
          >
            <div className="quick-heading">
              <strong>{countryName(hover.id)}</strong>
              <span aria-hidden="true">&#8599;</span>
            </div>
            {view && names ? (
              <LensFacts
                lens={view.id}
                sportId={view.sportId}
                country={hovered}
                snapshot={snapshot}
                names={names}
              />
            ) : (
              <>
                <div className="quick-body">
                  <div>
                    <b>
                      {t(
                        hovered.share > 0 && hovered.share < 0.001
                          ? "map.tinyShare"
                          : "format.strength",
                        { value: hovered.share },
                      )}
                    </b>
                    <small>{t("map.strength")}</small>
                  </div>
                  <div>
                    <b>{compact(hovered.casual + hovered.hardcore)}</b>
                    <small>{t("map.totalFans")}</small>
                  </div>
                </div>
                <div className={`quick-meter band-${fandomLevel(hovered.share, heatBands)}`} />
                {topSport && snapshot && (
                  <p
                    className="quick-leader"
                    data-testid="map-tooltip-leader"
                    data-sport={hovered.leaderSportId ?? ""}
                  >
                    {hovered.leaderSportId ? (
                      <>
                        <SportChip sportId={hovered.leaderSportId} />
                        {t("map.leaderHere", {
                          sport: sportName(snapshot, names, hovered.leaderSportId),
                        })}
                      </>
                    ) : (
                      t("map.noLeader")
                    )}
                  </p>
                )}
                <EliteStatus
                  elite={hovered.elite}
                  flagship={hovered.countryId === snapshot?.flagship.countryId}
                />
                {snapshot && hovered.countryId === snapshot.flagship.countryId && (
                  <BackedStars stars={snapshot.flagship.stars} />
                )}
                {hovered.broadcastRipple > 0 ? (
                  <p className="quick-broadcast ripple" data-testid="map-tooltip-broadcast">
                    {t("map.broadcastRipple")}
                  </p>
                ) : (
                  hovered.broadcastLift >= 0.005 && (
                    <p className="quick-broadcast" data-testid="map-tooltip-broadcast">
                      {t("map.broadcast", { lift: hovered.broadcastLift })}
                    </p>
                  )
                )}
                <div className="quick-footer">
                  <span>
                    {hovered.league
                      ? t("map.leagueName", { tier: t(`league.tiers.${hovered.league.tier}`) })
                      : t("league.none")}
                  </span>
                  <b>{t("map.clickToPin")}</b>
                </div>
              </>
            )}
          </div>
        )}
        {snapshot && objectiveDue && (
          <div
            className={`objective-card${needsAttention ? " is-warning" : ""}`}
            data-testid="race"
            data-rank={snapshot.win.rank}
          >
            <span aria-hidden="true">&#10022;</span>
            <div>
              <span className="eyebrow">{t("map.bigPicture")}</span>
              <strong>
                {t(snapshot.win.rank === 1 ? "map.objectiveLeading" : "map.objectiveChasing", {
                  rank: snapshot.win.rank,
                })}
              </strong>
              <p>{stateMessage}</p>
              {snapshot.win.won && !retired && (
                <p>{t("win.won", { turn: snapshot.win.won.turn })}</p>
              )}
              <RetireControl
                snapshot={snapshot}
                busy={status !== "ready"}
                onAction={(action) => void dispatchAction(action)}
              />
              {snapshot.tierTrack.atRisk && (
                <p className="warning">
                  {t("campaign.atRisk", { count: snapshot.tierTrack.atRisk.turnsUntilDemotion })}
                </p>
              )}
              {snapshot.tierTrack.slotsToDrop > 0 && (
                <button
                  type="button"
                  className="action-button"
                  onClick={() => setOverview("leagues")}
                >
                  {t("actions.chooseDrops", { count: snapshot.tierTrack.slotsToDrop })}
                </button>
              )}
              {snapshot.tierTrack.pendingTierUp && (
                <p>
                  {t("campaign.approaching", {
                    tier: snapshot.tierTrack.pendingTierUp.tier,
                    name: t(`tiers.${snapshot.tierTrack.pendingTierUp.tier}`),
                    count: snapshot.tierTrack.pendingTierUp.turnsLeft,
                  })}
                </p>
              )}
            </div>
          </div>
        )}
      </section>
      <footer className={`game-bottom${fullPage ? " is-growth" : ""}`}>
        <div className="turn-line">
          <div className="replay-date">
            <b data-testid="turn-date">
              {t("turn.date", { quarter: snapshot.quarterOfYear, year: snapshot.year })}
            </b>
            <span>{t("turn.label", { turn: snapshot.turn })}</span>
          </div>
          <RecapLine snapshot={snapshot} names={names} />
        </div>
        {overview === "growth" && <p className="growth-footer-note">{t("growth.board.footer")}</p>}
        {overview === "flagship" && <p className="growth-footer-note">{t("flagship.footer")}</p>}
        {overview === "offseason" && <p className="growth-footer-note">{t("offseason.footer")}</p>}
        <label className="lens-menu" hidden={fullPage}>
          <span>{t("lens.menu")}</span>
          <select
            value={lens}
            data-testid="map-lens"
            onChange={(event) => {
              setListed(null);
              setLens(event.currentTarget.value as LensId);
            }}
          >
            {LENS_IDS.map((id) => (
              <option key={id} value={id}>
                {t(`lens.names.${id}`)}
              </option>
            ))}
          </select>
        </label>
        {lens === "health" && snapshot && names && (
          <label className="lens-menu" hidden={fullPage}>
            <span>{t("lens.leaguesOf")}</span>
            <select
              value={leaguesOf}
              data-testid="lens-sport"
              onChange={(event) => {
                setListed(null);
                setLeaguesOf(event.currentTarget.value);
              }}
            >
              {SPORT_ORDER.map((id) => (
                <option key={id} value={id}>
                  {sportName(snapshot, names, id)}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="map-legend" hidden={fullPage || lens !== "fandom"}>
          <span>{t("map.strength")}</span>
          <div className="legend-swatches">
            {[null, ...heatBands].map((threshold, index) => (
              <i
                className={`band-${index}`}
                key={threshold === null ? "empty" : String(threshold)}
                title={t(
                  index === 0
                    ? "map.bandZero"
                    : index === heatBands.length
                      ? "map.bandTop"
                      : "map.bandRange",
                  {
                    lower: t("format.percent", { value: heatBands[index - 1] ?? 0 }),
                    upper: t("format.percent", { value: heatBands[index] ?? 0 }),
                  },
                )}
              />
            ))}
          </div>
          <div className="legend-ends">
            <small>{t("format.percent", { value: 0 })}</small>
            <small>
              {t("map.bandTop", {
                lower: t("format.percent", { value: heatBands.at(-1) ?? 0 }),
              })}
            </small>
          </div>
        </div>
        {topSport && !fullPage && (
          <div className="map-legend" data-testid="top-sport-key">
            <span>{t("map.topSport")}</span>
            <small className="top-sport-key">{t("map.topSportKey")}</small>
          </div>
        )}
        <div className="map-options" hidden={fullPage}>
          <label>
            <input
              type="checkbox"
              checked={patterns}
              onChange={(event) => setPatterns(event.currentTarget.checked)}
            />
            {t("map.patterns")}
          </label>
          <label title={view ? t("lens.rivalsHidden") : undefined}>
            <input
              type="checkbox"
              checked={rivals && !view}
              disabled={!!view}
              onChange={(event) => setRivals(event.currentTarget.checked)}
            />
            {t("map.rivals")}
          </label>
        </div>
        <EventBoard key={campaignRevision} />
        {/* A page of news cannot be skipped (GDD v1.26, v1.55): Next Turn waits until it has been read,
            then until every decision is answered (v1.52). Away from the map, or with the decision
            window put away, it leads back to them. It is off while the recap plays. */}
        <button
          type="button"
          className="advance-turn"
          data-testid="end-turn"
          data-news={news}
          data-decisions={decisions}
          data-cup={cup}
          data-matters={matters}
          title={
            news > 0
              ? t("events.newsFirst", { count: news })
              : decisions > 0
                ? t("decisions.first")
                : matters > 0
                  ? t("offseason.first")
                  : undefined
          }
          disabled={
            status !== "ready" ||
            recap.playing ||
            !!snapshot.outcome ||
            overview === "tournament" ||
            (overview === null && (news > 0 || left.asks))
          }
          onClick={() => {
            if (news > 0) setOverview(null);
            else if (cup) setOverview("tournament");
            else if (decisions > 0) {
              left.bringBack();
              setOverview(null);
            } else if (matters > 0) {
              setOverview("offseason");
              setAsked((previous) => previous + 1);
            } else void endTurn();
          }}
        >
          <span>
            {t(
              status === "simulating"
                ? "status.simulating"
                : recap.playing
                  ? "map.nextTurn"
                  : news > 0
                    ? "map.readNews"
                    : cup
                      ? "map.playTournament"
                      : decisions > 0
                        ? "decisions.waiting"
                        : matters > 0
                          ? "offseason.waiting"
                          : "map.nextTurn",
              { count: decisions > 0 ? decisions : matters },
            )}
          </span>
          <b aria-hidden="true">&#8594;</b>
        </button>
      </footer>
      <div className="sr-only" role="status" aria-live="polite">
        {snapshot
          ? t("map.turnAnnounced", {
              turn: snapshot.turn,
              score: compact(player?.fandomScore ?? 0),
            })
          : ""}
      </div>
      {overview === "leagues" && snapshot && names && (
        <CampaignOverview
          initialCountryId={selectedCountryId}
          snapshot={snapshot}
          names={names}
          busy={status !== "ready"}
          onAction={(action) => void dispatchAction(action)}
          onClose={() => setOverview(null)}
          onSelect={(id) => {
            selectCountry(id);
            navigate("locate", id);
          }}
        />
      )}
    </main>
  );
}

/** "New" on a tab that holds a note nobody has read (GDD v1.64). */
function NewOn({ show, snapshot }: { show: readonly NoteId[]; snapshot: TurnSnapshot }) {
  const isNew = useIsNew(snapshot);
  return show.some(isNew) ? <NewTag /> : null;
}
