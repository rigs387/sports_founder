import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { type NodeEffect, SHAPE_EFFECT_TYPES, TRADITION_EFFECT_TYPES } from "../../../content";
import type { Action, GrowthNodeSnapshot, TrackSnapshot, TurnSnapshot } from "../../../sim";
import { ActionFeedback } from "../components/ActionFeedback";
import { Note } from "../notes/Note";
import { useGameStore } from "../state/game-store";
import { GrowthIcon } from "./GrowthIcon";
import { growthView } from "./settings";
import "./growth.css";

type Node = GrowthNodeSnapshot;
interface Props {
  snapshot: TurnSnapshot;
  busy: boolean;
  active: boolean;
  error: string | null;
  onAction: (action: Action) => void;
}

/** Shaping effects that change the sport's character rather than help or hurt (GDD v1.35). */
const NEUTRAL_TYPES = ["ratingParity", "scoring", "flagshipClubs", "starMoves", "climateFit"];
const neutral = (effect: NodeEffect) => NEUTRAL_TYPES.includes(effect.type);
/** Effects where more is worse for the player: costs, wages, owners' asks, betrayal. */
const COST_TYPES = ["wageFactor", "youthCost", "venueCost", "relocationAsks", "relocationBetrayal"];
/** A cost to the player: a cut to something good, higher costs, or a purist backlash. */
function downside(effect: NodeEffect): boolean {
  if (effect.type === "puristBacklash") return true;
  if (COST_TYPES.includes(effect.type)) return effect.amount > 0;
  if (neutral(effect)) return false;
  return effect.amount < 0;
}

