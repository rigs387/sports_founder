# Sport trends: review (GDD v1.47 topic 3 decision 3, build plan 2.38 step 1)

*Approved by the designer 2026-12-06 (build plan 2.38 step 1) and built into `content/` by `scripts/build-sport-trends.ts`.*
*Generated from `docs/data/sport-trends-data.yaml` and `content/`: edit the data file and rerun the script, never this file.*

## How to read it

- **Rate**: the annual growth of a sport's fan share in a region at the campaign's start (2026). +2% means the share grows 2% of itself a year. One rate moves casual and hardcore alike. No trends for "other sports" or the player's sport.
- **The fade**: every rate halves every 25 years (one half-life in config from step 4), so year *y* runs at rate × 0.5^(y/25). Over a whole campaign a trend acts like about 36 years at its starting rate, never more.
- **Regions** (decided 2026-12-06): one row per continent of `content/countries.yaml` for every sport; a country row overrides its continent where a source supports a distinct figure.
- **Sources**, in order: **survey** (repeated interest or participation surveys), **proxy** (attendance, TV audience or participation growth, named), **modeled on** (none used). A row with no evidence is 0, "no evidence of change"; a 0 with a source is a measured flat trend.
- Rates lie within config `trends` (−3% to +5%). Where a signal rose faster (seats in new arenas, league fan estimates from a small base) the row is damped and says so.

## World fans under the half-life

Today's figures are `content/countries.yaml` (2024 population held fixed, casual and hardcore fans together). The projection moves each country's shares by its row and nothing else: no rival competition, no player, no caps. It is the reference the `drift` experiment's world band (±25%) reads (step 4).

| Sport | Rows moving | Fans today | After 10 years | After 25 years | After 80 years | Change at 80 |
|---|---:|---:|---:|---:|---:|---:|
| Soccer | 5 | 3,425M | 3,533M | 3,706M | 4,133M | +20.7% |
| Cricket | 1 | 1,605M | 1,608M | 1,613M | 1,624M | +1.2% |
| Basketball | 4 | 1,203M | 1,250M | 1,312M | 1,435M | +19.3% |
| American football | 4 | 273M | 270M | 270M | 274M | +0.4% |
| Baseball | 3 | 320M | 312M | 307M | 310M | −3.3% |
| Ice hockey | 0 | 167M | 167M | 167M | 167M | 0 |
| Rugby | 5 | 144M | 149M | 157M | 176M | +22.1% |
| Combat sports | 1 | 731M | 740M | 751M | 768M | +5.0% |

For one row: +1% fades to ×1.38 after 80 years, +3% to ×2.64, +4% to ×3.63, −1% to ×0.72.

## The five largest rises and falls

By fans gained or lost after 80 years (a continent row counts only its countries without a row of their own).

**Rises** (17 rows rise in all)

| Sport | Region | Rate | Fans today | Change after 80 years |
|---|---|---:|---:|---:|
| Soccer | India | +3.0% | 319M | +522M |
| Soccer | United States | +4.0% | 112M | +295M |
| Basketball | Africa | +2.0% | 93M | +85M |
| Basketball | Europe | +1.5% | 135M | +84M |
| Basketball | Japan | +4.0% | 21M | +55M |

**Falls** (6 rows fall in all; not shown: Rugby in New Zealand −1.0%)

| Sport | Region | Rate | Fans today | Change after 80 years |
|---|---|---:|---:|---:|
| Soccer | China | −1.0% | 451M | −126M |
| Baseball | United States | −1.0% | 122M | −34M |
| American football | United States | −0.5% | 197M | −30M |
| Baseball | Japan | −1.0% | 67M | −19M |
| Rugby | England | −0.5% | 14M | −2M |

## Markets near the cap

Total hardcore (the eight rivals plus "other sports", the player not counted) after 80 years of trends alone, against `worldChecks.maxSportCulture` (0.75); within 0.05 of it: **United States (0.713)**; none passes it. The five largest rises in total hardcore:

| Market | Total hardcore today | After 80 years |
|---|---:|---:|
| Australia | 0.458 | 0.662 |
| South Korea | 0.301 | 0.497 |
| United States | 0.541 | 0.713 |
| Lithuania | 0.378 | 0.537 |
| Serbia | 0.404 | 0.500 |

## Rows

73 rows: 48 continent rows (4 moving) and 25 country overrides (19 moving). Sources: 17 survey, 12 proxy, 0 modeled, 44 with no evidence (rate 0).

## Calls made (approved as recommended, 2026-12-06)

1. **India's soccer row stays at +3%.** It carries most of soccer's world gain (522M of 708M after 80 years) on thin evidence (one YouGov claim of about 19% a year, so 3% is already a cap); it is the best-sourced rise in Asia.
2. **The damping stands.** Where the signal was seats sold or a league's own estimate, the rate is lower than the signal (US soccer 6% → 4%, Japan basketball 8% → 4%, KBO 5% → 3%, Mexico NFL 8% → 2%, Germany NFL 4% → 3%, Australia NRL 5% → 3%, India soccer 19% → 3%). No formula fits: too few surveys.
3. **The United States nears the cap** (total hardcore 0.541 → 0.713 on trends alone, against 0.75). The rates stay; step 4 measures it with rival competition, and if the cap binds, US soccer drops to +3%.
4. **The zeros stand for this step.** No source was found for West Indies cricket's decline, Taiwan's CPBL, Philippine or Chinese basketball, MMA in Asia, US rugby, the NFL in Brazil or the Pacific islands. A later time-boxed pass can add rows without changing the format.
5. **Canada's soccer and basketball rows (+1.5% each) stay**, read from one survey's split by age; Angus Reid's repeated poll keeps hockey flat.
6. **Japanese baseball stays at −1%**: the fan surveys outrank the record gates.
7. **US American football stays at −0.5%**: Gallup's August 2026 low was an off-season poll, but only 20% of 18–34s pick it.
8. **The half-life is 25 years**, going to config in step 4.
9. **The projection is a reference, not a forecast**: population held at 2024's, no interaction, no caps.

## By sport

### Soccer

