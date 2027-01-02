import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { BookEvent, TurnSnapshot } from "../../../sim";
import { ClubCrest } from "../crests/ClubCrest";
import { type BookLink, drawingOf, linkOf, type Paper, paperOf } from "./drawings";
import { ChapterPhoto, Drawing } from "./Picture";
import { useBookWords } from "./words";
import "./sport.css";

/** With this many papers or fewer on the right page, each gets its drawing. */
const ROOMY = 2;

/**
 * The family's scrapbook (GDD v1.63, build plan 2.55): the sport's turning points in chapters. The
 * left page is what began the chapter and the family's note; the right one what else was kept, its
 * champions and how far the sport came. It opens at the newest chapter.
 */
export function StoryBook({
  snapshot,
  names,
  onLink,
}: {
  snapshot: TurnSnapshot;
  names: Names;
  onLink?: (link: BookLink) => void;
}) {
  const { t } = useTranslation();
  const words = useBookWords(snapshot, names);
  const { chapters } = snapshot.storyBook;
  const [open, setOpen] = useState(chapters.length - 1);
  const index = Math.min(open, chapters.length - 1);
  const chapter = chapters[index];
  const strip = useRef<HTMLElement>(null);
  // A long story has more chapters than fit: the open one stays in sight.
  useEffect(() => {
    strip.current?.children[index]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [index]);
  if (!chapter) return null;
  const { opener, note, champions } = chapter;
  const rest = chapter.events.filter((event) => event !== opener);
  const before = chapters.slice(0, index).filter((other) => other.note.kind === note.kind).length;
  const birthplace = snapshot.identity.birthplace;
  const more = (event: BookEvent) => {
    const link = onLink && linkOf(event.kind);
    return link ? (
      <button
        type="button"
        className="book-more"
        aria-label={t("sport.book.moreAbout", { title: words.title(event) })}
        onClick={() => onLink(link)}
      >
        {t("sport.book.more")}
      </button>
    ) : null;
  };
  return (
    <section
      className="story-book"
      aria-label={t("sport.book.label", { sport: snapshot.identity.sportName })}
      data-testid="story-book"
      data-chapters={chapters.length}
      data-open={index}
    >
      <div className="book-pages">
        <div className="book-page">
          <p className="book-years">
            {t("sport.book.chapter", { number: index + 1, years: words.years(chapter) })}
          </p>
          <h2>{words.chapter(chapter)}</h2>
          <figure className={`book-paper is-photo is-main${opener.bad ? " is-loss" : ""}`}>
            <ChapterPhoto chapter={chapter} snapshot={snapshot} />
            <figcaption>
              <b>{t("sport.book.caption", { title: words.title(opener), year: opener.year })}</b>
              <span>{words.line(opener)}</span>
              {more(opener)}
            </figcaption>
          </figure>
          <blockquote className="book-note" data-testid="book-note">
            <p>{t("sport.book.quote", { note: words.note(note, before) })}</p>
            <cite>{note.head}</cite>
          </blockquote>
        </div>
        <div className="book-page">
          {rest.length === 0 ? (
            <p className="book-empty">
              {t(chapter.current ? "sport.book.emptyNow" : "sport.book.empty")}
            </p>
          ) : (
            <ul className={`book-papers${rest.length <= ROOMY ? " is-roomy" : ""}`}>
              {rest.map((event) => {
                const paper: Paper = paperOf(event.kind);
                return (
                  <li
                    key={`${event.kind}-${event.quarter}`}
                    className={`book-paper is-${paper}${event.bad ? " is-loss" : ""}`}
                    data-kind={event.kind}
                    data-loss={event.bad}
                  >
                    <small className="book-date">
                      {paper === "cutting"
                        ? t("sport.book.cutting", {
                            paper: t("press.name", { sport: snapshot.identity.sportName }),
                            year: event.year,
                          })
                        : t("sport.book.date", { year: event.year })}
                    </small>
                    <Drawing id={drawingOf(event.kind, birthplace)} />
                    <div>
                      <b>{words.title(event)}</b>
                      <span>{words.line(event)}</span>
                      {more(event)}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {champions.length > 0 && (
            <div className="book-champions">
              <h3 id={`book-champions-${index}`}>{t("sport.book.champions")}</h3>
              <ol aria-labelledby={`book-champions-${index}`}>
                {champions.map(({ season, clubId }) => {
                  const name = t("sport.book.champion", { club: words.club(clubId), season });
                  return (
                    <li key={season} title={name}>
                      <ClubCrest snapshot={snapshot} clubId={clubId} size={34} />
                      <span className="sr-only">{name}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          <p className="book-sum">
            {t(chapter.fansFrom === null ? "sport.book.sumFirst" : "sport.book.sum", {
              from: chapter.fansFrom ?? 0,
              to: chapter.fansTo,
            })}{" "}
            {t("sport.book.leagues", { count: chapter.leagues })}
          </p>
        </div>
      </div>
      <nav ref={strip} className="book-chapters" aria-label={t("sport.book.chaptersLabel")}>
        {chapters.map((other, at) => (
          <button
            key={other.fromYear}
            type="button"
            aria-current={at === index ? "true" : undefined}
            data-testid="book-chapter"
            onClick={() => setOpen(at)}
          >
            <Drawing id={drawingOf(other.opener.kind, birthplace)} size={32} />
            <span>
              <b>{words.chapter(other)}</b>
              <small>{words.years(other)}</small>
            </span>
          </button>
        ))}
      </nav>
    </section>
  );
}
