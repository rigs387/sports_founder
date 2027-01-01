import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { COLLECT_NEWS } from "./smoke-news";

/**
 * Rival leagues, stars and traditions on screen (GDD v1.50 topic 2, build plan 2.41 step 3), on a staged late-game year's
 * end (`rival-leagues.sfsave`): three of soccer's biggest Professional leagues in trouble, one of them
 * just collapsed. The Leagues tab's Rivals view lists them first and filters by sport; a row opens
 * the country, whose card gives the league, the reason and what it means; the League health lens
 * shows soccer's leagues; and the collapse is in the journal. Then the stars and traditions, and the
 * Almanac's Rival sports wing (build plan 2.41 step 6) late in a campaign and on its first day.
 */
export async function verifyRivalLeagues(
  win: BrowserWindow,
  outDir: string,
  prompts: FilePrompts,
  screenshot: (name: string) => Promise<void>,
) {
  const original = { ...prompts };
  const evaluate = <T>(code: string) => win.webContents.executeJavaScript(code, true) as Promise<T>;
  const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
  const click = (selector: string) =>
    evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const text = (selector: string) =>
    evaluate<string>(`document.querySelector(${JSON.stringify(selector)}).innerText`);
  const wait = async (condition: string, ms = 30_000) => {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) {
      if (await evaluate<boolean>(condition)) return;
      await win.webContents.capturePage();
      await delay(60);
    }
    throw new Error(`Rival leagues smoke timed out: ${condition}`);
  };
  const pick = (testId: string, value: string) =>
    evaluate(
      `(() => { const menu = document.querySelector('[data-testid="${testId}"]'); menu.value = "${value}"; menu.dispatchEvent(new Event('change', { bubbles: true })); })()`,
    );
  const checkText = (where: string, value: string) => {
    if (
      value.includes("{{") ||
      /\b(rivalLeagues|rivalTraditions|almanac|culture|lens|map|league|events)\.[a-zA-Z]/.test(
        value,
      )
    )
      throw new Error(`${where} shows a missing string: ${value.slice(0, 300)}`);
    if (/NaN|Infinity|undefined/.test(value))
      throw new Error(`${where} shows a broken value: ${value.slice(0, 300)}`);
  };
  const noOverflow = async (where: string) => {
    if (await evaluate<boolean>(`document.documentElement.scrollWidth > document.body.clientWidth`))
      throw new Error(`${where} overflows the window`);
  };

  const load = async (file: string) => {
    prompts.open = async () => join(outDir, file);
    await wait(`!document.querySelector('[data-testid="campaign-files"]').disabled`);
    await click('[data-testid="campaign-files"]');
    await wait(`document.querySelector('[data-testid="save-dialog"]').open`);
    await click('[data-testid="load-campaign"]');
    await delay();
    await evaluate(`document.querySelector('[data-testid="confirm-load"]')?.click()`);
    await delay(400);
    await wait(`document.querySelector('[data-testid="game"]')?.dataset.status === "ready"`);
    await wait(`!document.querySelector(".save-dialog header button").disabled`);
    await click(".save-dialog header button");
    await click(".game-nav [data-view=world]");
    await evaluate(COLLECT_NEWS);
    await click(".game-nav [data-view=world]");
    for (let i = 0; i < 12; i++) {
      const later = await evaluate<boolean>(
        `(() => { const b=document.querySelector('[data-testid="event-popup-later"]'); b?.click(); return !!b; })()`,
      );
      if (!later) break;
      await delay();
    }
    await evaluate(`document.querySelector('.card-close')?.click()`);
  };

  try {
    await load("rival-leagues.sfsave");

    // The Leagues tab: Yours by default, then Rivals, troubled first.
    await click(".game-nav [data-view=leagues]");
    await wait(`!!document.querySelector('[data-testid="leagues-table"]')`);
    await click('[data-testid="leagues-rivals"]');
    await wait(`!!document.querySelector('[data-testid="rival-leagues"]')`);
    const readRows = () =>
      evaluate<{ country: string; sport: string; trouble: boolean; text: string }[]>(
        `[...document.querySelectorAll('[data-testid="rival-leagues"] tbody tr')].map((row) => ({ country: row.dataset.country, sport: row.dataset.sport, trouble: row.dataset.trouble === "true", text: row.innerText }))`,
      );
    const all = await readRows();
    checkText("The Rivals view", await text('[data-testid="rival-leagues"]'));
    const summary = await text('[data-testid="rival-leagues-summary"]');
    const firstCalm = all.findIndex((row) => !row.trouble);
    if (all.slice(firstCalm).some((row) => row.trouble))
      throw new Error("A troubled rival league is listed after a calm one");
    await screenshot("90-rival-leagues.png");
    await pick("rival-leagues-sport", "soccer");
    await delay();
    const soccer = await readRows();
    const troubled = soccer.filter((row) => row.trouble);
    if (soccer.some((row) => row.sport !== "soccer") || troubled.length < 3)
      throw new Error(`The soccer filter shows ${troubled.length} troubled leagues`);
    const size = win.getContentSize();
    win.setContentSize(720, 900);
    await delay(500);
    await noOverflow("The Rivals view in a narrow window");
    await screenshot("90b-rival-leagues-narrow.png");
    win.setContentSize(size[0] ?? 1280, size[1] ?? 800);
    await delay(400);

    // A row opens its country; the card names the league, why and what it means.
    const worst = troubled[0]?.country ?? "";
    await click(`[data-testid="rival-leagues"] tbody tr[data-country="${worst}"] button`);
    await wait(
      `document.querySelector('[data-testid="country-card"]')?.dataset.country === "${worst}"`,
    );
    const openCard = async (countryId: string) => {
      await pick("market-picker", countryId);
      await wait(
        `document.querySelector('[data-testid="country-card"]')?.dataset.country === "${countryId}"`,
      );
      await evaluate(
        `(() => { const more = document.querySelector('[data-testid="more-rivals"]'); if (more && more.getAttribute('aria-expanded') !== 'true') more.click(); })()`,
      );
      await delay();
      await evaluate(
        `document.querySelector('.country-rivals li[data-sport="soccer"]').scrollIntoView({ block: "center" })`,
      );
      await delay();
      return text('.country-rivals li[data-sport="soccer"]');
    };
    const cornered = await openCard(worst);
    checkText("The cornered league's card", cornered);
    if (!/Income down \d+% since \d{4}/.test(cornered) || !/defends here first/.test(cornered))
      throw new Error(`The cornered league's card reads: ${cornered}`);
    await screenshot("91-rival-league-cornered.png");
    const fallen = troubled.find((row) => /Minor Pro\s+Healthy/.test(row.text))?.country;
    if (!fallen) throw new Error("No collapsed soccer league is listed");
    const rebuilding = await openCard(fallen);
    checkText("The rebuilding league's card", rebuilding);
    // Going from one country's card to another must not leave the last one's controls behind.
    const controls = await evaluate<number>(
      `document.querySelectorAll('[data-testid="country-league-controls"]').length`,
    );
    if (controls > 1)
      throw new Error(`The country card shows its league controls ${controls} times`);
    if (!/No new broadcast or sponsor deals/.test(rebuilding))
      throw new Error(`The rebuilding league's card reads: ${rebuilding}`);
    await screenshot("91b-rival-league-rebuilding.png");
    await click(".card-close");

    // The League health lens on soccer's leagues.
    await pick("map-lens", "health");
    await wait(`!!document.querySelector('[data-testid="lens-sport"]')`);
    await pick("lens-sport", "soccer");
    await wait(`document.querySelector('[data-testid="lens-key"]')?.dataset.sport === "soccer"`);
    await delay(400);
    const key = await evaluate<{ total: number; listed: number; text: string }>(
      `(() => { const key = document.querySelector('[data-testid="lens-key"]'); return { total: [...key.querySelectorAll('li[data-class]')].reduce((sum, li) => sum + Number(li.dataset.count), 0), listed: key.querySelectorAll('[data-testid="lens-listed"]').length, text: key.innerText }; })()`,
    );
    checkText("The soccer health key", key.text);
    if (key.total !== 213 || key.listed < 2)
      throw new Error(`The soccer health key counts ${key.total} and lists ${key.listed}`);
    await noOverflow("The map with the sport menu");
    await screenshot("92-rival-league-lens.png");
    await click('[data-testid="lens-listed"]');
    await wait(`!!document.querySelector('[data-testid="lens-bar"]')`);
    const facts = await text('[data-testid="country-card"] .lens-card');
    checkText("The soccer health card", facts);
    await delay(300);
    await screenshot("92b-rival-league-lens-card.png");
    await click(".card-close");
    win.setContentSize(720, 900);
    await delay(500);
    await noOverflow("The sport menu in a narrow window");
    await screenshot("92c-rival-league-lens-narrow.png");
    win.setContentSize(size[0] ?? 1280, size[1] ?? 800);
    await delay(400);
    await pick("map-lens", "fandom");
    await wait(`!document.querySelector('[data-testid="lens-sport"]')`);

    // The collapse, in the journal.
    await click('[data-testid="events-open"]');
    await wait(`document.querySelector('[data-testid="event-board"]').open`);
    const NEWS = '.event-ticket[data-event-template="rival-league-collapsed"]';
    if (!(await evaluate<boolean>(`!!document.querySelector('${NEWS}')`)))
      await click('[data-testid="events-history"]');
    await wait(`!!document.querySelector('${NEWS}')`, 5_000);
    await click(NEWS);
    await wait(`!!document.querySelector('[data-testid="event-story"] h3')`);
    const news = await text('[data-testid="event-story"]');
    checkText("The collapse's news", news);
    if (!/Soccer league collapses in /.test(news) || !/from Professional to Minor Pro/.test(news))
      throw new Error(`The collapse's news reads: ${news}`);
    await screenshot("93-rival-league-news.png");
    await click('[data-testid="events-close"]');

    // Rival stars (GDD v1.50 topic 3): the once-in-a-generation star has one name on the strip, on
    // Japan's card and in the journal; a legend's farewell and a championship's MVP are news.
    await load("rival-stars.sfsave");
    const strip = await text('[data-testid="reversal-line"]');
    checkText("The star's strip line", strip);
    const star = /Japan has (.+): Soccer/.exec(strip)?.[1];
    if (!star) throw new Error(`The strip does not name the star: ${strip}`);
    const japan = await openCard("japan");
    checkText("Japan's soccer line", japan);
    if (!japan.includes(star)) throw new Error(`Japan's card does not name ${star}: ${japan}`);
    await screenshot("94-rival-star-card.png");
    await click(".card-close");
    // A country with stars who have won something.
    const home = await evaluate<string | null>(`(async () => {
      const menu = document.querySelector('[data-testid="market-picker"]');
      for (const option of [...menu.options].filter((o) => o.value)) {
        menu.value = option.value;
        menu.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((done) => setTimeout(done, 40));
        if ([...document.querySelectorAll('[data-testid="rival-star"]')].some((s) => /MVP/.test(s.innerText) && /Player of the Year/.test(s.innerText))) return option.value;
      }
      return null;
    })()`);
    if (!home) throw new Error("No country card shows an honored rival star");
    await delay();
    await evaluate(
      `document.querySelector('[data-testid="rival-star"]').scrollIntoView({ block: "center" })`,
    );
    await delay();
    const honored = await text('[data-testid="rival-star"]');
    checkText("An honored star", honored);
    await screenshot("94b-rival-star-honors.png");
    await click(".card-close");
    await click('[data-testid="events-open"]');
    await wait(`document.querySelector('[data-testid="event-board"]').open`);
    const story = async (template: string) => {
      const ticket = `.event-ticket[data-event-template="${template}"]`;
      if (!(await evaluate<boolean>(`!!document.querySelector('${ticket}')`)))
        await click('[data-testid="events-history"]');
      await wait(`!!document.querySelector('${ticket}')`, 5_000);
      await click(ticket);
      await delay();
      const words = await text('[data-testid="event-story"]');
      checkText(template, words);
      return words;
    };
    const named = await story("reversal-generational-star");
    if (!named.includes(`Japan has ${star}`)) throw new Error(`The star's card reads: ${named}`);
    await screenshot("95-rival-star-reversal.png");
    const legend = await story("rival-legend-retired");
    if (!/has retired/.test(legend) || !/Player of the Year|MVP/.test(legend))
      throw new Error(`The legend's news reads: ${legend}`);
    await screenshot("95b-rival-legend.png");
    if (!/A tradition is born: the .+ Way\./.test(legend))
      throw new Error(`The legend's news names no tradition: ${legend}`);
    const cups = await evaluate<string | null>(
      `(() => { const t = [...document.querySelectorAll('.event-ticket[data-event-template^="rival-championship"]')][0]; return t?.dataset.eventTemplate ?? null; })()`,
    );
    if (!cups) throw new Error("No championship news in the journal");
    const cup = await story(cups);
    if (!/was the MVP/.test(cup)) throw new Error(`The championship reads: ${cup}`);
    await screenshot("95c-rival-championship.png");
    await click('[data-testid="events-close"]');

    // Rival traditions (GDD v1.50 topic 4): one goes with its league, one with its fans, and a
    // country's card says where a living one comes from.
    await load("rival-traditions.sfsave");
    await click('[data-testid="events-open"]');
    await wait(`document.querySelector('[data-testid="event-board"]').open`);
    const wentToo = await story("rival-league-collapsed");
    if (!/Gone with it: /.test(wentToo)) throw new Error(`The collapse reads: ${wentToo}`);
    await screenshot("96-rival-tradition-collapse.png");
    const lostOne = await story("rival-tradition-lost");
    if (!/loses a tradition: /.test(lostOne)) throw new Error(`The loss reads: ${lostOne}`);
    await screenshot("96b-rival-tradition-lost.png");
    await click('[data-testid="events-close"]');
    const keeper = await evaluate<string | null>(`(async () => {
      const menu = document.querySelector('[data-testid="market-picker"]');
      for (const option of [...menu.options].filter((o) => o.value)) {
        menu.value = option.value;
        menu.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((done) => setTimeout(done, 40));
        const here = [...document.querySelectorAll('[data-testid="rival-tradition"]')];
        if (here.length > 1 && here.some((t) => t.dataset.moment !== "start")) {
          here[0].scrollIntoView({ block: "center" });
          return here.map((t) => t.innerText).join(" / ");
        }
      }
      return null;
    })()`);
    if (!keeper || !/Since \d{4}: /.test(keeper))
      throw new Error(`No country card shows a tradition born in play: ${keeper}`);
    checkText("A country's rival traditions", keeper);
    await delay();
    await screenshot("97-rival-traditions-card.png");
    await click(".card-close");

    // The Almanac's Rival sports wing: it opens on the strongest rival, every sport has a page, and
    // the traditions just lost are on it with when and why.
    const WING = '[data-testid="almanac-rivals"]';
    const openWing = async () => {
      await click(".game-nav [data-view=almanac]");
      await wait(`!!document.querySelector('${WING}')`);
      await click('[data-testid="almanac-to-rivals"]');
      await delay();
      const top = await evaluate<number>(
        `document.querySelector('${WING}').getBoundingClientRect().top`,
      );
      if (top < 0 || top > 700) throw new Error(`The wing is at ${top} after the jump`);
    };
    const readWing = async (sport: string) => {
      await click(`${WING} button[data-sport="${sport}"]`);
      await wait(`document.querySelector('${WING}').dataset.sport === "${sport}"`);
      const page = await evaluate<{ text: string; stars: number; mvps: number; lost: number }>(
        `(() => { const wing = document.querySelector('${WING}'); const count = (id) => wing.querySelectorAll('[data-testid="rival-wing-' + id + '"] > li').length; return { text: wing.innerText, stars: count("stars"), mvps: count("mvps"), lost: count("lost") }; })()`,
      );
      checkText(`The ${sport} wing`, page.text);
      return page;
    };
    await click(".game-nav [data-view=almanac]");
    await delay();
    await screenshot("98g-almanac-top.png");
    await openWing();
    const opened = await evaluate<string>(`document.querySelector('${WING}').dataset.sport`);
    if (opened !== "soccer") throw new Error(`The Rival sports wing opens on ${opened}`);
    await noOverflow("The Rival sports wing");
    await screenshot("98-rival-wing.png");
    const sports = await evaluate<string[]>(
      `[...document.querySelectorAll('${WING} button[data-sport]')].map((b) => b.dataset.sport)`,
    );
    if (sports.length !== 8) throw new Error(`The wing's picker lists ${sports.length} sports`);
    let lostListed = 0;
    for (const sport of sports) {
      const page = await readWing(sport);
      lostListed += page.lost;
      const hasCup = sport !== "american-football" && sport !== "combat-sports";
      if (page.stars < 1) throw new Error(`The ${sport} wing shows no star`);
      if (hasCup !== page.mvps > 0)
        throw new Error(`The ${sport} wing lists ${page.mvps} championship MVPs`);
      if (!hasCup && !/no world championship/.test(page.text))
        throw new Error(`The ${sport} wing does not say it has no championship`);
    }
    if (lostListed < 2) throw new Error(`The wing lists ${lostListed} lost traditions`);
    await readWing("baseball");
    await screenshot("98b-rival-wing-baseball.png");
    await readWing("american-football");
    await screenshot("98c-rival-wing-no-championship.png");
    await readWing("soccer");
    win.setContentSize(720, 900);
    await delay(500);
    await click('[data-testid="almanac-to-rivals"]');
    await delay();
    await noOverflow("The Rival sports wing in a narrow window");
    await screenshot("98d-rival-wing-narrow.png");
    win.setContentSize(size[0] ?? 1280, size[1] ?? 800);
    await delay(400);
    await click(".game-nav [data-view=world]");
    // The troubled leagues, on the save that has three.
    await load("rival-leagues.sfsave");
    await openWing();
    const listed = await evaluate<string>(
      `document.querySelector('[data-testid="rival-wing-trouble"]')?.innerText ?? ""`,
    );
    if (!/Near-Collapse/i.test(listed) || !/Climbing back to Professional/.test(listed))
      throw new Error(`The wing's troubled leagues read: ${listed}`);
    await evaluate(
      `document.querySelector('[data-testid="rival-wing-leagues"]').scrollIntoView({ block: "center" })`,
    );
    await screenshot("98e-rival-wing-trouble.png");
    await click(".game-nav [data-view=world]");
    // The first day: no legend, no MVP, nothing lost.
    await load("campaign-start.sfsave");
    await openWing();
    const firstDay = await readWing("soccer");
    if (!/No legends yet/.test(firstDay.text) || !/named in 2026/.test(firstDay.text))
      throw new Error(`The first day's wing reads: ${firstDay.text}`);
    if (firstDay.lost > 0) throw new Error("A tradition is lost on the first day");
    await screenshot("98f-rival-wing-first-day.png");
    await click(".game-nav [data-view=world]");
    return {
      wing: { sports, lostListed, listed },
      traditions: { wentToo, lostOne, keeper },
      stars: { strip, japan, honored, legend, cup },
      summary,
      troubled: troubled.map((row) => row.text),
      cornered,
      rebuilding,
      facts,
      news,
    };
  } finally {
    Object.assign(prompts, original);
  }
}