export function Effects({ effects }: { effects: NodeEffect[] }) {
  const { t, i18n } = useTranslation();
  return (
    <ul className="growth-effects">
      {effects.map((effect, index) => {
        const reduction =
          effect.type.endsWith("Reduction") ||
          effect.type === "countermoveResistance" ||
          effect.type === "traditionProtection";
        const value = effect.amount * (reduction ? -1 : 1);
        const attributes = Object.keys(effect.conditions ?? {}).map((attribute) =>
          t(`growth.board.attributes.${attribute}`),
        );
        return (
          <li
            key={`${effect.type}-${effect.channel ?? index}`}
            className={downside(effect) ? "downside" : ""}
          >
            <b
              role="img"
              aria-label={t(downside(effect) ? "growth.board.downside" : "growth.board.benefit")}
            >
              {downside(effect) ? "!" : neutral(effect) ? "•" : "✓"}
            </b>
            <span>
              {t(`growth.board.effects.${effect.type}`, {
                value,
                context:
                  effect.type === "relocationAsks"
                    ? effect.amount < 0
                      ? "never"
                      : "sooner"
                    : undefined,
                channel: t(`growth.board.channels.${effect.channel ?? "proximity"}`),
                // Culture effects (GDD v1.22) name the traditions and links they act on.
                traditions: effect.traditionType
                  ? t(`culture.typesPlural.${effect.traditionType}`)
                  : t("growth.board.allTraditions"),
                links: t(`growth.board.reachLinks.${effect.channel ?? "both"}`),
              })}
              {attributes.length > 0 && (
                <small>
                  {t("growth.board.conditional", {
                    attributes: new Intl.ListFormat(i18n.language).format(attributes),
                  })}
                </small>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** A level's effect in concrete terms (GDD v1.35): in the top markets, and on the flagship. */
function Preview({ node }: { node: Node }) {
  const { t } = useTranslation();
  const { names } = useGameStore();
  const local = node.effects
    .map((effect, index) => ({ effect, index }))
    .filter(
      ({ effect }) =>
        !SHAPE_EFFECT_TYPES.includes(effect.type) && !TRADITION_EFFECT_TYPES.includes(effect.type),
    );
  const { clubs, starPlaces } = node.preview;
  if (local.length === 0 && !clubs && !starPlaces) return null;
  return (
    <div className="growth-preview" data-testid="growth-preview">
      <span className="eyebrow">{t("growth.board.preview")}</span>
      <ul>
        {node.preview.markets.map((market) => (
          <li key={market.countryId}>
            <b>{names?.countries[market.countryId] ?? market.countryId}</b>
            <span>
              {local
                .map(({ effect, index }) =>
                  t(`growth.board.effects.${effect.type}`, {
                    value: signed(effect, market.values[index] ?? 0),
                    channel: t(`growth.board.channels.${effect.channel ?? "proximity"}`),
                  }),
                )
                .join(" · ")}
            </span>
          </li>
        ))}
        {clubs && <li>{t("growth.board.previewClubs", clubs)}</li>}
        {starPlaces && <li>{t("growth.board.previewStars", starPlaces)}</li>}
      </ul>
    </div>
  );
}

/** What the tracks have done so far, in the player's top markets (GDD v1.35). */
function Done({ snapshot }: { snapshot: TurnSnapshot }) {
  const { t } = useTranslation();
  const { names } = useGameStore();
  const owned = snapshot.growthNodes.filter((node) => node.status === "open").length;
  if (owned === 0) return null;
  return (
    <p className="growth-done" data-testid="growth-done">
      {snapshot.growthDone.markets
        .map((market) =>
          t("growth.board.done", {
            country: names?.countries[market.countryId] ?? market.countryId,
            casual: market.factors.casualConversion - 1,
            hardcore: market.factors.hardcoreConversion - 1,
          }),
        )
        .join(" ")}
    </p>
  );
}

/** A reduction effect reads as a cut, so its value is shown negated. */
function signed(effect: NodeEffect, value: number): number {
  const reduction =
    effect.type.endsWith("Reduction") ||
    effect.type === "countermoveResistance" ||
    effect.type === "traditionProtection";
  return reduction ? -value : value;
}

const DIAL_STEP = 5;

/** One track's investment: its dial, progress to the next level and efficiency (GDD v1.44). */
function TrackRow({
  track,
  dial,
  onStep,
  disabled,
}: {
  track: TrackSnapshot;
  dial: number;
  onStep: (delta: number) => void;
  disabled: boolean;
}) {
  const { t, i18n } = useTranslation();
  const name = (id: string) => t(`growth.nodes.${id}`);
  const orNames = (ids: string[]) =>
    new Intl.ListFormat(i18n.language, { type: "disjunction" }).format(ids.map(name));
  const progress =
    track.threshold === null ? 1 : Math.min(1, track.sinceLevel / Math.max(1e-9, track.threshold));
  const status = !track.open
    ? t("growth.dials.closed", { tier: track.unlockTier, name: t(`tiers.${track.unlockTier}`) })
    : track.waiting !== null && track.next
      ? t("growth.dials.waiting", { nodes: orNames(track.next) })
      : track.heldForTier !== null
        ? t("growth.dials.held", {
            tier: track.heldForTier,
            name: t(`tiers.${track.heldForTier}`),
          })
        : track.next === null
          ? t("growth.dials.complete")
          : track.turnsToNext === null
            ? t("growth.dials.nextIdle", { name: name(track.next[0] ?? "") })
            : t("growth.dials.next", {
                name: name(track.next[0] ?? ""),
                count: Math.max(0.1, Math.round(track.turnsToNext * 10) / 10),
              });
  const shown = track.efficiencyEffects.filter((effect) => effect.amount !== 0);
  return (
    <li
      className={`growth-track ${track.open ? "" : "closed"} ${track.waiting ? "waiting" : ""}`}
      data-testid={`growth-track-${track.track}`}
      data-dial={track.dial}
      data-levels={track.levelsOpen}
      data-waiting={track.waiting ?? ""}
    >
      <div className="growth-track-head">
        <b>{t(`growth.categories.${track.track}`)}</b>
        <fieldset
          className="growth-dial"
          aria-label={t("growth.dials.dialLabel", { track: t(`growth.categories.${track.track}`) })}
        >
          <button
            type="button"
            data-testid={`dial-${track.track}-down`}
            disabled={disabled || dial <= 0}
            aria-label={t("growth.dials.less")}
            onClick={() => onStep(-DIAL_STEP)}
          >
            −
          </button>
          <output data-testid={`dial-${track.track}`}>
            {t("growth.dials.percent", { value: dial / 100 })}
          </output>
          <button
            type="button"
            data-testid={`dial-${track.track}-up`}
            disabled={disabled || dial >= 100}
            aria-label={t("growth.dials.more")}
            onClick={() => onStep(DIAL_STEP)}
          >
            +
          </button>
        </fieldset>
      </div>
      <div className="growth-track-bar" aria-hidden="true">
        <i style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
      <p className="growth-track-status">
        {t("growth.dials.levels", { open: track.levelsOpen, total: track.levels })} · {status}
      </p>
      <div className="growth-track-efficiency">
        <span className="eyebrow">{t("growth.dials.efficiency")}</span>
        {shown.length > 0 ? <Effects effects={shown} /> : <p>{t("growth.dials.noEfficiency")}</p>}
      </div>
    </li>
  );
}

/** The investment dials (GDD v1.44): whole percents that always add up to 100. */
function Dials({
  snapshot,
  busy,
  onAction,
}: {
  snapshot: TurnSnapshot;
  busy: boolean;
  onAction: (action: Action) => void;
}) {
  const { t } = useTranslation();
  const saved = Object.fromEntries(snapshot.growth.map((track) => [track.track, track.dial]));
  const key = snapshot.growth.map((track) => track.dial).join();
  const [draft, setDraft] = useState<Record<string, number>>(saved);
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset only when the saved dials change
  useEffect(() => setDraft(saved), [key]);
  const total = Object.values(draft).reduce((sum, value) => sum + value, 0);
  const changed = snapshot.growth.some((track) => draft[track.track] !== track.dial);
  const ended = !!snapshot.outcome;
  return (
    <section
      className="growth-dials"
      data-testid="growth-dials"
      aria-labelledby="growth-dials-title"
    >
      <Note id="growth" snapshot={snapshot} />
      <div className="growth-dials-head">
        <h2 id="growth-dials-title">{t("growth.dials.title")}</h2>
        <p>{t("growth.dials.income", { pp: snapshot.ppIncomePerTurn })}</p>
      </div>
      <ul>
        {snapshot.growth.map((track) => (
          <TrackRow
            key={track.track}
            track={track}
            dial={draft[track.track] ?? 0}
            disabled={busy || ended}
            onStep={(delta) =>
              setDraft((current) => ({
                ...current,
                [track.track]: Math.min(100, Math.max(0, (current[track.track] ?? 0) + delta)),
              }))
            }
          />
        ))}
      </ul>
      <div className="growth-dials-actions">
        <span data-testid="dials-total" className={total === 100 ? "" : "off"}>
          {t("growth.dials.total", { value: total / 100 })}
        </span>
        <button
          type="button"
          className="growth-buy"
          data-testid="apply-dials"
          disabled={busy || ended || !changed || total !== 100}
          onClick={() =>
            onAction({ type: "setDials", dials: draft as Record<TrackSnapshot["track"], number> })
          }
        >
          {t(total === 100 ? "growth.dials.apply" : "growth.dials.mustTotal")}
        </button>
      </div>
      <p className="growth-dials-note">{t("growth.dials.note")}</p>
    </section>
  );
}

export function GrowthScreen({ snapshot, busy, active, error, onAction }: Props) {
  const { t, i18n } = useTranslation();
  const [selectedId, setSelectedId] = useState(snapshot.growthNodes[0]?.nodeId ?? "");
  const selectRef = useRef<HTMLSelectElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const selected =
    snapshot.growthNodes.find((node) => node.nodeId === selectedId) ?? snapshot.growthNodes[0];
  const categories = [...new Set(snapshot.growthNodes.map((node) => node.category))];
  const name = (id: string) => t(`growth.nodes.${id}`);
  const nodeNames = (ids: string[]) => new Intl.ListFormat(i18n.language).format(ids.map(name));
  const orNames = (ids: string[]) =>
    new Intl.ListFormat(i18n.language, { type: "disjunction" }).format(ids.map(name));
  const threshold = (node: Node) => t("growth.threshold", { value: node.threshold });
  const tile = (node: Node) => {
    const position = growthView.nodes[node.nodeId];
    if (!position) throw new Error(`Missing growth-view.yaml position for ${node.nodeId}`);
    return position;
  };
  const state = (node: Node) =>
    node.status === "open"
      ? "owned"
      : node.status === "excluded"
        ? "excluded"
        : node.status === "locked"
          ? "locked"
          : node.status;
  const opened = (category: string) => snapshot.growth.find((entry) => entry.track === category);
  const track = (node: Node) => opened(node.category);
  const reason = (node: Node) => {
    if (node.status === "open") return t("growth.owned");
    if (node.status === "excluded") {
      const taken = node.forkSiblings.find((id) =>
        snapshot.growthNodes.some((other) => other.nodeId === id && other.status === "open"),
      );
      return t("actions.lockFork", { node: name(taken ?? "") });
    }
    if (node.status === "waiting") return t("growth.board.waitingCard");
    const here = track(node);
    if (here && (!here.open || node.unlockTier > snapshot.ppTier))
      return t("actions.lockTier", { tier: node.unlockTier, name: t(`tiers.${node.unlockTier}`) });
    if (node.status === "next")
      return t("growth.board.nextLevel", {
        since: here?.sinceLevel ?? 0,
        threshold: node.threshold,
      });
    // The level after a fork opens with either side (GDD v1.35).
    if (node.requiresAny.length)
      return t("actions.lockForkFirst", { nodes: orNames(node.requiresAny) });
    return t("actions.lockPrerequisites", { nodes: nodeNames(node.requires) });
  };
  useEffect(() => {
    if (active) selectRef.current?.focus({ preventScroll: true });
  }, [active]);
  if (!selected) return null;
  const nodes = snapshot.growthNodes.filter((node) => node.category === selected.category);
  const selectedState = state(selected);

  return (
    <section
      className="growth-screen"
      hidden={!active}
      aria-labelledby="growth-title"
      data-testid="growth-screen"
    >
      <div className="growth-heading">
        <div>
          <span className="eyebrow">{t("growth.board.eyebrow")}</span>
          <h1 id="growth-title">{t("growth.board.title")}</h1>
        </div>
        <p>{t("growth.board.investNote")}</p>
      </div>
      <Dials snapshot={snapshot} busy={busy} onAction={onAction} />
      <div className="growth-category-bar">
        <fieldset className="growth-categories" aria-label={t("growth.board.categories")}>
          {categories.map((category, index) => {
            const first = snapshot.growthNodes.find((node) => node.category === category);
            return (
              <button
                type="button"
                key={category}
                data-category={category}
                aria-pressed={selected.category === category}
                onClick={() => first && setSelectedId(first.nodeId)}
              >
                <span>{t("growth.board.index", { value: index + 1 })}</span>
                <b>{t(`growth.categories.${category}`)}</b>
                <small>
                  {t("growth.board.levels", {
                    open: opened(category)?.levelsOpen,
                    levels: opened(category)?.levels,
                  })}
                </small>
              </button>
            );
          })}
        </fieldset>
        <label className="growth-picker">
          {t("growth.board.find")}
          <select
            ref={selectRef}
            data-testid="growth-picker"
            value={selected.nodeId}
            onChange={(event) => {
              const id = event.currentTarget.value;
              setSelectedId(id);
              requestAnimationFrame(() =>
                board.current
                  ?.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`)
                  ?.scrollIntoView({ block: "nearest", inline: "center" }),
              );
            }}
          >
            {categories.map((category) => (
              <optgroup key={category} label={t(`growth.categories.${category}`)}>
                {snapshot.growthNodes
                  .filter((node) => node.category === category)
                  .map((node) => (
                    <option key={node.nodeId} value={node.nodeId}>
                      {name(node.nodeId)}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>
      <div className="growth-workspace">
        <section className="growth-panel" aria-label={t("growth.board.paths")}>
          <div className="growth-caption">
            <span>{t(`growth.board.taglines.${selected.category}`)}</span>
            <span>
              {t("growth.board.ownedCount", {
                owned: nodes.filter((node) => node.status === "open").length,
                total: nodes.length,
              })}
            </span>
          </div>
          <div className="growth-scroll" ref={board}>
            <div
              className="growth-board"
              style={{ width: growthView.width, height: growthView.height }}
            >
              <svg
                className="growth-routes"
                viewBox={`0 0 ${growthView.width} ${growthView.height}`}
                aria-hidden="true"
              >
                {nodes.flatMap((node) =>
                  [...node.requires, ...node.requiresAny].map((id) => {
                    const parent = snapshot.growthNodes.find(
                      (candidate) => candidate.nodeId === id,
                    );
                    if (!parent) return null;
                    const from = tile(parent);
                    const to = tile(node);
                    const x = from.x + growthView.tileWidth;
                    const y = from.y + growthView.tileHeight / 2;
                    const targetY = to.y + growthView.tileHeight / 2;
                    return (
                      <path
                        key={`${id}-${node.nodeId}`}
                        className={`${parent.status === "open" ? "owned" : ""} ${selected.nodeId === node.nodeId ? "selected" : ""}`}
                        d={`M${x} ${y}C${x + 26} ${y},${to.x - 26} ${targetY},${to.x} ${targetY}`}
                      />
                    );
                  }),
                )}
              </svg>
              {nodes.map((node) => (
                <button
                  type="button"
                  key={node.nodeId}
                  data-node={node.nodeId}
                  data-status={node.status}
                  data-fork={node.forkId ?? ""}
                  data-threshold={node.threshold}
                  className={`growth-node ${state(node)}`}
                  style={{
                    left: tile(node).x,
                    top: tile(node).y,
                    width: growthView.tileWidth,
                    height: growthView.tileHeight,
                  }}
                  aria-pressed={selected.nodeId === node.nodeId}
                  aria-label={t("growth.board.nodeLabel", {
                    name: name(node.nodeId),
                    status: reason(node),
                    cost: threshold(node),
                  })}
                  onClick={() => setSelectedId(node.nodeId)}
                >
                  <span className="growth-node-icon">
                    <GrowthIcon name={tile(node).icon} />
                  </span>
                  <strong>{name(node.nodeId)}</strong>
                  <span className="growth-node-meta">
                    <span>{t(`growth.board.states.${state(node)}`)}</span>
                    <b>{node.status === "open" ? "✓" : threshold(node)}</b>
                  </span>
                  {node.forkSiblings.length > 0 && (
                    <span className="growth-choice-tag">{t("growth.board.choiceTag")}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
          <div className="growth-legend">
            <span>
              <i className="owned" />
              {t("growth.owned")}
            </span>
            <span>
              <i className="available" />
              {t("growth.board.states.next")}
            </span>
            <span>
              <i className="locked" />
              {t("growth.board.states.locked")}
            </span>
            <span>{t("growth.board.permanentChoice")}</span>
          </div>
        </section>
        <aside
          className="growth-inspector"
          aria-labelledby="growth-node-title"
          data-testid="growth-inspector"
          data-node-id={selected.nodeId}
        >
          <div className="growth-art">
            <span>{t("growth.board.series")}</span>
            <GrowthIcon name={tile(selected).icon} />
            <b>{t("growth.board.index", { value: snapshot.growthNodes.indexOf(selected) + 1 })}</b>
          </div>
          <div className="growth-detail">
            <span className="eyebrow">
              {t("growth.board.categoryState", {
                category: t(`growth.categories.${selected.category}`),
                state: t(`growth.board.states.${selectedState}`),
              })}
            </span>
            <h2 id="growth-node-title">{name(selected.nodeId)}</h2>
            <p className="growth-flavor">{t(`growth.board.summaries.${selected.nodeId}`)}</p>
            <Effects effects={selected.effects} />
            <p className="growth-prerequisites">
              {selected.requiresAny.length
                ? t("actions.lockForkFirst", { nodes: orNames(selected.requiresAny) })
                : selected.requires.length
                  ? t("actions.lockPrerequisites", { nodes: nodeNames(selected.requires) })
                  : t("growth.board.noPrerequisites")}
            </p>
            {selected.forkSiblings.length > 0 && (
              <div className="growth-fork-note">
                <p>
                  {selected.status === "open"
                    ? t("growth.board.chosenPath", { nodes: nodeNames(selected.forkSiblings) })
                    : selected.status === "excluded"
                      ? reason(selected)
                      : t("growth.board.forkCard", { nodes: nodeNames(selected.forkSiblings) })}
                </p>
              </div>
            )}
            {selected.status !== "open" && (
              <p className="growth-eligibility" data-testid="growth-reason">
                {reason(selected)}
              </p>
            )}
            <Preview node={selected} />
          </div>
        </aside>
      </div>
      <div className="growth-feedback">
        <Done snapshot={snapshot} />
        <ActionFeedback />
        {error && <p role="alert">{t("status.error", { message: error })}</p>}
        {snapshot.outcome && <p role="alert">{t("growth.board.ended")}</p>}
        <p>{t("growth.board.baseEffects")}</p>
      </div>
    </section>
  );
}
