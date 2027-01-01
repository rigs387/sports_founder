import { useTranslation } from "react-i18next";
import type { FamilyTopic } from "../../../content";
import type { TurnSnapshot } from "../../../sim";
import { Portrait } from "./Portrait";

// The founding family on screen (GDD v1.61, build plan 2.53): what the relative who is not in charge
// says where a decision they care about is made, and the family's own card. Words only: no price and
// no fan number changes, but how often the player went against them starts the next child's story.

/** What the family thinks of a decision about to be made; nothing where they do not care. */
export function FamilySays({ snapshot, topic }: { snapshot: TurnSnapshot; topic: FamilyTopic }) {
  const { t } = useTranslation();
  const { elder, againstNow, line } = snapshot.familyView;
  if (!elder.cares.includes(topic)) return null;
  // Once gone against, they have said their piece for the year.
  if (againstNow !== null && againstNow !== topic) return null;
  const said = againstNow === topic;
  const lines = t(`people.family.says.${topic}`, { returnObjects: true }) as unknown as string[];
  const words = said ? t(`people.family.after.${topic}`) : (lines[line % lines.length] ?? "");
  return (
    <aside
      className="family-says person"
      data-testid="family-says"
      data-topic={topic}
      aria-label={t("people.family.say")}
    >
      <Portrait who={`family:${elder.tie}`} size={44} />
      <div>
        <p>{t("stands.quote", { line: words })}</p>
        <small>
          {elder.name} · {t(`people.family.ties.${elder.tie}`)}
        </small>
        <small>{t(said ? "people.family.noteAfter" : "people.family.note")}</small>
      </div>
    </aside>
  );
}

/** Who the family is now, what they care about, and the times the player went against them. */
export function FamilyCard({ snapshot }: { snapshot: TurnSnapshot }) {
  const { t, i18n } = useTranslation();
  const { elder, against, distantAfter } = snapshot.familyView;
  const head = snapshot.family.at(-1);
  // The child's story, once it has begun, in this head's time.
  const child = [...snapshot.lifeStories]
    .reverse()
    .find((story) => story.kind === "heir" && story.facts.parent === head?.name);
  const cares = new Intl.ListFormat(i18n.language).format(
    elder.cares.map((topic) => t(`people.family.topics.${topic}`)),
  );
  const told =
    against.length >= distantAfter
      ? "distant"
      : against.length === distantAfter - 1
        ? "near"
        : "close";
  return (
    <section className="family-card" data-testid="family-card" aria-label={t("people.family.say")}>
      <ul className="family-people">
        {head && (
          <li className="person">
            <Portrait who={`family:head:${head.tookOver}`} />
            <div>
              <b>{head.name}</b>
              <small>{t("people.family.leads", { year: head.fromYear })}</small>
              <small>{t("people.family.you")}</small>
            </div>
          </li>
        )}
        <li className="person">
          <Portrait who={`family:${elder.tie}`} />
          <div>
            <b>{elder.name}</b>
            <small>{t(`people.family.ties.${elder.tie}`)}</small>
            <small>{t("people.family.cares", { list: cares })}</small>
          </div>
        </li>
        {child && (
          <li className="person">
            <Portrait who={`family:child:${child.id}`} age={child.facts.age} />
            <div>
              <b>{t("people.family.child", { name: child.name })}</b>
            </div>
          </li>
        )}
      </ul>
      <p data-testid="family-against">
        {against.length === 0
          ? t("people.family.none", { name: elder.name })
          : t("people.family.count", { name: elder.name, count: against.length })}{" "}
        {!child && t(`people.family.${told}`)}
      </p>
      {against.length > 0 && (
        <ul className="family-years">
          {against.map(({ topic, year }) => (
            <li key={year}>
              {t("people.family.years", { year, topic: t(`people.family.topics.${topic}`) })}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