| Region | Rate | Source | Years | Reason |
|---|---:|---|---|---|
| Africa | 0 | none | - | no evidence of change |
| Asia | 0 | none | - | no evidence of change |
| Europe | 0 | none | - | no evidence of change |
| North America | 0 | none | - | no evidence of change |
| Oceania | 0 | none | - | no evidence of change |
| South America | 0 | none | - | no evidence of change |
| ↳ United States | +4.0% | survey: Gallup favorite sport to watch (soccer 4% Jun 2013, 7% Dec 2017, 5% Dec 2023, 9% Aug 2026); proxy: MLS average attendance (record 23,234 in 2024) | 2013-2026 | the fastest riser in Gallup's trend (about 6% a year on the favorite share); damped because casual interest moves slower than a small favorite share |
| ↳ Canada | +1.5% | survey: Narrative Research 2024 favorite sport to watch (soccer 10% overall; Gen Z's first pick) | 2024 | younger Canadians pick soccer more than older ones: a generational shift read from one survey, not a series |
| ↳ China | −1.0% | proxy: Chinese Super League average attendance (23,300 in 2019, 21,251 in 2024) | 2019-2024 | clubs dissolved after the spending era ended (about -2% a year); 2026 attendance recovering, so damped |
| ↳ India | +3.0% | survey: YouGov SportsIndex (football's popularity up 137% since the Indian Super League began, 2019); proxy: ISL viewership (BARC, +51% in 2019-20) | 2014-2019 | a measured rise of about 19% a year from a small base, far above a trend that can run decades; capped at 3% |
| ↳ Australia | +2.0% | proxy: Football Australia participation reports (+12% in 2023, +11% in 2024, 1.9M participants) | 2022-2024 | the most played team sport, lifted by the 2023 Women's World Cup; participation over a short window, so damped |
| ↳ Japan | 0 | survey: Nielsen Sports Japan fan report 2023 (soccer tops baseball for local viewers); Mitsubishi UFJ Research and Macromill (J.League fans fell in 2022) | 2021-2023 | flat: the signals point both ways |

### Cricket

| Region | Rate | Source | Years | Reason |
|---|---:|---|---|---|
| Africa | 0 | none | - | no evidence of change |
| Asia | 0 | none | - | no evidence of change |
| Europe | 0 | none | - | no evidence of change |
| North America | 0 | none | - | no evidence of change |
| Oceania | 0 | none | - | no evidence of change |
| South America | 0 | none | - | no evidence of change |
| ↳ United States | +3.0% | proxy: Major League Cricket (from 2023, sold-out first season) and Minor League Cricket growth; co-host of the 2024 T20 World Cup | 2023-2025 | diaspora-led growth from a tiny base; Gallup does not register cricket and about 10% know MLC, so the rate is a judgment |

### Basketball

| Region | Rate | Source | Years | Reason |
|---|---:|---|---|---|
| Africa | +2.0% | proxy: NBA Africa live telecast viewership (+41% in 2023-24); Basketball Africa League attendance records (league from 2021) | 2021-2025 | a new league and a new push; league-reported over a short window, so damped |
| Asia | 0 | none | - | no evidence of change |
| Europe | +1.5% | proxy: EuroLeague regular-season average attendance (8,748 in 2022-23, 10,589 in 2024-25; four record seasons running) | 2021-2025 | steady arena growth, partly recovery after the pandemic, so damped |
| North America | 0 | none | - | no evidence of change |
| Oceania | 0 | none | - | no evidence of change |
| South America | 0 | none | - | no evidence of change |
| ↳ United States | 0 | survey: Gallup favorite sport to watch (basketball 12% Jun 2013, 11% Dec 2017, 9% Dec 2023, 11% Aug 2026) | 2013-2026 | flat: no clear direction |
| ↳ Canada | +1.5% | survey: Narrative Research 2024 favorite sport to watch (basketball 8% overall; 17% of Gen Z and Millennials, 2% of Boomers) | 2024 | a generational shift read from one survey, not a series |
| ↳ Japan | +4.0% | proxy: B.League total attendance (5.48M in 2025-26, more than twice the first season's, 2016-17) | 2016-2026 | attendance grew about 8% a year, helped by new arenas; fans grow slower than seats sold, so halved |

### American football

| Region | Rate | Source | Years | Reason |
|---|---:|---|---|---|
| Africa | 0 | none | - | no evidence of change |
| Asia | 0 | none | - | no evidence of change |
| Europe | 0 | none | - | no evidence of change |
| North America | 0 | none | - | no evidence of change |
| Oceania | 0 | none | - | no evidence of change |
| South America | 0 | none | - | no evidence of change |
| ↳ United States | −0.5% | survey: Gallup favorite sport to watch (football 37% Dec 2004, 37% Dec 2017, 41% Dec 2023, 31% Aug 2026) | 2004-2026 | level for two decades, then the lowest since 2001 (an off-season poll: 32% outside the season, 38% in it) and only 20% of 18-34s; a slight decline |
| ↳ Germany | +3.0% | survey: S&P Global 2024 (9% of internet adults engage with NFL games); proxy: NFL estimates (about 3.3M avid in 2022, 3.6M in 2024) and the Super Bowl LVIII audience (+13%) | 2022-2024 | the NFL's leading growth market in Europe (about 4% a year); a short window, so damped |
| ↳ England | +2.0% | survey: S&P Global 2024 (7% engage with NFL games); proxy: the Super Bowl LVIII UK audience (+18% in 2024) | 2023-2024 | growing behind Germany; one year's audience, so a small rate |
| ↳ Mexico | +2.0% | proxy: NFL fan estimates (about 10M in the mid-2000s, about 40M in 2024) | 2006-2024 | league estimates that disagree year to year (48M in 2022, 39.5M in 2024); the implied 8% a year is far above a trend that can run decades, so capped |

### Baseball

| Region | Rate | Source | Years | Reason |
|---|---:|---|---|---|
| Africa | 0 | none | - | no evidence of change |
| Asia | 0 | none | - | no evidence of change |
| Europe | 0 | none | - | no evidence of change |
| North America | 0 | none | - | no evidence of change |
| Oceania | 0 | none | - | no evidence of change |
| South America | 0 | none | - | no evidence of change |
| ↳ United States | −1.0% | survey: Gallup favorite sport to watch (baseball 14% Jun 2013, 9% Dec 2017, 10% Dec 2023, 10% Aug 2026; about 12% on average since the mid-1990s) | 2013-2026 | a long slow slide, now level near 10% |
| ↳ Japan | −1.0% | survey: Mitsubishi UFJ Research and Macromill pro baseball fan estimates (20.99M in 2022, down 1.79M); SSF participation (6.3% in 2021, the lowest measured); proxy: NPB attendance (24.2M in 2015, 27.0M in 2025) | 2015-2025 | the fan base thins while gates set records; the surveys outrank the gates |
| ↳ South Korea | +3.0% | proxy: KBO regular-season attendance (7.36M in 2015, 12.31M in 2025) | 2015-2025 | about 5% a year, most of it the 2024-25 boom; fans grow slower than gates, so damped |

### Ice hockey

| Region | Rate | Source | Years | Reason |
|---|---:|---|---|---|
| Africa | 0 | none | - | no evidence of change |
| Asia | 0 | none | - | no evidence of change |
| Europe | 0 | none | - | no evidence of change |
| North America | 0 | none | - | no evidence of change |
| Oceania | 0 | none | - | no evidence of change |
| South America | 0 | none | - | no evidence of change |
| ↳ United States | 0 | survey: Gallup favorite sport to watch (hockey 4% in Dec 2004, Dec 2017, Dec 2023 and Aug 2026); proxy: NHL attendance (record 22.56M in 2023-24) | 2004-2026 | flat: the record gates come from new teams, not a larger share |
| ↳ Canada | 0 | survey: Angus Reid Institute 2025 (hockey part of the national identity for nine in 10, unchanged from 2015); Narrative Research 2024 (Gen Z 13%, Gen X 25%) | 2015-2025 | flat on the repeated poll |

### Rugby

| Region | Rate | Source | Years | Reason |
|---|---:|---|---|---|
| Africa | 0 | none | - | no evidence of change |
| Asia | 0 | none | - | no evidence of change |
| Europe | 0 | none | - | no evidence of change |
| North America | 0 | none | - | no evidence of change |
| Oceania | 0 | none | - | no evidence of change |
| South America | +4.0% | survey: Nielsen rugby fan research for World Rugby (South American followers 32.8M, up more than 30% since 2013) | 2013-2019 | growth led by Chile, Brazil and Colombia, about 4.5% a year |
| ↳ Argentina | 0 | survey: Nielsen rugby fan research for World Rugby (South American followers up more than 30% since 2013) | 2013-2019 | flat: the growth was named in Chile, Brazil and Colombia, not the mature Argentine base |
| ↳ Japan | +2.0% | proxy: Japan Rugby League One attendance (750,000 in 2022-23, over 1M in 2023-24); new fans after the 2015 and 2019 World Cups (Japanese Journal of Sport Management) | 2019-2024 | growth after the home World Cup, with a dip reported in 2025-26, so damped |
| ↳ England | −0.5% | proxy: RFU adult male participation decline (acknowledged 2020-2022; competitions restructured for 2022-23) | 2019-2023 | no published series, and minis, juniors and the women's game are reported thriving; a slight fall |
| ↳ New Zealand | −1.0% | proxy: NZ Rugby registered players (about 150,000 in 2016, 155,568 in 2024) against population (4.7M to 5.3M); clubs down from up to 700 to about 450 | 2016-2024 | players per head fell about 1% a year |
| ↳ Australia | +3.0% | survey: Roy Morgan NRL supporters (25.9% of Australians 14+ in 2019, 33.1% in 2024) | 2019-2024 | rugby league's supporter share rose about 5% a year; rugby union's decline in Australia is unmeasured, so damped |

### Combat sports

| Region | Rate | Source | Years | Reason |
|---|---:|---|---|---|
| Africa | 0 | none | - | no evidence of change |
| Asia | 0 | none | - | no evidence of change |
| Europe | +1.0% | proxy: Nielsen UFC audience growth in Russia, Spain and Poland (2014-2016, reported by MMAHive) | 2014-2016 | MMA growing in Eastern and Southern Europe; a secondary source over a short, old window, so a small rate |
| North America | 0 | none | - | no evidence of change |
| Oceania | 0 | none | - | no evidence of change |
| South America | 0 | none | - | no evidence of change |
| ↳ United States | 0 | survey: Scarborough avid fans (boxing 16M, MMA 11M, 2013); UMass Lowell 2017 (38% like boxing, MMA or both); Statista May 2023 (14% avid combat sports fans) | 2013-2023 | flat: MMA's rise and boxing's aging audience roughly offset, with no repeated measure of both |

## Sources checked in the research session

- [Gallup, football retains dominant position (Dec 2023 trend table)](https://news.gallup.com/poll/610046/football-retains-dominant-position-favorite-sports.aspx)
- [Gallup, football top sport, soccer inching up (Aug 2026)](https://news.gallup.com/poll/714281/football-top-sport-soccer-inching.aspx)
- [MLS, all-time record for regular-season attendance (2024)](https://www.mlssoccer.com/news/major-league-soccer-sets-all-time-record-for-regular-season-attendance)
- [Korea JoongAng Daily, KBO single-season attendance record (2025)](https://www.koreajoongangdaily.com/sports/kbo-smashes-singleseason-attendance-record-out-of-the-park/12905614)
- [WBSC, pro baseball attendance 2015 (KBO 7.36M, NPB 24.2M)](https://www.wbsc.org/news/pro-baseball-leagues-open-2016-seasons-worldwide-approx-150-million-fans-expected)
- [NPB, record Central and Pacific League attendance (2025)](https://npb.jp/news/detail/20251001_02.html)
- [Jiji, pro baseball fans down 1.79 million (Mitsubishi UFJ Research and Macromill, 2022)](https://sp.m.jiji.com/english/show/22760)
- [Nielsen Sports, Japan fan insight report (2023)](https://www.nielsen.com/news-center/2023/nielsen-sports-releases-fan-insight-report-profiling-japans-xx-sport-fans)
- [B.League, season report 2024-25](https://www.bleague.jp/files/user/SEASON%20REPORT2024-25_fix.pdf)
- [Tenngrand, B.League attendance 2025-26](https://tenngrand.com/b-league-basketball-how-japan-built-one-of-asias-most-ambitious-domestic-competitions/)
- [EuroLeague, regular-season attendance reaches new highs (2023-24)](https://www.euroleaguebasketball.net/euroleague/news/euroleague-regular-season-attendance-reaches-new-highs)
- [EuroLeague, regular-season attendance sets new record (2024-25)](https://www.euroleaguebasketball.net/news/euroleague-regular-season-attendance-sets-new-record)
- [NBA Africa, increased viewership in Africa (2023-24)](https://africa.nba.com/media/increased-viewership-in-africa-during-2023-24-season)
- [China Daily, Chinese Super League attendance (2024)](https://www.chinadaily.com.cn/a/202502/04/WS67a16f4ca310a2ab06eaa0aa_2.html)
- [DT Next, YouGov study of the Indian Super League (2019)](https://www.dtnext.in/news/sports/isl-revolutionises-how-india-perceives-football-says-study)
- [Outlook India, ISL 2019-20 viewership +51%](https://www.outlookindia.com/sports/sports-news-isl-2019-20-viewership-records-a-51-per-cent-growth-news-349793)
- [Football Australia, record participation in 2024](https://footballaustralia.com.au/news/record-participation-numbers-2024-reflect-growth-australian-football)
- [Axios, Major League Cricket's debut (2023)](https://axios.com/2023/07/28/cricket-major-league-us-mlc)
- [S&P Global, NFL fans profiled (2024)](https://www.spglobal.com/market-intelligence/en/news-insights/research/nfl-football-fans-profiled)
- [The Local, the NFL's fans in Germany (2023)](https://www.thelocal.de/20231113/18-million-fans-why-is-the-nfl-so-popular-in-germany)
- [Philadelphia Inquirer, Germany passes the UK in avid NFL fans (2023)](https://www.inquirer.com/eagles/eagles-fans-germany-nfl-international-20230914)
- [Sports Illustrated, the NFL in Mexico](https://www.si.com/nfl/mexico-city-nfl-most-untapped-international-market-digital-cover)
- [NPR, Latino fans and the NFL (2024)](https://www.npr.org/2024/12/21/g-s1-38443/latinos-growing-fanbase-nfl)
- [CTV News, Narrative Research 2024 sport to watch in Canada](https://ctvnews.ca/sports/canada-s-favourite-sport-to-watch-is-hockey-survey-shows-1.6859143)
- [Angus Reid Institute, NHL playoffs and national unity (2025)](https://angusreid.org/nhl-playoffs-canadian-unity-2025/)
- [Front Office Sports, NHL record growth (2023-24)](https://frontofficesports.com/nhl-seeing-record-growth-but-bettman-taps-brakes-on-expansion/)
- [Roy Morgan, NRL supporters (June 2019)](https://www.roymorgan.com/findings/8128-nrl-supporters-june-2019-201909130701)
- [Roy Morgan, NRL supporters (June 2024)](https://www.roymorgan.com/findings/9681-nrl-supporters-june-2024)
- [NZ Herald, community rugby registrations (2024)](https://nzherald.co.nz/nz/community-rugby-sees-increase-in-diversity-with-record-number-of-female-players/DB64KTXWBJHE7ECQOO7WAWMENA)
- [NZ Rugby, Future of Rugby Clubs final report](https://nzrugby.co.nz/assets/Future-of-Rugby-Clubs-Final-Report.pdf)
- [England Rugby, adult male competitions from 2022-23](https://englandrugby.com/follow/news-and-media/adult-male-future-competitions-structure-from-season-202223)
- [AP via ClickOnDetroit, Japan's top rugby competition grows (2024)](https://www.clickondetroit.com/sports/2024/05/16/japans-top-rugby-competition-bucks-trends-continues-to-grow-as-the-game-faces-headwinds-elsewhere/)
- [World Rugby, South America membership and growth](https://www.world.rugby/organisation/membership/south-america)
- [MMAHive, the UFC's growth markets (Nielsen 2014-2016)](https://www.mmahive.com/?p=4537)
- [UMass Lowell, MMA and boxing poll (2017)](https://www.uml.edu/research/public-opinion/polls/2017/mma.aspx)
- [MMAPayout, Scarborough boxing and UFC avid fans (2013)](https://mmapayout.com/2013/05/11/survey-shows-popularity-of-boxing-and-ufc)
- [Statista, interest in combat sports in the US (May 2023)](https://www.statista.com/statistics/1122538/ufc-interest-gender/)

Figures were read from these pages' reporting in the research session (2026-12-06); the damped rates are judgment read against them, not a computed ratio.
