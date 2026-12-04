# Rival fan data: review (GDD v1.45 topics 2 and 6)

*Approved by the designer 2026-12-04 (tech plan 2.36 step 3) and built into `content/` by `scripts/build-rival-fans.ts`.*
*Generated from `docs/data/rival-fans-data.yaml` and `content/`: edit the data file and rerun the script, never this file.*

## How to read it

- Shares are of a market's population. Hardcore is exclusive (a person is hardcore about one sport); casual is not.
  Read as for soccer and cricket: "very interested, and it is their sport" → hardcore, the rest of "interested" → casual.
- A sport is listed in a market only where its casual share is at least `rivalFans.minCasualShare` (1%). Variants count
  toward the sport (rugby league and sevens, Canadian football, softball, 3x3; boxing, MMA, wrestling and martial arts).
- Sources, in order: **survey** (a published sports-interest survey), **proxy** (an estimate naming its signal), **neighbor**
  (`modeled on X`). Basketball and combat sports reach nearly every market, so markets with no figure of their own copy
  their nearest listed neighbor (marked *neighbor fill*); a stronghold above the sport's `fillMaxCasual` is never copied.
- New "other sports" share = the share before − the six sports' hardcore, never below its floor (`residualOtherShare`).

## Calls made (approved 2026-12-04)

1. **How deep the surveys go.** Only the big markets rest on surveys, checked in the research session: Gallup's US
   favorite-sport polls (Dec 2023, Aug 2026), Narrative Research's 2024 Canada poll, YouGov Japan 2026, S&P Global's 2026
   Korea figures, YouGov's Global Fan Profiles (31% of Filipinos avid NBA fans), Nielsen Sports 2017 Mexico (12% American
   football fans), S&P Global Kagan 2023 NFL engagement (Germany 9%, UK 7%), Roy Morgan's 2024 NRL and AFL figures, Nielsen's
   2019 rugby fan nations and a 2015 Lithuanian poll (about 41%). Turning those headline numbers into casual and hardcore
   takes judgment, as it did for soccer and cricket. **Proxy figures are judgment read against the surveyed markets,
   not a computed ratio**: there aren't enough surveys to fit one. They are starting points; the sweep (step 7) measures
   what they do.
2. **The continent floor never raises a share.** Where the share before was already below the continental floor
   (Bangladesh 0.02 against Asia's 0.03), it stays as it was: the floor stops the subtraction going lower, it does not
   add fans. The country floors (a researched figure for a sport that stays in "other") work the same way and bind in
   Ireland (Gaelic games) and Australia (Australian rules).
3. **US total hardcore.** Gallup's favorite-sport shares for these six plus soccer come to about two thirds of Americans; the six sports' US hardcore is 0.381 (American football 0.2), so the US total goes from 0.425 to 0.541. Hardcore is people for whom it is *the* sport, so it stays under the favorite shares.
4. **Combat sports and basketball fill nearly every market** (neighbor fill): small, thin figures for markets nobody
   measures, rather than gaps a neighbor obviously shares.
5. **Not included:** pesäpallo (Finland) stays in "other", as do pro wrestling, field hockey and Australian rules. China is
   below the floor for American football and baseball, and the Philippines for baseball/softball.
6. **Hand-written `modeled on` rows that are scaled** ("US territory, scaled down"), not straight copies, are sourced "modeled on X, scaled": 85 of them (US Virgin Islands (Basketball), Slovakia (Basketball), Belarus (Basketball), Scotland (Basketball), Wales (Basketball), Northern Ireland (Basketball), Norway (Basketball), Denmark (Basketball), ...). The neighbor fill always copies exactly.
7. **Rugby's world championship** (for step 4): the 2027 men's World Cup runs 1 October to 13 November 2027, in quarter 4,
   as the GDD has it.

## Totals

| Sport | Markets | Survey | Proxy | Neighbor | Below floor (dropped) | Casual fans | Hardcore fans |
|---|---:|---:|---:|---:|---:|---:|---:|
| Basketball | 213 | 4 | 101 | 108 | 0 | 1014M | 188M |
| American football | 59 | 5 | 20 | 34 | 1 | 196M | 76M |
| Baseball | 32 | 4 | 26 | 2 | 2 | 255M | 65M |
| Ice hockey | 30 | 2 | 25 | 3 | 0 | 130M | 37M |
| Rugby | 62 | 11 | 40 | 11 | 0 | 115M | 28M |
| Combat sports | 213 | 1 | 84 | 128 | 0 | 655M | 77M |

For scale: soccer has 213 markets and cricket 108.

## Markets near the cap

`worldChecks.maxSportCulture` is 0.75; markets within 0.05 of it are flagged. **None is within 0.05.** The ten highest totals after the change:

| Market | Total hardcore before | After | Soccer + cricket | Six sports | Other (new) |
|---|---:|---:|---:|---:|---:|
| New Zealand | 0.5 | 0.564 | 0.2 | 0.294 | 0.07 |
| United States | 0.425 | 0.541 | 0.085 | 0.381 | 0.075 |
| Fiji | 0.42 | 0.519 | 0.14 | 0.309 | 0.07 |
| Papua New Guinea | 0.42 | 0.497 | 0.12 | 0.307 | 0.07 |
| Samoa | 0.38 | 0.496 | 0.06 | 0.366 | 0.07 |
| Tonga | 0.37 | 0.482 | 0.05 | 0.362 | 0.07 |
| Canada | 0.36 | 0.478 | 0.08 | 0.323 | 0.075 |
| Wales | 0.38 | 0.478 | 0.23 | 0.198 | 0.05 |
| Australia | 0.44 | 0.458 | 0.22 | 0.118 | 0.12 |
| England | 0.42 | 0.427 | 0.3 | 0.077 | 0.05 |

**Research above the share before** (topic 6: the research wins, total hardcore rises): 13 markets: Greece (six 0.153 > before 0.14), Latvia (six 0.205 > before 0.2), Lithuania (six 0.258 > before 0.25), Serbia (six 0.154 > before 0.14), Wales (six 0.198 > before 0.15), Philippines (six 0.251 > before 0.25), Canada (six 0.323 > before 0.28), Mexico (six 0.11 > before 0.1), United States (six 0.381 > before 0.34), Fiji (six 0.309 > before 0.28), Papua New Guinea (six 0.307 > before 0.3), Samoa (six 0.366 > before 0.32), Tonga (six 0.362 > before 0.32).

## Basketball

### Spot checks

| Market | Casual | Hardcore | Source | Reason | Other: before → new |
|---|---:|---:|---|---|---|
| United States | 33% | 7% | survey: Gallup favorite sport to watch (basketball 9% Dec 2023, 11% Aug 2026) | second favorite sport to watch; hardcore near its favorite-sport share | 0.34 → 0.075 (floor) |
| China | 30% | 6% | proxy: CBA attendance and NBA viewership (the NBA's largest market abroad) | the most played team sport; NBA and CBA audiences in the hundreds of millions | 0.16 → 0.095 |
| Philippines | 55% | 22% | survey: YouGov Global Fan Profiles (31% avid NBA fans, highest of 51 countries); Rakuten Insight 2017 (about 3 in 4 fans) | the national sport; avid share highest in the world | 0.25 → 0.03 (floor) |
| Lithuania | 45% | 25% | survey: 2015 national research (about 41% priority interest); TNS TV ratings (EuroBasket final 27.5%) | basketball is the country's first sport | 0.25 → 0.05 (floor) |
| Serbia | 42% | 15% | proxy: national-team standing and EuroLeague attendance per head (Partizan, Crvena zvezda) | second sport to soccer and close to it | 0.14 → 0.05 (floor) |
| Spain | 30% | 6% | proxy: ACB attendance per head and national-team standing | clear second sport; EuroLeague clubs at Real Madrid and Barcelona | 0.12 → 0.052 |
| Greece | 40% | 15% | proxy: EuroLeague attendance per head (Panathinaikos, Olympiacos) and national-team standing | second sport to soccer and close to it | 0.14 → 0.05 (floor) |
| Turkey | 30% | 6% | proxy: EuroLeague attendance (Fenerbahce, Anadolu Efes) and TV audiences | clear second sport | 0.12 → 0.05 |
| Argentina | 25% | 5% | proxy: national-team standing (2004 Olympic gold) and Liga Nacional attendance | second team sport behind soccer | 0.14 → 0.065 |
| Australia | 22% | 3% | proxy: NBL attendance per head (record seasons since 2020) and participation | big participation sport; hardcore thin behind AFL, NRL and cricket | 0.22 → 0.12 (floor) |

### Every listed market

| Market | Casual | Hardcore | Source | Reason |
|---|---:|---:|---|---|
| China | 30% | 6% | proxy: CBA attendance and NBA viewership (the NBA's largest market abroad) | the most played team sport; NBA and CBA audiences in the hundreds of millions |
| United States | 33% | 7% | survey: Gallup favorite sport to watch (basketball 9% Dec 2023, 11% Aug 2026) | second favorite sport to watch; hardcore near its favorite-sport share |
| Philippines | 55% | 22% | survey: YouGov Global Fan Profiles (31% avid NBA fans, highest of 51 countries); Rakuten Insight 2017 (about 3 in 4 fans) | the national sport; avid share highest in the world |
| India | 3% | 0.20% | proxy: NBA viewership and participation | minor sport; 3% of India is still 40M people |
| Turkey | 30% | 6% | proxy: EuroLeague attendance (Fenerbahce, Anadolu Efes) and TV audiences | clear second sport |
| Brazil | 10% | 1% | proxy: NBA viewership (one of the NBA's largest international audiences) and NBB attendance | second-tier sport behind soccer and volleyball |
| Nigeria | 8% | 0.80% | proxy: national-team standing and NBA viewership | behind soccer |
| Japan | 15% | 2% | proxy: B.League attendance (record seasons) | growing fast behind baseball and soccer |
| Indonesia | 6% | 0.50% | proxy: IBL attendance and NBA viewership | minor sport |
| Spain | 30% | 6% | proxy: ACB attendance per head and national-team standing | clear second sport; EuroLeague clubs at Real Madrid and Barcelona |
| Russia | 10% | 1.5% | proxy: VTB League attendance | behind soccer and ice hockey |
| Mexico | 10% | 1% | proxy: NBA viewership and LNBP attendance | a secondary sport behind soccer, American football, baseball and boxing |
| France | 18% | 3% | proxy: LNB attendance and NBA viewership | rising with its NBA stars; behind soccer and rugby |
| Argentina | 25% | 5% | proxy: national-team standing (2004 Olympic gold) and Liga Nacional attendance | second team sport behind soccer |
| Italy | 18% | 3% | proxy: Serie A basket attendance and TV audiences | second team sport behind soccer, level with volleyball |
| Canada | 25% | 4% | survey: Narrative Research 2024 favorite sport to watch (basketball 8%) | third favorite sport to watch |
| Germany | 10% | 1% | proxy: BBL attendance and national-team standing (2023 world champion) | behind soccer, handball and winter sports |
| Angola | 20% | 4% | proxy: national-team standing (11 African titles) and league attendance | second sport to soccer |
| Egypt | 6% | 0.60% | proxy: national-team standing and league attendance | behind soccer |
| South Korea | 12% | 1.5% | proxy: KBL attendance and TV audiences | third behind soccer and baseball |
| Australia | 22% | 3% | proxy: NBL attendance per head (record seasons since 2020) and participation | big participation sport; hardcore thin behind AFL, NRL and cricket |
| Chinese Taipei | 25% | 5% | proxy: P. League+ and T1 attendance per head | second sport to baseball |
| Venezuela | 18% | 2% | proxy: SPB league attendance and national-team standing (2015 Americas champion) | third sport behind baseball and soccer |
| DR Congo | 4% | 0.40% | proxy: NBA players born there | minor |
| Greece | 40% | 15% | proxy: EuroLeague attendance per head (Panathinaikos, Olympiacos) and national-team standing | second sport to soccer and close to it |
| Ethiopia | 3% | 0.30% | modeled on kenya | neighbor fill: no survey or proxy found |
| Iran | 4% | 0.40% | proxy: national-team standing (Asian champion three times) | minor behind soccer, wrestling and volleyball |
| Thailand | 5% | 0.40% | proxy: national league attendance | minor sport |
| Bangladesh | 2% | 0.20% | modeled on myanmar | neighbor fill: no survey or proxy found |
| Tanzania | 5% | 0.50% | modeled on mozambique | neighbor fill: no survey or proxy found |
| Vietnam | 3% | 0.20% | proxy: VBA attendance | minor sport |
| Sudan | 6% | 0.60% | modeled on egypt | neighbor fill: no survey or proxy found |
| Israel | 30% | 8% | proxy: EuroLeague attendance (Maccabi Tel Aviv) and TV audiences | second sport to soccer and close to it |
| England | 5% | 0.50% | proxy: NBA viewership and BBL attendance | minor spectator sport, big participation |
| Dominican Republic | 25% | 4% | proxy: national-team standing and LNB attendance | second sport to baseball |
| Algeria | 6% | 0.60% | modeled on tunisia | neighbor fill: no survey or proxy found |
| Serbia | 42% | 15% | proxy: national-team standing and EuroLeague attendance per head (Partizan, Crvena zvezda) | second sport to soccer and close to it |
| South Africa | 4% | 0.40% | proxy: participation | minor sport |
| Pakistan | 1% | 0.10% | proxy: participation | minor |
| Iraq | 5% | 0.50% | modeled on syria | neighbor fill: no survey or proxy found |
| Ukraine | 6% | 0.60% | proxy: national league participation | minor sport |
| Poland | 6% | 0.60% | proxy: national league attendance | behind soccer, volleyball and ski jumping |
| Niger | 8% | 0.80% | modeled on nigeria | neighbor fill: no survey or proxy found |
| Malaysia | 6% | 0.50% | modeled on indonesia | minor sport |
| Colombia | 4% | 0.40% | proxy: national league attendance | minor sport |
| Senegal | 10% | 1% | proxy: national-team standing and NBA Academy Africa | behind soccer and wrestling |
| Guatemala | 10% | 1% | modeled on mexico | neighbor fill: no survey or proxy found |
| Lebanon | 30% | 8% | proxy: national-team standing and league attendance | level with soccer as the national sport |
| Mozambique | 5% | 0.50% | proxy: national-team standing | behind soccer |
| Peru | 5% | 0.50% | modeled on chile | neighbor fill: no survey or proxy found |
| Kenya | 3% | 0.30% | proxy: participation | minor |
| Madagascar | 5% | 0.50% | modeled on mozambique | neighbor fill: no survey or proxy found |
| Morocco | 4% | 0.40% | modeled on tunisia, scaled | smaller following |
| Uganda | 3% | 0.30% | proxy: participation | minor |
| Guinea | 10% | 1% | modeled on senegal | neighbor fill: no survey or proxy found |
| Cameroon | 5% | 0.50% | proxy: NBA players born there | minor |
| North Korea | 5% | 0.50% | proxy: participation | promoted at home; no data |
| Lithuania | 45% | 25% | survey: 2015 national research (about 41% priority interest); TNS TV ratings (EuroBasket final 27.5%) | basketball is the country's first sport |
| Ivory Coast | 4% | 0.40% | proxy: participation | minor |
| Syria | 5% | 0.50% | modeled on lebanon, scaled | much smaller following |
| Mali | 5% | 0.50% | proxy: women's national-team standing | minor |
| Yemen | 3% | 0.30% | modeled on saudi-arabia | neighbor fill: no survey or proxy found |
| Benin | 8% | 0.80% | modeled on nigeria | neighbor fill: no survey or proxy found |
| Puerto Rico | 35% | 10% | proxy: BSN attendance per head and national-team standing | level with baseball as the island's sport |
| Myanmar | 2% | 0.20% | modeled on vietnam, scaled | minor |
| Malawi | 5% | 0.50% | modeled on mozambique | neighbor fill: no survey or proxy found |
| Honduras | 10% | 1% | modeled on guatemala | neighbor fill (via Mexico) |
| Zambia | 5% | 0.50% | modeled on mozambique | neighbor fill: no survey or proxy found |
| Saudi Arabia | 3% | 0.30% | proxy: participation | minor |
| Ghana | 3% | 0.30% | proxy: participation | minor |
| Kazakhstan | 5% | 0.50% | modeled on russia, scaled | smaller league |
| Chad | 5% | 0.50% | modeled on cameroon | neighbor fill: no survey or proxy found |
| Chile | 5% | 0.50% | proxy: national league participation | minor sport |
| Croatia | 25% | 5% | proxy: national-team standing and ABA League attendance | second sport to soccer |
| New Zealand | 18% | 3% | proxy: NBL attendance (New Zealand Breakers) and participation | a big participation sport behind rugby and cricket |
| Jordan | 8% | 1% | proxy: national-team standing (2019 and 2023 World Cups) | second team sport |
| Cuba | 8% | 0.50% | proxy: national league participation | far behind baseball and boxing |
| Czechia | 8% | 0.80% | proxy: national league attendance | behind soccer and ice hockey |
| Bosnia and Herzegovina | 25% | 5% | modeled on croatia | same Yugoslav basketball culture |
| Romania | 4% | 0.40% | proxy: national league attendance | minor sport |
| Hong Kong | 10% | 1% | modeled on china, scaled | smaller audience |
| Tunisia | 6% | 0.60% | proxy: national-team standing (African champion 2011, 2017, 2021) | behind soccer and handball |
| Ecuador | 4% | 0.40% | modeled on colombia | neighbor fill: no survey or proxy found |
| Netherlands | 4% | 0.40% | proxy: national league attendance | minor sport |
| Rwanda | 5% | 0.50% | proxy: Basketball Africa League host attendance | growing second sport |
| Belgium | 6% | 0.60% | proxy: national league attendance | minor sport |
| Burkina Faso | 3% | 0.30% | modeled on ghana | neighbor fill: no survey or proxy found |
| Mongolia | 20% | 4% | proxy: 3x3 national-team standing and participation | 3x3 is a national craze |
| Uruguay | 20% | 3% | proxy: Liga Uruguaya attendance per head | the clear second sport |
| Zimbabwe | 4% | 0.40% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Sri Lanka | 3% | 0.20% | modeled on india | neighbor fill: no survey or proxy found |
| Slovenia | 30% | 8% | proxy: national-team standing (2017 European champion) and NBA star following | a leading sport |
| El Salvador | 10% | 1% | modeled on guatemala | neighbor fill (via Mexico) |
| Bolivia | 5% | 0.50% | modeled on chile | neighbor fill: no survey or proxy found |
| Singapore | 10% | 1% | proxy: NBA viewership per head | minor sport, big participation |
| Nepal | 2% | 0.20% | proxy: participation | minor |
| Somalia | 3% | 0.30% | modeled on kenya | neighbor fill: no survey or proxy found |
| Finland | 10% | 1% | proxy: national-team standing and Korisliiga attendance | behind ice hockey and soccer |
| Burundi | 4% | 0.40% | modeled on dr-congo | neighbor fill: no survey or proxy found |
| Latvia | 30% | 8% | proxy: national-team standing (2023 World Cup fifth) and TV audiences | second sport alongside ice hockey |
| Portugal | 5% | 0.50% | proxy: national league attendance | minor sport |
| Sweden | 5% | 0.50% | proxy: national league attendance | minor sport |
| Mauritania | 10% | 1% | modeled on senegal | neighbor fill: no survey or proxy found |
| Hungary | 5% | 0.50% | proxy: national league attendance | behind soccer, water polo and handball |
| South Sudan | 4% | 0.40% | modeled on dr-congo | neighbor fill: no survey or proxy found |
| Georgia | 12% | 2% | proxy: national-team standing (EuroBasket co-host 2022) | second team sport alongside rugby |
| Belarus | 5% | 0.50% | modeled on russia, scaled | smaller league |
| Panama | 10% | 1% | proxy: national league attendance | behind baseball, soccer and boxing |
| Switzerland | 5% | 0.50% | proxy: national league attendance | minor sport |
| Libya | 6% | 0.60% | modeled on tunisia | neighbor fill: no survey or proxy found |
| United Arab Emirates | 4% | 0.40% | proxy: participation | minor |
| Afghanistan | 1% | 0.10% | modeled on pakistan | minor |
| Bulgaria | 6% | 0.60% | proxy: national league attendance | minor sport |
| Austria | 4% | 0.40% | modeled on switzerland, scaled | minor sport |
| North Macedonia | 20% | 4% | proxy: national league attendance per head | second sport alongside handball |
| Uzbekistan | 1% | 0.10% | modeled on afghanistan | neighbor fill: no survey or proxy found |
| Haiti | 3% | 0.30% | proxy: participation | minor; not Dominican basketball |
| Cambodia | 2% | 0.20% | modeled on laos | neighbor fill: no survey or proxy found |
| Sierra Leone | 4% | 0.40% | modeled on liberia | neighbor fill (via Ivory Coast) |
| Estonia | 25% | 6% | proxy: national league attendance per head | a leading team sport |
| Papua New Guinea | 3% | 0.30% | proxy: participation | minor |
| Azerbaijan | 3% | 0.30% | proxy: participation | minor |
| Paraguay | 4% | 0.40% | proxy: national league attendance | minor |
| Gambia | 10% | 1% | modeled on senegal | neighbor fill: no survey or proxy found |
| Slovakia | 5% | 0.50% | modeled on czechia, scaled | smaller league |
| Congo | 4% | 0.40% | proxy: participation | minor |
| Togo | 3% | 0.30% | modeled on ghana | neighbor fill: no survey or proxy found |
| Denmark | 4% | 0.40% | modeled on sweden, scaled | minor sport |
| Liberia | 4% | 0.40% | modeled on ivory-coast | neighbor fill: no survey or proxy found |
| Norway | 4% | 0.40% | modeled on sweden, scaled | minor sport |
| Guinea-Bissau | 10% | 1% | modeled on senegal | neighbor fill: no survey or proxy found |
| Kyrgyzstan | 3% | 0.30% | modeled on kazakhstan, scaled | minor |
| Republic of Ireland | 4% | 0.40% | proxy: Super League attendance | minor sport |
| Central African Republic | 4% | 0.40% | modeled on dr-congo | neighbor fill: no survey or proxy found |
| Tajikistan | 2% | 0.20% | modeled on kazakhstan, scaled | minor |
| Nicaragua | 3% | 0.30% | modeled on costa-rica | neighbor fill: no survey or proxy found |
| Kuwait | 4% | 0.40% | proxy: participation | minor |
| Montenegro | 30% | 8% | proxy: national-team standing and ABA League attendance per head | a leading sport |
| Jamaica | 6% | 0.50% | proxy: NBA players per head | minor |
| Scotland | 3% | 0.30% | modeled on england, scaled | smaller audience |
| Oman | 3% | 0.30% | modeled on saudi-arabia | neighbor fill: no survey or proxy found |
| Laos | 2% | 0.20% | modeled on vietnam, scaled | minor |
| Costa Rica | 3% | 0.30% | proxy: participation | minor |
| Armenia | 5% | 0.50% | proxy: participation | minor |
| Albania | 6% | 0.60% | proxy: national league attendance | minor |
| Gabon | 5% | 0.50% | modeled on cameroon | neighbor fill: no survey or proxy found |
| Namibia | 4% | 0.40% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Qatar | 4% | 0.40% | proxy: national-team standing (2027 World Cup host) | minor |
| Cyprus | 8% | 0.80% | modeled on greece, scaled | Greek basketball culture, smaller |
| Eritrea | 3% | 0.30% | modeled on saudi-arabia | neighbor fill: no survey or proxy found |
| Botswana | 4% | 0.40% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Moldova | 4% | 0.40% | modeled on romania | neighbor fill: no survey or proxy found |
| Wales | 3% | 0.30% | modeled on england, scaled | smaller audience |
| Equatorial Guinea | 5% | 0.50% | modeled on cameroon | neighbor fill: no survey or proxy found |
| Lesotho | 4% | 0.40% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Timor-Leste | 6% | 0.50% | modeled on indonesia | neighbor fill: no survey or proxy found |
| Guyana | 10% | 1% | modeled on brazil | neighbor fill: no survey or proxy found |
| Bahamas | 20% | 4% | proxy: NBA players per head | a leading team sport |
| Bahrain | 5% | 0.50% | proxy: participation | minor |
| Turkmenistan | 1% | 0.10% | modeled on afghanistan | neighbor fill: no survey or proxy found |
| Trinidad and Tobago | 5% | 0.50% | modeled on jamaica, scaled | minor |
| Suriname | 10% | 1% | modeled on brazil | neighbor fill: no survey or proxy found |
| Iceland | 15% | 3% | proxy: Subway League attendance per head and national-team standing | second team sport after handball and soccer |
| Northern Ireland | 3% | 0.30% | modeled on england, scaled | smaller audience |
| Macau | 8% | 0.80% | modeled on hong-kong, scaled | smaller audience |
| Cabo Verde | 10% | 1% | proxy: national-team standing (2023 World Cup) | second team sport |
| Mauritius | 4% | 0.40% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Eswatini | 4% | 0.40% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Solomon Islands | 6% | 0.60% | modeled on new-caledonia | neighbor fill: no survey or proxy found |
| Comoros | 5% | 0.50% | modeled on mozambique | neighbor fill: no survey or proxy found |
| Belize | 10% | 1% | modeled on mexico | neighbor fill: no survey or proxy found |
| Fiji | 4% | 0.40% | proxy: participation | minor |
| Djibouti | 3% | 0.30% | modeled on eritrea | neighbor fill (via Saudi Arabia) |
| Luxembourg | 5% | 0.50% | proxy: participation | minor |
| Brunei | 6% | 0.50% | modeled on malaysia | neighbor fill: no survey or proxy found |
| Guam | 15% | 3% | proxy: participation and national-team standing | the leading team sport |
| Malta | 4% | 0.40% | proxy: participation | minor |
| US Virgin Islands | 20% | 4% | modeled on puerto-rico, scaled | US territory with a basketball tradition; scaled down |
| New Caledonia | 6% | 0.60% | proxy: participation | French basketball culture |
| Barbados | 6% | 0.50% | modeled on jamaica | minor |
| Tahiti | 6% | 0.60% | modeled on new-caledonia | French basketball culture |
| Andorra | 20% | 4% | proxy: ACB club attendance per head (MoraBanc Andorra) | a top-flight Spanish club in a tiny market |
| Maldives | 3% | 0.20% | modeled on india | neighbor fill: no survey or proxy found |
| Bhutan | 2% | 0.20% | modeled on nepal | minor |
| Vanuatu | 4% | 0.40% | modeled on fiji | neighbor fill: no survey or proxy found |
| Curacao | 8% | 0.80% | modeled on aruba | minor, behind baseball |
| Sao Tome and Principe | 5% | 0.50% | modeled on cameroon | neighbor fill: no survey or proxy found |
| Samoa | 5% | 0.50% | proxy: participation | minor |
| Saint Lucia | 6% | 0.50% | modeled on barbados | neighbor fill: no survey or proxy found |
| Aruba | 8% | 0.80% | proxy: participation | minor, behind baseball |
| Grenada | 6% | 0.50% | modeled on barbados | neighbor fill: no survey or proxy found |
| Saint Vincent and the Grenadines | 6% | 0.50% | modeled on barbados | neighbor fill: no survey or proxy found |
| Cayman Islands | 8% | 0.50% | modeled on cuba | neighbor fill: no survey or proxy found |
| Antigua and Barbuda | 6% | 0.50% | modeled on anguilla | neighbor fill (via Saint Kitts and Nevis) |
| Jersey | 5% | 0.50% | modeled on england | neighbor fill: no survey or proxy found |
| American Samoa | 10% | 1% | modeled on guam, scaled | US territory, scaled down |
| Isle of Man | 5% | 0.50% | modeled on england | neighbor fill: no survey or proxy found |
| Tonga | 4% | 0.40% | modeled on samoa, scaled | minor |
| Dominica | 6% | 0.50% | modeled on saint-lucia | neighbor fill (via Barbados) |
| Seychelles | 3% | 0.30% | modeled on kenya | neighbor fill: no survey or proxy found |
| Guernsey | 5% | 0.50% | modeled on england | neighbor fill: no survey or proxy found |
| Bermuda | 5% | 0.50% | proxy: participation | minor |
| Saint Kitts and Nevis | 6% | 0.50% | modeled on montserrat | neighbor fill (via Dominica) |
| British Virgin Islands | 6% | 0.50% | modeled on anguilla | neighbor fill (via Saint Kitts and Nevis) |
| Faroe Islands | 4% | 0.40% | modeled on denmark | neighbor fill: no survey or proxy found |
| Liechtenstein | 5% | 0.50% | modeled on switzerland | neighbor fill: no survey or proxy found |
| San Marino | 5% | 0.50% | proxy: participation | minor |
| Gibraltar | 4% | 0.40% | modeled on morocco | neighbor fill: no survey or proxy found |
| Cook Islands | 10% | 1% | modeled on american-samoa | neighbor fill: no survey or proxy found |
| Turks and Caicos Islands | 3% | 0.30% | modeled on haiti | neighbor fill: no survey or proxy found |
| Anguilla | 6% | 0.50% | modeled on saint-kitts-and-nevis | neighbor fill (via Montserrat) |
| Tuvalu | 4% | 0.40% | modeled on fiji | neighbor fill: no survey or proxy found |
| Montserrat | 6% | 0.50% | modeled on dominica | neighbor fill (via Saint Lucia) |

## American football

### Spot checks

| Market | Casual | Hardcore | Source | Reason | Other: before → new |
|---|---:|---:|---|---|---|
| United States | 38% | 20% | survey: Gallup favorite sport to watch (football 41% Dec 2023, 31% Aug 2026) | the US's first sport by a distance | 0.34 → 0.075 (floor) |
| Canada | 30% | 5% | survey: Narrative Research 2024 favorite sport to watch; proxy: CFL and NFL audiences | CFL and NFL together; behind hockey | 0.28 → 0.075 (floor) |
| Mexico | 10% | 2% | survey: Nielsen Sports 2017 (12% of Mexicans call themselves American football fans, the third sport) | the NFL's largest market outside the US | 0.1 → 0.075 (floor) |
| Germany | 8% | 1% | survey: S&P Global Kagan 2023 (9% of internet adults engage with NFL games) | the NFL's largest European audience | 0.12 → 0.075 |
| England | 7% | 1% | survey: S&P Global Kagan 2023 (7% engage); YouGov (9% somewhat interested or top interest) | an NFL audience built by the London games | 0.12 → 0.05 (floor) |
| Austria | 6% | 0.60% | proxy: domestic league attendance and European titles (Vienna Vikings) | a strong club scene for Europe | 0.16 → 0.125 |
| Brazil | 6% | 0.50% | proxy: NFL viewership (the league counts Brazil second abroad) read against Mexico's survey | a large casual audience, few devoted fans | 0.1 → 0.063 |
| Japan | 2% | 0.10% | proxy: X League and college bowl attendance | a niche with a long college tradition | 0.22 → 0.03 (floor) |
| Australia | 4% | 0.20% | proxy: NFL viewership | a small NFL audience | 0.22 → 0.12 (floor) |
| China | 0.80% (not listed) | 0.05% | proxy: NFL viewership claims read against Mexico's survey | below the 1% casual floor: not listed | 0.16 → 0.095 |

### Every listed market

| Market | Casual | Hardcore | Source | Reason |
|---|---:|---:|---|---|
| United States | 38% | 20% | survey: Gallup favorite sport to watch (football 41% Dec 2023, 31% Aug 2026) | the US's first sport by a distance |
| Mexico | 10% | 2% | survey: Nielsen Sports 2017 (12% of Mexicans call themselves American football fans, the third sport) | the NFL's largest market outside the US |
| Brazil | 6% | 0.50% | proxy: NFL viewership (the league counts Brazil second abroad) read against Mexico's survey | a large casual audience, few devoted fans |
| Canada | 30% | 5% | survey: Narrative Research 2024 favorite sport to watch; proxy: CFL and NFL audiences | CFL and NFL together; behind hockey |
| Germany | 8% | 1% | survey: S&P Global Kagan 2023 (9% of internet adults engage with NFL games) | the NFL's largest European audience |
| England | 7% | 1% | survey: S&P Global Kagan 2023 (7% engage); YouGov (9% somewhat interested or top interest) | an NFL audience built by the London games |
| Japan | 2% | 0.10% | proxy: X League and college bowl attendance | a niche with a long college tradition |
| Philippines | 2% | 0.10% | proxy: NFL viewership | US-linked media market |
| France | 3% | 0.20% | proxy: NFL viewership | minor |
| Italy | 2% | 0.10% | proxy: NFL viewership | minor |
| Poland | 3% | 0.20% | proxy: domestic league attendance | minor |
| Australia | 4% | 0.20% | proxy: NFL viewership | a small NFL audience |
| Colombia | 2% | 0.10% | proxy: NFL viewership | minor |
| Spain | 2% | 0.10% | proxy: NFL viewership (the Madrid game) | minor |
| Austria | 6% | 0.60% | proxy: domestic league attendance and European titles (Vienna Vikings) | a strong club scene for Europe |
| Netherlands | 3% | 0.30% | modeled on germany, scaled | smaller audience |
| South Korea | 1% | 0.05% | proxy: NFL viewership | minor |
| Guatemala | 2% | 0.10% | modeled on mexico, scaled | far smaller audience |
| Sweden | 3% | 0.20% | modeled on denmark | minor |
| Switzerland | 3% | 0.30% | modeled on austria, scaled | German-speaking audience |
| Puerto Rico | 8% | 0.50% | modeled on united-states, scaled | US territory, far below the mainland |
| Belgium | 2% | 0.20% | modeled on germany, scaled | smaller audience |
| Dominican Republic | 2% | 0.10% | proxy: NFL viewership | minor |
| Scotland | 4% | 0.40% | modeled on england, scaled | smaller audience |
| Czechia | 2% | 0.10% | modeled on austria, scaled | minor |
| Honduras | 2% | 0.10% | modeled on mexico, scaled | far smaller audience |
| Republic of Ireland | 4% | 0.40% | proxy: NFL viewership and the Dublin regular-season games | a small NFL audience |
| Israel | 2% | 0.10% | proxy: NFL viewership | minor |
| Hungary | 2% | 0.10% | modeled on austria, scaled | minor |
| Panama | 4% | 0.20% | proxy: NFL viewership | US-linked media market |
| Denmark | 3% | 0.20% | proxy: NFL viewership | minor |
| Finland | 3% | 0.20% | proxy: domestic league participation | minor |
| New Zealand | 3% | 0.20% | modeled on australia, scaled | minor |
| Costa Rica | 3% | 0.20% | proxy: NFL viewership | minor |
| El Salvador | 2% | 0.10% | modeled on mexico, scaled | far smaller audience |
| Norway | 2% | 0.10% | modeled on denmark, scaled | minor |
| Wales | 3% | 0.30% | modeled on england, scaled | smaller audience |
| Northern Ireland | 3% | 0.30% | modeled on england, scaled | smaller audience |
| Jamaica | 2% | 0.10% | proxy: NFL viewership | minor |
| Bahamas | 5% | 0.30% | modeled on united-states, scaled | US media market |
| Guam | 10% | 1% | modeled on united-states, scaled | US territory, scaled down |
| American Samoa | 30% | 8% | proxy: NFL and college players per head | high school football is the territory's game |
| Luxembourg | 2% | 0.20% | modeled on germany, scaled | smaller audience |
| Belize | 3% | 0.20% | modeled on mexico, scaled | US-linked media market |
| Samoa | 5% | 0.50% | modeled on american-samoa, scaled | far smaller |
| US Virgin Islands | 10% | 1% | modeled on united-states, scaled | US territory, scaled down |
| Iceland | 2% | 0.10% | modeled on denmark, scaled | minor |
| Tonga | 4% | 0.30% | modeled on american-samoa, scaled | far smaller |
| Jersey | 4% | 0.40% | modeled on england, scaled | UK media market |
| Isle of Man | 4% | 0.40% | modeled on england, scaled | UK media market |
| Cayman Islands | 4% | 0.20% | modeled on united-states, scaled | US media market |
| Guernsey | 4% | 0.40% | modeled on england, scaled | UK media market |
| Bermuda | 4% | 0.20% | modeled on united-states, scaled | US media market |
| Turks and Caicos Islands | 5% | 0.30% | modeled on united-states, scaled | US media market |
| Andorra | 2% | 0.10% | modeled on spain | same media market |
| British Virgin Islands | 4% | 0.20% | modeled on united-states, scaled | US media market |
| Liechtenstein | 3% | 0.30% | modeled on switzerland | same media market |
| Gibraltar | 3% | 0.30% | modeled on england, scaled | UK media market |
| San Marino | 2% | 0.10% | modeled on italy | same media market |

Below the casual floor, not listed: China (0.80%: below the 1% casual floor).

## Baseball

### Spot checks

| Market | Casual | Hardcore | Source | Reason | Other: before → new |
|---|---:|---:|---|---|---|
| United States | 30% | 6% | survey: Gallup favorite sport to watch (baseball 9-10%) | third favorite sport to watch | 0.34 → 0.075 (floor) |
| Japan | 40% | 14% | survey: YouGov Japan 2026 (baseball 61% very or somewhat interested among sports fans, the top sport) | the national sport | 0.22 → 0.03 (floor) |
| South Korea | 38% | 12% | survey: S&P Global internet adults 2026 (baseball 43%, soccer 45%); proxy: KBO attendance record 2024 | level with soccer | 0.2 → 0.057 |
| Chinese Taipei | 40% | 15% | proxy: CPBL attendance per head and the 2024 Premier12 title | the national sport | 0.22 → 0.03 (floor) |
| Dominican Republic | 45% | 22% | proxy: MLB players per head (most of any country) and LIDOM attendance | the national sport | 0.32 → 0.075 (floor) |
| Cuba | 45% | 20% | proxy: national series attendance and national-team standing | the national sport | 0.3 → 0.075 (floor) |
| Venezuela | 40% | 15% | proxy: LVBP attendance and MLB players per head | the first sport, soccer second | 0.25 → 0.072 |
| Puerto Rico | 40% | 12% | proxy: MLB players per head and LBPRC attendance | level with basketball | 0.3 → 0.075 (floor) |
| Mexico | 25% | 4% | proxy: LMB and Mexican Pacific League attendance | second sport in the north | 0.1 → 0.075 (floor) |
| Nicaragua | 40% | 12% | proxy: league attendance and MLB players per head | the national sport | 0.2 → 0.075 (floor) |

### Every listed market

| Market | Casual | Hardcore | Source | Reason |
|---|---:|---:|---|---|
| United States | 30% | 6% | survey: Gallup favorite sport to watch (baseball 9-10%) | third favorite sport to watch |
| Japan | 40% | 14% | survey: YouGov Japan 2026 (baseball 61% very or somewhat interested among sports fans, the top sport) | the national sport |
| Mexico | 25% | 4% | proxy: LMB and Mexican Pacific League attendance | second sport in the north |
| South Korea | 38% | 12% | survey: S&P Global internet adults 2026 (baseball 43%, soccer 45%); proxy: KBO attendance record 2024 | level with soccer |
| Venezuela | 40% | 15% | proxy: LVBP attendance and MLB players per head | the first sport, soccer second |
| Chinese Taipei | 40% | 15% | proxy: CPBL attendance per head and the 2024 Premier12 title | the national sport |
| Canada | 18% | 2% | survey: Narrative Research 2024; proxy: Blue Jays audiences | one MLB club followed nationally |
| Dominican Republic | 45% | 22% | proxy: MLB players per head (most of any country) and LIDOM attendance | the national sport |
| Cuba | 45% | 20% | proxy: national series attendance and national-team standing | the national sport |
| Colombia | 6% | 0.80% | proxy: professional league attendance on the Caribbean coast | regional |
| Nicaragua | 40% | 12% | proxy: league attendance and MLB players per head | the national sport |
| Brazil | 1% | 0.10% | proxy: participation in the Japanese-Brazilian community | a community sport, about two million people |
| Panama | 30% | 8% | proxy: MLB players per head and national league attendance | level with soccer |
| Puerto Rico | 40% | 12% | proxy: MLB players per head and LBPRC attendance | level with basketball |
| Italy | 1% | 0.10% | proxy: league participation | minor |
| Australia | 2% | 0.10% | proxy: ABL attendance | minor |
| Netherlands | 2% | 0.20% | proxy: honkbal league attendance and national-team standing | minor |
| Czechia | 2% | 0.20% | proxy: national-team standing (2023 classic) | minor |
| Honduras | 2% | 0.20% | proxy: participation | minor |
| Guatemala | 1% | 0.10% | proxy: participation | minor |
| El Salvador | 2% | 0.20% | proxy: participation | minor |
| New Zealand | 2% | 0.20% | proxy: softball national-team standing | softball |
| Costa Rica | 1% | 0.10% | proxy: participation | minor |
| Curacao | 30% | 8% | proxy: MLB players per head and Little League titles | the leading team sport |
| Aruba | 25% | 6% | proxy: MLB players per head | the leading team sport |
| Guam | 15% | 2% | proxy: participation | US territory, baseball and softball |
| US Virgin Islands | 15% | 3% | proxy: MLB players per head | a baseball and softball tradition |
| Belize | 3% | 0.30% | proxy: softball participation | softball |
| Bahamas | 3% | 0.30% | proxy: MLB players per head | minor |
| British Virgin Islands | 5% | 0.50% | modeled on us-virgin-islands, scaled | softball, smaller |
| Cayman Islands | 2% | 0.20% | modeled on bermuda | softball |
| Bermuda | 2% | 0.20% | proxy: softball participation | softball |

Below the casual floor, not listed: China (0.50%: below the 1% casual floor); Philippines (0.80%: below the 1% casual floor).

## Ice hockey

### Spot checks

| Market | Casual | Hardcore | Source | Reason | Other: before → new |
|---|---:|---:|---|---|---|
| Canada | 40% | 20% | survey: Narrative Research 2024 (hockey 22% favorite to watch); Angus Reid (nine in ten call it part of the national identity) | the national sport | 0.28 → 0.075 (floor) |
| United States | 12% | 3% | survey: Gallup favorite sport to watch (hockey 3-4%) | regional, strongest in the north | 0.34 → 0.075 (floor) |
| Russia | 25% | 7% | proxy: KHL attendance and TV audiences | second sport to soccer | 0.18 → 0.064 |
| Finland | 40% | 18% | proxy: Liiga attendance per head and TV audiences (world finals the most watched broadcasts) | the first sport | 0.22 → 0.05 (floor) |
| Sweden | 30% | 10% | proxy: SHL attendance per head | second sport, close to soccer | 0.18 → 0.069 |
| Czechia | 35% | 12% | proxy: Extraliga attendance per head and the 2024 world title | level with soccer | 0.16 → 0.05 (floor) |
| Slovakia | 32% | 12% | proxy: TV audiences for national-team games | level with soccer | 0.15 → 0.05 (floor) |
| Switzerland | 25% | 7% | proxy: National League attendance (the best in European hockey) | second sport, close to soccer | 0.16 → 0.072 |
| Latvia | 35% | 12% | proxy: TV audiences (2023 world bronze) and Dinamo Riga attendance | the first sport with basketball | 0.2 → 0.05 (floor) |
| Germany | 12% | 2% | proxy: DEL attendance | behind soccer and handball | 0.12 → 0.075 |

### Every listed market

| Market | Casual | Hardcore | Source | Reason |
|---|---:|---:|---|---|
| United States | 12% | 3% | survey: Gallup favorite sport to watch (hockey 3-4%) | regional, strongest in the north |
| Russia | 25% | 7% | proxy: KHL attendance and TV audiences | second sport to soccer |
| Canada | 40% | 20% | survey: Narrative Research 2024 (hockey 22% favorite to watch); Angus Reid (nine in ten call it part of the national identity) | the national sport |
| Germany | 12% | 2% | proxy: DEL attendance | behind soccer and handball |
| Czechia | 35% | 12% | proxy: Extraliga attendance per head and the 2024 world title | level with soccer |
| Sweden | 30% | 10% | proxy: SHL attendance per head | second sport, close to soccer |
| Kazakhstan | 12% | 2% | proxy: KHL attendance (Barys Astana) | second team sport |
| Switzerland | 25% | 7% | proxy: National League attendance (the best in European hockey) | second sport, close to soccer |
| Finland | 40% | 18% | proxy: Liiga attendance per head and TV audiences (world finals the most watched broadcasts) | the first sport |
| Belarus | 20% | 5% | proxy: league attendance and state backing | second sport to soccer |
| Slovakia | 32% | 12% | proxy: TV audiences for national-team games | level with soccer |
| Ukraine | 4% | 0.40% | proxy: participation | minor |
| France | 2% | 0.20% | proxy: league attendance | minor |
| England | 2% | 0.20% | proxy: Elite League attendance | minor |
| Poland | 3% | 0.30% | proxy: league attendance | minor |
| Austria | 10% | 1.5% | proxy: ICE league attendance | behind soccer and skiing |
| Latvia | 35% | 12% | proxy: TV audiences (2023 world bronze) and Dinamo Riga attendance | the first sport with basketball |
| Italy | 1% | 0.10% | proxy: league attendance in South Tyrol | regional |
| Norway | 8% | 1% | proxy: league attendance | minor |
| Hungary | 4% | 0.40% | proxy: league attendance | minor |
| Romania | 2% | 0.20% | proxy: league attendance in the Szekely Land | regional |
| Denmark | 6% | 0.80% | proxy: league attendance and national-team standing | minor |
| Netherlands | 1% | 0.10% | proxy: league attendance | minor |
| Slovenia | 8% | 1% | proxy: national-team standing and NHL star following | minor |
| Scotland | 3% | 0.30% | proxy: Elite League attendance per head | minor |
| Northern Ireland | 5% | 0.50% | proxy: Elite League attendance per head (Belfast) | one big club |
| Lithuania | 3% | 0.30% | modeled on latvia, scaled | far smaller |
| Wales | 2% | 0.20% | proxy: Elite League attendance (Cardiff) | minor |
| Estonia | 4% | 0.40% | modeled on latvia, scaled | far smaller |
| Liechtenstein | 5% | 0.50% | modeled on switzerland, scaled | far smaller |

## Rugby

### Spot checks

| Market | Casual | Hardcore | Source | Reason | Other: before → new |
|---|---:|---:|---|---|---|
| New Zealand | 45% | 25% | proxy: TV audiences for test matches and registered players per head | the national sport | 0.3 → 0.07 (floor) |
| South Africa | 35% | 12% | survey: Nielsen Sports 2019 (among the top ten rugby fan nations) | second sport to soccer; first among some communities | 0.18 → 0.05 |
| Wales | 40% | 18% | proxy: Six Nations TV audiences per head and registered players | the national sport | 0.15 → 0.05 (floor) |
| Republic of Ireland | 35% | 10% | survey: YouGov Six Nations interest 2023; proxy: provincial attendance | big, behind Gaelic games and soccer | 0.22 → 0.14 (floor) |
| England | 20% | 4% | survey: YouGov Six Nations interest 2023; proxy: Premiership and Super League attendance | union and league together, behind soccer and cricket | 0.12 → 0.05 (floor) |
| France | 25% | 6% | survey: Nielsen Sports 2019 (among the top ten rugby fan nations); proxy: Top 14 attendance | second sport to soccer, first in the south-west | 0.14 → 0.05 (floor) |
| Fiji | 50% | 30% | proxy: TV audiences (sevens Olympic gold 2016, 2021) and registered players per head | the national sport | 0.28 → 0.07 (floor) |
| Samoa | 55% | 35% | proxy: registered players per head | the national sport | 0.32 → 0.07 (floor) |
| Papua New Guinea | 45% | 30% | proxy: rugby league attendance and State of Origin audiences | league is the national sport | 0.3 → 0.07 (floor) |
| Australia | 27% | 8% | survey: Roy Morgan NRL supporters 2024 (7.4M, 33%); proxy: union test audiences | league and union together, behind AFL and cricket | 0.22 → 0.12 (floor) |

### Every listed market

| Market | Casual | Hardcore | Source | Reason |
|---|---:|---:|---|---|
| South Africa | 35% | 12% | survey: Nielsen Sports 2019 (among the top ten rugby fan nations) | second sport to soccer; first among some communities |
| France | 25% | 6% | survey: Nielsen Sports 2019 (among the top ten rugby fan nations); proxy: Top 14 attendance | second sport to soccer, first in the south-west |
| England | 20% | 4% | survey: YouGov Six Nations interest 2023; proxy: Premiership and Super League attendance | union and league together, behind soccer and cricket |
| Japan | 8% | 1% | survey: Nielsen Sports 2019 (among the top ten fan nations); proxy: 2019 World Cup audiences | a following built by the 2019 World Cup |
| Australia | 27% | 8% | survey: Roy Morgan NRL supporters 2024 (7.4M, 33%); proxy: union test audiences | league and union together, behind AFL and cricket |
| United States | 2% | 0.10% | survey: Nielsen Sports 2019 (the largest fan nation by count) | large count, tiny share |
| Madagascar | 15% | 4% | proxy: participation and attendance (rugby the national sport) | the national sport by tradition |
| Papua New Guinea | 45% | 30% | proxy: rugby league attendance and State of Origin audiences | league is the national sport |
| Argentina | 10% | 2% | survey: Nielsen Sports 2019 (among the top ten rugby fan nations) | Pumas' following |
| Kenya | 5% | 0.50% | proxy: Sevens national-team standing | minor |
| New Zealand | 45% | 25% | proxy: TV audiences for test matches and registered players per head | the national sport |
| Italy | 4% | 0.40% | survey: Nielsen Sports 2019 (among the top ten rugby fan nations) | Six Nations audience |
| Brazil | 1% | 0.10% | survey: Nielsen Sports 2019 (among the top ten fan nations by count) | large count, tiny share |
| Republic of Ireland | 35% | 10% | survey: YouGov Six Nations interest 2023; proxy: provincial attendance | big, behind Gaelic games and soccer |
| Russia | 1% | 0.10% | proxy: participation | minor |
| Wales | 40% | 18% | proxy: Six Nations TV audiences per head and registered players | the national sport |
| Canada | 3% | 0.30% | proxy: national-team standing | minor |
| Scotland | 20% | 4% | proxy: Six Nations TV audiences per head | second to soccer |
| Uganda | 2% | 0.20% | proxy: participation | minor |
| Spain | 2% | 0.20% | proxy: national-team standing | minor |
| Chile | 4% | 0.40% | proxy: national-team standing (2023 World Cup) | minor |
| Georgia | 20% | 5% | proxy: test attendance and registered players per head | second sport to soccer |
| Zimbabwe | 4% | 0.40% | proxy: national-team standing | minor |
| Sri Lanka | 3% | 0.30% | proxy: school rugby attendance | a school sport |
| Romania | 3% | 0.30% | proxy: national-team standing | minor |
| Fiji | 50% | 30% | proxy: TV audiences (sevens Olympic gold 2016, 2021) and registered players per head | the national sport |
| Malaysia | 1% | 0.10% | proxy: participation | minor |
| United Arab Emirates | 3% | 0.30% | proxy: Dubai Sevens attendance | expatriate following |
| Portugal | 3% | 0.30% | proxy: national-team standing (2023 World Cup) | minor |
| Ivory Coast | 1% | 0.10% | proxy: participation | minor |
| Namibia | 10% | 2% | proxy: national-team standing (every World Cup since 1999) | second team sport |
| Hong Kong | 4% | 0.40% | proxy: Sevens attendance | minor |
| Northern Ireland | 15% | 3% | survey: YouGov Six Nations interest 2023 (second highest of the home nations) | Ulster's following |
| Belgium | 2% | 0.20% | proxy: national-team standing | minor |
| Zambia | 1% | 0.10% | proxy: participation | minor |
| Netherlands | 1% | 0.10% | proxy: participation | minor |
| Uruguay | 5% | 0.50% | proxy: national-team standing | minor |
| Singapore | 2% | 0.20% | proxy: Sevens attendance | minor |
| Samoa | 55% | 35% | proxy: registered players per head | the national sport |
| Paraguay | 1% | 0.10% | proxy: participation | minor |
| Tonga | 55% | 35% | modeled on samoa | the national sport |
| Jamaica | 2% | 0.20% | proxy: rugby league national-team standing | minor |
| Botswana | 2% | 0.20% | modeled on south-africa, scaled | far smaller |
| Trinidad and Tobago | 2% | 0.20% | proxy: participation | minor |
| Eswatini | 2% | 0.20% | modeled on south-africa, scaled | far smaller |
| Solomon Islands | 3% | 0.30% | proxy: participation | minor |
| Lesotho | 1% | 0.10% | modeled on south-africa, scaled | far smaller |
| Guyana | 2% | 0.20% | proxy: participation | minor |
| Tahiti | 5% | 0.50% | modeled on new-caledonia, scaled | French Pacific |
| Vanuatu | 3% | 0.30% | proxy: participation | minor |
| American Samoa | 20% | 5% | modeled on samoa, scaled | behind American football |
| New Caledonia | 3% | 0.30% | proxy: participation | French Pacific |
| Cook Islands | 45% | 20% | proxy: participation (league and union) | the leading team sport |
| Jersey | 6% | 0.60% | modeled on england, scaled | smaller audience |
| Isle of Man | 6% | 0.60% | modeled on england, scaled | smaller audience |
| Andorra | 5% | 0.50% | modeled on france, scaled | a rugby tradition shared with Catalan France |
| Guernsey | 6% | 0.60% | modeled on england, scaled | smaller audience |
| Guam | 2% | 0.20% | proxy: participation | minor |
| Bermuda | 4% | 0.40% | proxy: participation (Bermuda Classic) | minor |
| Cayman Islands | 3% | 0.30% | proxy: participation | minor |
| Gibraltar | 4% | 0.40% | modeled on england, scaled | smaller audience |
| Tuvalu | 3% | 0.30% | proxy: sevens participation | minor |

## Combat sports

### Spot checks

| Market | Casual | Hardcore | Source | Reason | Other: before → new |
|---|---:|---:|---|---|---|
| United States | 18% | 2% | survey: Gallup favorite sport to watch (MMA and boxing 2-4%) | UFC and boxing; a wide, thin following | 0.34 → 0.075 (floor) |
| Mexico | 25% | 4% | proxy: boxing world champions per head and TV audiences | boxing is a national passion (pro wrestling excluded) | 0.1 → 0.075 (floor) |
| Brazil | 18% | 2% | proxy: UFC viewership and jiu-jitsu and judo participation | MMA's second home | 0.1 → 0.063 |
| Philippines | 30% | 3% | proxy: boxing TV audiences (the Pacquiao era) | boxing is the second sport | 0.25 → 0.03 (floor) |
| Thailand | 35% | 8% | proxy: muay thai stadium attendance and TV audiences | muay thai is the national sport | 0.12 → 0.036 |
| Russia | 20% | 3% | proxy: boxing, MMA and sambo TV audiences | a big audience across boxing, MMA, wrestling and sambo | 0.18 → 0.064 |
| Kazakhstan | 20% | 4% | proxy: boxing national-team standing and TV audiences | boxing and kures are national sports | 0.12 → 0.055 |
| Mongolia | 40% | 12% | proxy: Naadam wrestling audiences and sumo following | Mongolian wrestling is the national sport | 0.2 → 0.04 |
| Japan | 20% | 3% | proxy: sumo and boxing TV audiences | sumo, boxing, judo and MMA | 0.22 → 0.03 (floor) |
| England | 15% | 2% | proxy: boxing pay-per-view and arena attendance | boxing's biggest European market | 0.12 → 0.05 (floor) |

### Every listed market

| Market | Casual | Hardcore | Source | Reason |
|---|---:|---:|---|---|
| China | 5% | 0.50% | proxy: MMA and wushu audiences | a thin share of a huge market |
| United States | 18% | 2% | survey: Gallup favorite sport to watch (MMA and boxing 2-4%) | UFC and boxing; a wide, thin following |
| India | 4% | 0.30% | proxy: wrestling participation and MMA audiences | wrestling and boxing (kabaddi stays in other) |
| Brazil | 18% | 2% | proxy: UFC viewership and jiu-jitsu and judo participation | MMA's second home |
| Philippines | 30% | 3% | proxy: boxing TV audiences (the Pacquiao era) | boxing is the second sport |
| Mexico | 25% | 4% | proxy: boxing world champions per head and TV audiences | boxing is a national passion (pro wrestling excluded) |
| Russia | 20% | 3% | proxy: boxing, MMA and sambo TV audiences | a big audience across boxing, MMA, wrestling and sambo |
| Thailand | 35% | 8% | proxy: muay thai stadium attendance and TV audiences | muay thai is the national sport |
| Japan | 20% | 3% | proxy: sumo and boxing TV audiences | sumo, boxing, judo and MMA |
| Indonesia | 8% | 0.80% | proxy: pencak silat participation and boxing audiences | pencak silat |
| Nigeria | 6% | 0.50% | proxy: boxing and MMA stars | minor |
| Iran | 15% | 3% | proxy: wrestling national-team standing and TV audiences | wrestling is the national sport |
| England | 15% | 2% | proxy: boxing pay-per-view and arena attendance | boxing's biggest European market |
| Turkey | 10% | 1% | proxy: wrestling (oil wrestling, Kirkpinar) national-team standing | wrestling is a national sport |
| Myanmar | 15% | 3% | proxy: lethwei audiences | lethwei is the national sport |
| Pakistan | 3% | 0.30% | modeled on india, scaled | minor |
| Bangladesh | 4% | 0.30% | modeled on india | neighbor fill: no survey or proxy found |
| Ukraine | 15% | 2% | proxy: boxing TV audiences | world heavyweight champions |
| Senegal | 30% | 8% | proxy: laamb wrestling stadium attendance and TV audiences | wrestling rivals soccer as the national sport |
| France | 8% | 0.80% | proxy: judo participation (most licensed judoka in Europe) and MMA audiences | judo and MMA |
| Uzbekistan | 15% | 2% | proxy: boxing Olympic standing (top of the 2016 and 2024 tables) | boxing and kurash |
| Ethiopia | 4% | 0.30% | modeled on kenya | neighbor fill: no survey or proxy found |
| Vietnam | 5% | 0.40% | proxy: vovinam participation | minor |
| Germany | 6% | 0.50% | proxy: boxing and MMA audiences | minor |
| Canada | 12% | 1% | proxy: UFC viewership | UFC following |
| Egypt | 4% | 0.30% | proxy: participation | minor |
| Poland | 12% | 1.5% | proxy: KSW attendance and boxing TV audiences | MMA and boxing draw big crowds |
| DR Congo | 4% | 0.30% | proxy: participation | minor |
| South Korea | 8% | 0.80% | proxy: taekwondo participation and ssireum audiences | taekwondo's homeland |
| Kazakhstan | 20% | 4% | proxy: boxing national-team standing and TV audiences | boxing and kures are national sports |
| Niger | 15% | 3% | proxy: lutte traditionnelle championship audiences | traditional wrestling is the national sport |
| South Africa | 6% | 0.60% | proxy: boxing and EFC audiences | minor |
| Argentina | 8% | 0.50% | proxy: boxing TV audiences | a boxing tradition |
| Cambodia | 20% | 4% | proxy: kun khmer TV audiences | Khmer boxing is the national sport |
| Colombia | 6% | 0.60% | proxy: boxing participation | minor |
| Morocco | 8% | 0.80% | proxy: kickboxing world champions | kickboxing |
| Italy | 5% | 0.40% | proxy: participation | minor |
| Spain | 6% | 0.50% | proxy: MMA audiences | minor |
| Ghana | 8% | 0.60% | proxy: boxing world champions per head | a boxing tradition |
| Tanzania | 4% | 0.30% | modeled on kenya | neighbor fill: no survey or proxy found |
| Afghanistan | 6% | 0.60% | proxy: MMA and kickboxing participation | MMA's popularity |
| Ivory Coast | 8% | 0.60% | modeled on ghana | neighbor fill: no survey or proxy found |
| Uganda | 5% | 0.40% | proxy: boxing participation | minor |
| Algeria | 5% | 0.40% | proxy: boxing and judo participation | minor |
| Iraq | 5% | 0.40% | modeled on saudi-arabia | neighbor fill: no survey or proxy found |
| Venezuela | 8% | 0.80% | proxy: boxing participation | behind baseball and soccer |
| Kenya | 4% | 0.30% | proxy: boxing participation | minor |
| Cuba | 20% | 3% | proxy: Olympic boxing standing | boxing is the second sport |
| Australia | 8% | 0.50% | proxy: UFC viewership | UFC following |
| Mozambique | 6% | 0.60% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Yemen | 5% | 0.40% | modeled on saudi-arabia | neighbor fill: no survey or proxy found |
| Sudan | 4% | 0.30% | modeled on egypt | neighbor fill: no survey or proxy found |
| Madagascar | 6% | 0.60% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Burkina Faso | 8% | 0.60% | modeled on ghana | neighbor fill: no survey or proxy found |
| Malaysia | 5% | 0.40% | modeled on indonesia, scaled | silat |
| Saudi Arabia | 5% | 0.40% | proxy: boxing event attendance (Riyadh title fights) | staged world title fights |
| Azerbaijan | 15% | 3% | proxy: wrestling and judo Olympic standing | wrestling and judo |
| Angola | 4% | 0.30% | modeled on dr-congo | neighbor fill: no survey or proxy found |
| Nepal | 5% | 0.50% | modeled on china | neighbor fill: no survey or proxy found |
| Mali | 6% | 0.60% | proxy: traditional wrestling participation | minor |
| Cameroon | 5% | 0.40% | proxy: MMA stars and participation | minor |
| Netherlands | 8% | 0.80% | proxy: kickboxing world champions per head | kickboxing's homeland |
| Mongolia | 40% | 12% | proxy: Naadam wrestling audiences and sumo following | Mongolian wrestling is the national sport |
| Peru | 4% | 0.30% | proxy: participation | minor |
| North Korea | 5% | 0.50% | modeled on south-korea, scaled | no data |
| Tajikistan | 12% | 2% | modeled on uzbekistan, scaled | wrestling and boxing |
| Haiti | 10% | 1% | modeled on dominican-republic | neighbor fill: no survey or proxy found |
| Laos | 15% | 2% | modeled on thailand, scaled | muay lao, smaller |
| Romania | 6% | 0.50% | proxy: kickboxing audiences | minor |
| Dominican Republic | 10% | 1% | proxy: boxing participation | behind baseball and basketball |
| Kyrgyzstan | 15% | 3% | proxy: wrestling participation and MMA audiences | wrestling and MMA |
| Chad | 5% | 0.40% | modeled on cameroon | neighbor fill: no survey or proxy found |
| Zimbabwe | 6% | 0.60% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Guatemala | 5% | 0.40% | modeled on mexico, scaled | far smaller |
| Ecuador | 5% | 0.40% | proxy: participation | minor |
| Sri Lanka | 4% | 0.30% | modeled on india | neighbor fill: no survey or proxy found |
| Benin | 6% | 0.50% | modeled on nigeria | neighbor fill: no survey or proxy found |
| Malawi | 4% | 0.30% | modeled on tanzania | neighbor fill (via Kenya) |
| Zambia | 4% | 0.30% | modeled on dr-congo | neighbor fill: no survey or proxy found |
| Nicaragua | 12% | 2% | proxy: boxing world champions per head | a boxing tradition |
| Puerto Rico | 25% | 4% | proxy: boxing world champions per head | boxing is a national sport |
| Chile | 4% | 0.30% | proxy: participation | minor |
| Georgia | 20% | 4% | proxy: wrestling and judo Olympic medals per head | wrestling and judo |
| Somalia | 4% | 0.30% | modeled on kenya | neighbor fill: no survey or proxy found |
| Turkmenistan | 10% | 1.5% | modeled on uzbekistan, scaled | wrestling |
| Syria | 3% | 0.20% | modeled on israel | neighbor fill: no survey or proxy found |
| Guinea | 5% | 0.50% | modeled on mali, scaled | minor |
| Austria | 8% | 1% | modeled on switzerland | neighbor fill: no survey or proxy found |
| Belarus | 8% | 0.80% | modeled on russia, scaled | smaller audience |
| Switzerland | 8% | 1% | proxy: Schwingen festival attendance | Swiss wrestling is a national tradition |
| Chinese Taipei | 3% | 0.30% | proxy: taekwondo participation | minor |
| Panama | 15% | 2% | proxy: boxing world champions per head | a boxing tradition |
| Togo | 8% | 0.60% | modeled on ghana | neighbor fill: no survey or proxy found |
| Czechia | 6% | 0.50% | proxy: Oktagon MMA attendance | MMA's rise |
| Portugal | 6% | 0.50% | modeled on spain | neighbor fill: no survey or proxy found |
| New Zealand | 12% | 1% | proxy: UFC viewership and boxing audiences | MMA stars |
| Tunisia | 5% | 0.40% | modeled on algeria | minor |
| Belgium | 5% | 0.40% | modeled on netherlands, scaled | smaller following |
| Jordan | 5% | 0.40% | modeled on saudi-arabia | neighbor fill: no survey or proxy found |
| Rwanda | 4% | 0.30% | modeled on dr-congo | neighbor fill: no survey or proxy found |
| Burundi | 4% | 0.30% | modeled on dr-congo | neighbor fill: no survey or proxy found |
| Paraguay | 8% | 0.50% | modeled on argentina | neighbor fill: no survey or proxy found |
| United Arab Emirates | 5% | 0.40% | proxy: UFC event attendance | staged events |
| Scotland | 10% | 1% | modeled on england, scaled | smaller audience |
| Honduras | 5% | 0.40% | modeled on guatemala | neighbor fill: no survey or proxy found |
| Republic of Ireland | 10% | 1% | proxy: boxing and UFC audiences | boxing and MMA stars |
| Sweden | 5% | 0.40% | proxy: participation | minor |
| Bolivia | 4% | 0.30% | modeled on peru | neighbor fill: no survey or proxy found |
| Hungary | 5% | 0.40% | proxy: participation | minor |
| South Sudan | 4% | 0.30% | modeled on dr-congo | neighbor fill: no survey or proxy found |
| Sierra Leone | 5% | 0.50% | modeled on guinea | neighbor fill: no survey or proxy found |
| Papua New Guinea | 4% | 0.40% | proxy: participation | minor |
| Greece | 4% | 0.30% | proxy: participation | minor |
| Gambia | 15% | 2% | modeled on senegal, scaled | the same wrestling, smaller |
| Bulgaria | 6% | 0.50% | proxy: wrestling and boxing national-team standing | minor |
| Libya | 5% | 0.40% | modeled on algeria | neighbor fill: no survey or proxy found |
| Armenia | 12% | 2% | proxy: wrestling and boxing Olympic standing | wrestling and boxing |
| Denmark | 6% | 0.50% | modeled on germany | neighbor fill: no survey or proxy found |
| Serbia | 5% | 0.40% | proxy: participation | minor |
| Slovakia | 6% | 0.50% | modeled on czechia | same promotions |
| El Salvador | 5% | 0.40% | modeled on guatemala | neighbor fill: no survey or proxy found |
| Wales | 10% | 1% | modeled on england, scaled | smaller audience |
| Croatia | 8% | 0.80% | proxy: kickboxing and MMA stars | minor |
| Singapore | 5% | 0.40% | proxy: ONE Championship attendance | home of an MMA promotion |
| Hong Kong | 4% | 0.30% | proxy: participation | minor |
| Israel | 3% | 0.20% | proxy: participation | minor |
| Liberia | 5% | 0.50% | modeled on guinea | neighbor fill: no survey or proxy found |
| Oman | 5% | 0.40% | modeled on saudi-arabia | neighbor fill: no survey or proxy found |
| Mauritania | 5% | 0.50% | modeled on mali, scaled | minor |
| Congo | 4% | 0.30% | modeled on dr-congo | neighbor fill: no survey or proxy found |
| Bosnia and Herzegovina | 8% | 0.80% | modeled on croatia | neighbor fill: no survey or proxy found |
| Kuwait | 5% | 0.40% | modeled on saudi-arabia | neighbor fill: no survey or proxy found |
| Finland | 4% | 0.30% | modeled on sweden, scaled | minor |
| Norway | 4% | 0.30% | modeled on finland | neighbor fill: no survey or proxy found |
| Central African Republic | 4% | 0.30% | modeled on dr-congo | neighbor fill: no survey or proxy found |
| Costa Rica | 4% | 0.30% | proxy: participation | minor |
| Northern Ireland | 10% | 1% | modeled on england, scaled | smaller audience |
| Namibia | 6% | 0.60% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Eritrea | 5% | 0.40% | modeled on saudi-arabia | neighbor fill: no survey or proxy found |
| Guinea-Bissau | 8% | 1% | proxy: traditional wrestling participation | wrestling shared with Senegal, smaller |
| Lebanon | 3% | 0.20% | modeled on israel | neighbor fill: no survey or proxy found |
| Lithuania | 6% | 0.50% | proxy: participation | minor |
| Jamaica | 6% | 0.50% | proxy: boxing participation | minor |
| Botswana | 6% | 0.60% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Moldova | 6% | 0.50% | modeled on romania | neighbor fill: no survey or proxy found |
| Qatar | 5% | 0.40% | modeled on saudi-arabia | neighbor fill: no survey or proxy found |
| Lesotho | 6% | 0.60% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Uruguay | 4% | 0.30% | proxy: participation | minor |
| Gabon | 5% | 0.40% | modeled on cameroon | neighbor fill: no survey or proxy found |
| Timor-Leste | 8% | 0.80% | modeled on indonesia | neighbor fill: no survey or proxy found |
| Latvia | 6% | 0.50% | modeled on lithuania | neighbor fill: no survey or proxy found |
| Slovenia | 5% | 0.40% | modeled on hungary | neighbor fill: no survey or proxy found |
| Albania | 4% | 0.30% | modeled on greece | neighbor fill: no survey or proxy found |
| Equatorial Guinea | 5% | 0.40% | modeled on cameroon | neighbor fill: no survey or proxy found |
| Trinidad and Tobago | 6% | 0.50% | modeled on jamaica | minor |
| Mauritius | 6% | 0.60% | modeled on south-africa | neighbor fill: no survey or proxy found |
| Eswatini | 6% | 0.60% | modeled on south-africa | neighbor fill: no survey or proxy found |
| North Macedonia | 4% | 0.30% | modeled on greece | neighbor fill: no survey or proxy found |
| Guyana | 8% | 0.80% | modeled on venezuela | neighbor fill: no survey or proxy found |
| Bahrain | 4% | 0.30% | proxy: MMA promotion attendance | staged events |
| Djibouti | 5% | 0.40% | modeled on eritrea | neighbor fill (via Saudi Arabia) |
| Estonia | 4% | 0.30% | modeled on finland | neighbor fill: no survey or proxy found |
| Cyprus | 4% | 0.30% | modeled on egypt | neighbor fill: no survey or proxy found |
| Comoros | 6% | 0.60% | modeled on madagascar | neighbor fill (via South Africa) |
| Montenegro | 8% | 0.80% | modeled on croatia | neighbor fill: no survey or proxy found |
| Fiji | 5% | 0.50% | proxy: boxing participation | minor |
| Cabo Verde | 8% | 1% | modeled on guinea-bissau | neighbor fill: no survey or proxy found |
| Luxembourg | 6% | 0.50% | modeled on germany | neighbor fill: no survey or proxy found |
| Bhutan | 5% | 0.50% | modeled on china | neighbor fill: no survey or proxy found |
| Iceland | 10% | 1% | modeled on scotland | neighbor fill: no survey or proxy found |
| Suriname | 6% | 0.50% | modeled on trinidad-and-tobago | neighbor fill: no survey or proxy found |
| Solomon Islands | 4% | 0.40% | modeled on papua-new-guinea | neighbor fill: no survey or proxy found |
| Malta | 5% | 0.40% | modeled on italy | neighbor fill: no survey or proxy found |
| Macau | 4% | 0.30% | modeled on hong-kong | neighbor fill: no survey or proxy found |
| Bahamas | 6% | 0.50% | modeled on united-states, scaled | US media market |
| New Caledonia | 8% | 0.50% | modeled on australia | neighbor fill: no survey or proxy found |
| Brunei | 5% | 0.40% | modeled on malaysia | neighbor fill: no survey or proxy found |
| Maldives | 4% | 0.30% | modeled on india | neighbor fill: no survey or proxy found |
| Belize | 5% | 0.40% | modeled on guatemala | neighbor fill: no survey or proxy found |
| Tahiti | 6% | 0.60% | modeled on samoa | neighbor fill: no survey or proxy found |
| Vanuatu | 5% | 0.50% | modeled on fiji | neighbor fill: no survey or proxy found |
| Barbados | 5% | 0.40% | modeled on jamaica, scaled | minor |
| Guam | 8% | 0.80% | proxy: MMA promotion attendance | MMA following |
| Samoa | 6% | 0.60% | proxy: boxing participation | minor |
| Curacao | 8% | 0.80% | modeled on venezuela | neighbor fill: no survey or proxy found |
| Sao Tome and Principe | 5% | 0.40% | modeled on cameroon | neighbor fill: no survey or proxy found |
| Saint Lucia | 5% | 0.40% | modeled on barbados | neighbor fill: no survey or proxy found |
| Aruba | 8% | 0.80% | modeled on venezuela | neighbor fill: no survey or proxy found |
| Isle of Man | 10% | 1% | modeled on northern-ireland | neighbor fill: no survey or proxy found |
| Jersey | 8% | 0.80% | modeled on france | neighbor fill: no survey or proxy found |
| Grenada | 5% | 0.40% | modeled on barbados | neighbor fill: no survey or proxy found |
| Faroe Islands | 10% | 1% | modeled on scotland | neighbor fill: no survey or proxy found |
| US Virgin Islands | 5% | 0.40% | modeled on anguilla | neighbor fill (via Saint Kitts and Nevis) |
| Tonga | 5% | 0.50% | modeled on samoa, scaled | minor |
| Guernsey | 8% | 0.80% | modeled on france | neighbor fill: no survey or proxy found |
| Saint Vincent and the Grenadines | 5% | 0.40% | modeled on barbados | neighbor fill: no survey or proxy found |
| Andorra | 6% | 0.50% | modeled on spain | neighbor fill: no survey or proxy found |
| Seychelles | 4% | 0.30% | modeled on kenya | neighbor fill: no survey or proxy found |
| Antigua and Barbuda | 5% | 0.40% | modeled on anguilla | neighbor fill (via Saint Kitts and Nevis) |
| Cayman Islands | 6% | 0.50% | modeled on jamaica | neighbor fill: no survey or proxy found |
| Bermuda | 6% | 0.50% | modeled on bahamas | US media market |
| Dominica | 5% | 0.40% | modeled on saint-lucia | neighbor fill (via Barbados) |
| Liechtenstein | 8% | 1% | modeled on switzerland | neighbor fill: no survey or proxy found |
| American Samoa | 6% | 0.60% | modeled on samoa | neighbor fill: no survey or proxy found |
| Turks and Caicos Islands | 6% | 0.50% | modeled on bahamas | neighbor fill: no survey or proxy found |
| Gibraltar | 6% | 0.50% | modeled on spain | neighbor fill: no survey or proxy found |
| Saint Kitts and Nevis | 5% | 0.40% | modeled on montserrat | neighbor fill (via Dominica) |
| British Virgin Islands | 5% | 0.40% | modeled on anguilla | neighbor fill (via Saint Kitts and Nevis) |
| San Marino | 5% | 0.40% | modeled on italy | neighbor fill: no survey or proxy found |
| Cook Islands | 6% | 0.60% | modeled on samoa | neighbor fill: no survey or proxy found |
| Anguilla | 5% | 0.40% | modeled on saint-kitts-and-nevis | neighbor fill (via Montserrat) |
| Tuvalu | 5% | 0.50% | modeled on fiji | neighbor fill: no survey or proxy found |
| Montserrat | 5% | 0.40% | modeled on dominica | neighbor fill (via Saint Lucia) |

## "Other sports" floors

| Continent | Old default | Floor |
|---|---:|---:|
| africa | 0.05 | 0.025 |
| asia | 0.06 | 0.03 |
| europe | 0.1 | 0.05 |
| north-america | 0.15 | 0.075 |
| south-america | 0.07 | 0.035 |
| oceania | 0.14 | 0.07 |

| Market | Floor | Sport | Source |
|---|---:|---|---|
| Australia | 0.12 | Australian rules | survey: Roy Morgan, AFL TV audience 2024 (9.1M, 40% of 14+) and supporter ladder (9.7M, 2025) |
| Republic of Ireland | 0.14 | Gaelic games | proxy: GAA attendance and membership (over 2,000 clubs; the largest sporting body in Ireland) |
| Denmark | 0.08 | handball | proxy: handball TV audiences (men's world final audiences near a third of the country) |
| Iceland | 0.08 | handball | proxy: national-team standing and TV audiences (handball the national sport) |
| Faroe Islands | 0.06 | handball | proxy: registered players per head (handball the leading team sport after soccer) |
| India | 0.02 | kabaddi | proxy: Pro Kabaddi League viewership (second only to cricket among Indian leagues) |

## "Other sports" in every market

The share before the split, the six sports' hardcore, the floor, and the new share. Totals are all hardcore (soccer, cricket, the six, other).

| Market | Before | Six sports | Floor | New other | Total before | Total after |
|---|---:|---:|---|---:|---:|---:|
| Albania | 0.1 | 0.009 | 0.05 | 0.091 | 0.3 | 0.3 |
| Andorra | 0.1 | 0.051 | 0.05 | 0.05 (floor) | 0.24 | 0.241 |
| Austria | 0.16 | 0.035 | 0.05 | 0.125 | 0.32 | 0.32 |
| Belarus | 0.14 | 0.063 | 0.05 | 0.077 | 0.24 | 0.24 |
| Belgium | 0.12 | 0.014 | 0.05 | 0.106 | 0.302 | 0.302 |
| Bosnia and Herzegovina | 0.1 | 0.058 | 0.05 | 0.05 (floor) | 0.3 | 0.308 |
| Bulgaria | 0.1 | 0.011 | 0.05 | 0.089 | 0.24 | 0.24 |
| Croatia | 0.12 | 0.058 | 0.05 | 0.062 | 0.34 | 0.34 |
| Cyprus | 0.1 | 0.011 | 0.05 | 0.089 | 0.29 | 0.29 |
| Czechia | 0.16 | 0.136 | 0.05 | 0.05 (floor) | 0.31 | 0.336 |
| Denmark | 0.12 | 0.019 | 0.08 (handball) | 0.101 | 0.282 | 0.282 |
| England | 0.12 | 0.077 | 0.05 | 0.05 (floor) | 0.42 | 0.427 |
| Estonia | 0.15 | 0.067 | 0.05 | 0.083 | 0.23 | 0.23 |
| Faroe Islands | 0.12 | 0.014 | 0.06 (handball) | 0.106 | 0.26 | 0.26 |
| Finland | 0.22 | 0.195 | 0.05 | 0.05 (floor) | 0.32 | 0.345 |
| France | 0.14 | 0.102 | 0.05 | 0.05 (floor) | 0.321 | 0.333 |
| Germany | 0.12 | 0.045 | 0.05 | 0.075 | 0.342 | 0.342 |
| Gibraltar | 0.1 | 0.016 | 0.05 | 0.084 | 0.29 | 0.29 |
| Greece | 0.14 | 0.153 | 0.05 | 0.05 (floor) | 0.34 | 0.403 |
| Guernsey | 0.12 | 0.023 | 0.05 | 0.097 | 0.31 | 0.31 |
| Hungary | 0.1 | 0.014 | 0.05 | 0.086 | 0.24 | 0.24 |
| Iceland | 0.14 | 0.041 | 0.08 (handball) | 0.099 | 0.28 | 0.28 |
| Isle of Man | 0.12 | 0.025 | 0.05 | 0.095 | 0.3 | 0.3 |
| Italy | 0.1 | 0.041 | 0.05 | 0.059 | 0.341 | 0.341 |
| Jersey | 0.12 | 0.023 | 0.05 | 0.097 | 0.31 | 0.31 |
| Latvia | 0.2 | 0.205 | 0.05 | 0.05 (floor) | 0.28 | 0.335 |
| Liechtenstein | 0.16 | 0.023 | 0.05 | 0.137 | 0.28 | 0.28 |
| Lithuania | 0.25 | 0.258 | 0.05 | 0.05 (floor) | 0.32 | 0.378 |
| Luxembourg | 0.12 | 0.012 | 0.05 | 0.108 | 0.26 | 0.26 |
| Malta | 0.1 | 0.008 | 0.05 | 0.092 | 0.285 | 0.285 |
| Moldova | 0.1 | 0.009 | 0.05 | 0.091 | 0.22 | 0.22 |
| Montenegro | 0.14 | 0.088 | 0.05 | 0.052 | 0.32 | 0.32 |
| Netherlands | 0.12 | 0.019 | 0.05 | 0.101 | 0.33 | 0.33 |
| North Macedonia | 0.12 | 0.043 | 0.05 | 0.077 | 0.28 | 0.28 |
| Northern Ireland | 0.18 | 0.051 | 0.05 | 0.129 | 0.37 | 0.37 |
| Norway | 0.18 | 0.018 | 0.05 | 0.162 | 0.32 | 0.32 |
| Poland | 0.1 | 0.026 | 0.05 | 0.074 | 0.26 | 0.26 |
| Portugal | 0.08 | 0.013 | 0.05 | 0.067 | 0.341 | 0.341 |
| Republic of Ireland | 0.22 | 0.118 | 0.14 (Gaelic games) | 0.14 (floor) | 0.38 | 0.418 |
| Romania | 0.1 | 0.014 | 0.05 | 0.086 | 0.25 | 0.25 |
| Russia | 0.18 | 0.116 | 0.05 | 0.064 | 0.3 | 0.3 |
| San Marino | 0.1 | 0.01 | 0.05 | 0.09 | 0.26 | 0.26 |
| Scotland | 0.1 | 0.06 | 0.05 | 0.05 (floor) | 0.34 | 0.35 |
| Serbia | 0.14 | 0.154 | 0.05 | 0.05 (floor) | 0.34 | 0.404 |
| Slovakia | 0.15 | 0.13 | 0.05 | 0.05 (floor) | 0.29 | 0.32 |
| Slovenia | 0.14 | 0.094 | 0.05 | 0.05 (floor) | 0.28 | 0.284 |
| Spain | 0.12 | 0.068 | 0.05 | 0.052 | 0.371 | 0.371 |
| Sweden | 0.18 | 0.111 | 0.05 | 0.069 | 0.32 | 0.32 |
| Switzerland | 0.16 | 0.088 | 0.05 | 0.072 | 0.32 | 0.32 |
| Turkey | 0.12 | 0.07 | 0.05 | 0.05 | 0.36 | 0.36 |
| Ukraine | 0.14 | 0.03 | 0.05 | 0.11 | 0.27 | 0.27 |
| Wales | 0.15 | 0.198 | 0.05 | 0.05 (floor) | 0.38 | 0.478 |
| Algeria | 0.07 | 0.01 | 0.025 | 0.06 | 0.29 | 0.29 |
| Angola | 0.1 | 0.043 | 0.025 | 0.057 | 0.26 | 0.26 |
| Benin | 0.05 | 0.013 | 0.025 | 0.037 | 0.21 | 0.21 |
| Botswana | 0.05 | 0.012 | 0.025 | 0.038 | 0.178 | 0.178 |
| Burkina Faso | 0.05 | 0.009 | 0.025 | 0.041 | 0.21 | 0.21 |
| Burundi | 0.05 | 0.007 | 0.025 | 0.043 | 0.19 | 0.19 |
| Cabo Verde | 0.05 | 0.02 | 0.025 | 0.03 | 0.23 | 0.23 |
| Cameroon | 0.05 | 0.009 | 0.025 | 0.041 | 0.25 | 0.25 |
| Central African Republic | 0.05 | 0.007 | 0.025 | 0.043 | 0.19 | 0.19 |
| Chad | 0.05 | 0.009 | 0.025 | 0.041 | 0.19 | 0.19 |
| Comoros | 0.05 | 0.011 | 0.025 | 0.039 | 0.19 | 0.19 |
| Congo | 0.05 | 0.007 | 0.025 | 0.043 | 0.21 | 0.21 |
| Djibouti | 0.05 | 0.007 | 0.025 | 0.043 | 0.17 | 0.17 |
| DR Congo | 0.05 | 0.007 | 0.025 | 0.043 | 0.23 | 0.23 |
| Egypt | 0.08 | 0.009 | 0.025 | 0.071 | 0.321 | 0.321 |
| Equatorial Guinea | 0.05 | 0.009 | 0.025 | 0.041 | 0.21 | 0.21 |
| Eritrea | 0.05 | 0.007 | 0.025 | 0.043 | 0.17 | 0.17 |
| Eswatini | 0.05 | 0.012 | 0.025 | 0.038 | 0.172 | 0.172 |
| Ethiopia | 0.1 | 0.006 | 0.025 | 0.094 | 0.22 | 0.22 |
| Gabon | 0.05 | 0.009 | 0.025 | 0.041 | 0.21 | 0.21 |
| Gambia | 0.05 | 0.03 | 0.025 | 0.025 (floor) | 0.214 | 0.219 |
| Ghana | 0.05 | 0.009 | 0.025 | 0.041 | 0.252 | 0.252 |
| Guinea | 0.05 | 0.015 | 0.025 | 0.035 | 0.23 | 0.23 |
| Guinea-Bissau | 0.05 | 0.02 | 0.025 | 0.03 | 0.21 | 0.21 |
| Ivory Coast | 0.05 | 0.011 | 0.025 | 0.039 | 0.25 | 0.25 |
| Kenya | 0.1 | 0.011 | 0.025 | 0.089 | 0.24 | 0.24 |
| Lesotho | 0.05 | 0.011 | 0.025 | 0.039 | 0.172 | 0.172 |
| Liberia | 0.05 | 0.009 | 0.025 | 0.041 | 0.21 | 0.21 |
| Libya | 0.05 | 0.01 | 0.025 | 0.04 | 0.23 | 0.23 |
| Madagascar | 0.12 | 0.051 | 0.025 | 0.069 | 0.26 | 0.26 |
| Malawi | 0.05 | 0.008 | 0.025 | 0.042 | 0.194 | 0.194 |
| Mali | 0.05 | 0.011 | 0.025 | 0.039 | 0.23 | 0.23 |
| Mauritania | 0.05 | 0.015 | 0.025 | 0.035 | 0.19 | 0.19 |
| Mauritius | 0.05 | 0.01 | 0.025 | 0.04 | 0.18 | 0.18 |
| Morocco | 0.08 | 0.012 | 0.025 | 0.068 | 0.321 | 0.321 |
| Mozambique | 0.05 | 0.011 | 0.025 | 0.039 | 0.192 | 0.192 |
| Namibia | 0.16 | 0.03 | 0.025 | 0.13 | 0.3 | 0.3 |
| Niger | 0.05 | 0.038 | 0.025 | 0.025 (floor) | 0.19 | 0.203 |
| Nigeria | 0.08 | 0.013 | 0.025 | 0.067 | 0.284 | 0.284 |
| Rwanda | 0.05 | 0.008 | 0.025 | 0.042 | 0.194 | 0.194 |
| Sao Tome and Principe | 0.05 | 0.009 | 0.025 | 0.041 | 0.21 | 0.21 |
| Senegal | 0.1 | 0.09 | 0.025 | 0.025 (floor) | 0.3 | 0.315 |
| Seychelles | 0.05 | 0.006 | 0.025 | 0.044 | 0.175 | 0.175 |
| Sierra Leone | 0.05 | 0.009 | 0.025 | 0.041 | 0.214 | 0.214 |
| Somalia | 0.05 | 0.006 | 0.025 | 0.044 | 0.17 | 0.17 |
| South Africa | 0.18 | 0.13 | 0.025 | 0.05 | 0.39 | 0.39 |
| South Sudan | 0.05 | 0.007 | 0.025 | 0.043 | 0.17 | 0.17 |
| Sudan | 0.05 | 0.009 | 0.025 | 0.041 | 0.21 | 0.21 |
| Tanzania | 0.05 | 0.008 | 0.025 | 0.042 | 0.195 | 0.195 |
| Togo | 0.05 | 0.009 | 0.025 | 0.041 | 0.21 | 0.21 |
| Tunisia | 0.08 | 0.01 | 0.025 | 0.07 | 0.3 | 0.3 |
| Uganda | 0.05 | 0.009 | 0.025 | 0.041 | 0.2 | 0.2 |
| Zambia | 0.05 | 0.009 | 0.025 | 0.041 | 0.214 | 0.214 |
| Zimbabwe | 0.1 | 0.014 | 0.025 | 0.086 | 0.28 | 0.28 |
| Afghanistan | 0.03 | 0.007 | 0.03 | 0.03 (floor) | 0.34 | 0.347 |
| Armenia | 0.08 | 0.025 | 0.03 | 0.055 | 0.2 | 0.2 |
| Azerbaijan | 0.08 | 0.033 | 0.03 | 0.047 | 0.22 | 0.22 |
| Bahrain | 0.06 | 0.008 | 0.03 | 0.052 | 0.28 | 0.28 |
| Bangladesh | 0.02 | 0.005 | 0.03 | 0.02 (floor) | 0.37 | 0.375 |
| Bhutan | 0.12 | 0.007 | 0.03 | 0.113 | 0.23 | 0.23 |
| Brunei | 0.06 | 0.009 | 0.03 | 0.051 | 0.19 | 0.19 |
| Cambodia | 0.08 | 0.042 | 0.03 | 0.038 | 0.2 | 0.2 |
| China | 0.16 | 0.065 | 0.03 | 0.095 | 0.231 | 0.231 |
| Chinese Taipei | 0.22 | 0.203 | 0.03 | 0.03 (floor) | 0.252 | 0.265 |
| Georgia | 0.14 | 0.11 | 0.03 | 0.03 | 0.28 | 0.28 |
| Hong Kong | 0.12 | 0.017 | 0.03 | 0.103 | 0.21 | 0.21 |
| India | 0.02 | 0.005 | 0.02 (kabaddi) | 0.02 (floor) | 0.36 | 0.365 |
| Indonesia | 0.1 | 0.013 | 0.03 | 0.087 | 0.302 | 0.302 |
| Iran | 0.1 | 0.034 | 0.03 | 0.066 | 0.302 | 0.302 |
| Iraq | 0.06 | 0.009 | 0.03 | 0.051 | 0.26 | 0.26 |
| Israel | 0.14 | 0.083 | 0.03 | 0.057 | 0.292 | 0.292 |
| Japan | 0.22 | 0.201 | 0.03 | 0.03 (floor) | 0.321 | 0.332 |
| Jordan | 0.06 | 0.014 | 0.03 | 0.046 | 0.224 | 0.224 |
| Kazakhstan | 0.12 | 0.065 | 0.03 | 0.055 | 0.22 | 0.22 |
| Kuwait | 0.06 | 0.008 | 0.03 | 0.052 | 0.27 | 0.27 |
| Kyrgyzstan | 0.14 | 0.033 | 0.03 | 0.107 | 0.24 | 0.24 |
| Laos | 0.08 | 0.022 | 0.03 | 0.058 | 0.2 | 0.2 |
| Lebanon | 0.14 | 0.082 | 0.03 | 0.058 | 0.262 | 0.262 |
| Macau | 0.12 | 0.011 | 0.03 | 0.109 | 0.192 | 0.192 |
| Malaysia | 0.12 | 0.01 | 0.03 | 0.11 | 0.25 | 0.25 |
| Maldives | 0.06 | 0.005 | 0.03 | 0.055 | 0.24 | 0.24 |
| Mongolia | 0.2 | 0.16 | 0.03 | 0.04 | 0.25 | 0.25 |
| Myanmar | 0.08 | 0.032 | 0.03 | 0.048 | 0.222 | 0.222 |
| Nepal | 0.03 | 0.007 | 0.03 | 0.03 (floor) | 0.25 | 0.257 |
| North Korea | 0.1 | 0.01 | 0.03 | 0.09 | 0.19 | 0.19 |
| Oman | 0.06 | 0.007 | 0.03 | 0.053 | 0.27 | 0.27 |
| Pakistan | 0.03 | 0.004 | 0.03 | 0.03 (floor) | 0.38 | 0.384 |
| Philippines | 0.25 | 0.251 | 0.03 | 0.03 (floor) | 0.291 | 0.322 |
| Qatar | 0.06 | 0.008 | 0.03 | 0.052 | 0.27 | 0.27 |
| Saudi Arabia | 0.06 | 0.007 | 0.03 | 0.053 | 0.28 | 0.28 |
| Singapore | 0.1 | 0.016 | 0.03 | 0.084 | 0.215 | 0.215 |
| South Korea | 0.2 | 0.144 | 0.03 | 0.057 | 0.301 | 0.301 |
| Sri Lanka | 0.03 | 0.008 | 0.03 | 0.03 (floor) | 0.37 | 0.378 |
| Syria | 0.06 | 0.007 | 0.03 | 0.053 | 0.22 | 0.22 |
| Tajikistan | 0.1 | 0.022 | 0.03 | 0.078 | 0.22 | 0.22 |
| Thailand | 0.12 | 0.084 | 0.03 | 0.036 | 0.271 | 0.271 |
| Timor-Leste | 0.06 | 0.013 | 0.03 | 0.047 | 0.18 | 0.18 |
| Turkmenistan | 0.1 | 0.016 | 0.03 | 0.084 | 0.22 | 0.22 |
| United Arab Emirates | 0.06 | 0.011 | 0.03 | 0.049 | 0.28 | 0.28 |
| Uzbekistan | 0.1 | 0.021 | 0.03 | 0.079 | 0.24 | 0.24 |
| Vietnam | 0.08 | 0.006 | 0.03 | 0.074 | 0.26 | 0.26 |
| Yemen | 0.06 | 0.007 | 0.03 | 0.053 | 0.205 | 0.205 |
| Anguilla | 0.12 | 0.009 | 0.075 | 0.111 | 0.3 | 0.3 |
| Antigua and Barbuda | 0.08 | 0.009 | 0.075 | 0.075 (floor) | 0.32 | 0.324 |
| Aruba | 0.25 | 0.076 | 0.075 | 0.174 | 0.37 | 0.37 |
| Bahamas | 0.25 | 0.051 | 0.075 | 0.199 | 0.32 | 0.32 |
| Barbados | 0.08 | 0.009 | 0.075 | 0.075 (floor) | 0.34 | 0.344 |
| Belize | 0.15 | 0.019 | 0.075 | 0.131 | 0.28 | 0.28 |
| Bermuda | 0.1 | 0.018 | 0.075 | 0.082 | 0.32 | 0.32 |
| British Virgin Islands | 0.12 | 0.016 | 0.075 | 0.104 | 0.3 | 0.3 |
| Canada | 0.28 | 0.323 | 0.075 | 0.075 (floor) | 0.36 | 0.478 |
| Cayman Islands | 0.12 | 0.017 | 0.075 | 0.103 | 0.29 | 0.29 |
| Costa Rica | 0.08 | 0.009 | 0.075 | 0.075 (floor) | 0.28 | 0.284 |
| Cuba | 0.3 | 0.235 | 0.075 | 0.075 (floor) | 0.361 | 0.371 |
| Curacao | 0.25 | 0.096 | 0.075 | 0.154 | 0.37 | 0.37 |
| Dominica | 0.08 | 0.009 | 0.075 | 0.075 (floor) | 0.31 | 0.314 |
| Dominican Republic | 0.32 | 0.271 | 0.075 | 0.075 (floor) | 0.371 | 0.397 |
| El Salvador | 0.08 | 0.017 | 0.075 | 0.075 (floor) | 0.26 | 0.272 |
| Grenada | 0.08 | 0.009 | 0.075 | 0.075 (floor) | 0.31 | 0.314 |
| Guatemala | 0.08 | 0.016 | 0.075 | 0.075 (floor) | 0.26 | 0.271 |
| Haiti | 0.05 | 0.013 | 0.075 | 0.05 (floor) | 0.25 | 0.263 |
| Honduras | 0.08 | 0.017 | 0.075 | 0.075 (floor) | 0.28 | 0.292 |
| Jamaica | 0.14 | 0.013 | 0.075 | 0.127 | 0.4 | 0.4 |
| Mexico | 0.1 | 0.11 | 0.075 | 0.075 (floor) | 0.32 | 0.405 |
| Montserrat | 0.12 | 0.009 | 0.075 | 0.111 | 0.32 | 0.32 |
| Nicaragua | 0.2 | 0.143 | 0.075 | 0.075 (floor) | 0.32 | 0.338 |
| Panama | 0.2 | 0.112 | 0.075 | 0.088 | 0.34 | 0.34 |
| Puerto Rico | 0.3 | 0.265 | 0.075 | 0.075 (floor) | 0.342 | 0.382 |
| Saint Kitts and Nevis | 0.08 | 0.009 | 0.075 | 0.075 (floor) | 0.31 | 0.314 |
| Saint Lucia | 0.08 | 0.009 | 0.075 | 0.075 (floor) | 0.31 | 0.314 |
| Saint Vincent and the Grenadines | 0.08 | 0.009 | 0.075 | 0.075 (floor) | 0.31 | 0.314 |
| Trinidad and Tobago | 0.08 | 0.012 | 0.075 | 0.075 (floor) | 0.33 | 0.337 |
| Turks and Caicos Islands | 0.12 | 0.011 | 0.075 | 0.109 | 0.28 | 0.28 |
| United States | 0.34 | 0.381 | 0.075 | 0.075 (floor) | 0.425 | 0.541 |
| US Virgin Islands | 0.28 | 0.084 | 0.075 | 0.196 | 0.35 | 0.35 |
| Argentina | 0.14 | 0.075 | 0.035 | 0.065 | 0.401 | 0.401 |
| Bolivia | 0.08 | 0.008 | 0.035 | 0.072 | 0.26 | 0.26 |
| Brazil | 0.1 | 0.037 | 0.035 | 0.063 | 0.361 | 0.36 |
| Chile | 0.1 | 0.012 | 0.035 | 0.088 | 0.3 | 0.3 |
| Colombia | 0.1 | 0.019 | 0.035 | 0.081 | 0.32 | 0.32 |
| Ecuador | 0.08 | 0.008 | 0.035 | 0.072 | 0.3 | 0.3 |
| Guyana | 0.06 | 0.02 | 0.035 | 0.04 | 0.31 | 0.31 |
| Paraguay | 0.08 | 0.01 | 0.035 | 0.07 | 0.28 | 0.28 |
| Peru | 0.08 | 0.008 | 0.035 | 0.072 | 0.28 | 0.28 |
| Suriname | 0.06 | 0.015 | 0.035 | 0.045 | 0.21 | 0.21 |
| Uruguay | 0.1 | 0.038 | 0.035 | 0.062 | 0.36 | 0.36 |
| Venezuela | 0.25 | 0.178 | 0.035 | 0.072 | 0.39 | 0.39 |
| American Samoa | 0.32 | 0.146 | 0.07 | 0.174 | 0.36 | 0.36 |
| Australia | 0.22 | 0.118 | 0.12 (Australian rules) | 0.12 (floor) | 0.44 | 0.458 |
| Cook Islands | 0.25 | 0.216 | 0.07 | 0.07 (floor) | 0.35 | 0.386 |
| Fiji | 0.28 | 0.309 | 0.07 | 0.07 (floor) | 0.42 | 0.519 |
| Guam | 0.22 | 0.07 | 0.07 | 0.15 | 0.26 | 0.26 |
| New Caledonia | 0.14 | 0.014 | 0.07 | 0.126 | 0.28 | 0.28 |
| New Zealand | 0.3 | 0.294 | 0.07 | 0.07 (floor) | 0.5 | 0.564 |
| Papua New Guinea | 0.3 | 0.307 | 0.07 | 0.07 (floor) | 0.42 | 0.497 |
| Samoa | 0.32 | 0.366 | 0.07 | 0.07 (floor) | 0.38 | 0.496 |
| Solomon Islands | 0.08 | 0.013 | 0.07 | 0.07 (floor) | 0.26 | 0.263 |
| Tahiti | 0.14 | 0.017 | 0.07 | 0.123 | 0.28 | 0.28 |
| Tonga | 0.32 | 0.362 | 0.07 | 0.07 (floor) | 0.37 | 0.482 |
| Tuvalu | 0.2 | 0.012 | 0.07 | 0.188 | 0.285 | 0.285 |
| Vanuatu | 0.12 | 0.012 | 0.07 | 0.108 | 0.27 | 0.27 |

## Sources

Checked in the research session (2026-12-04):

- [Gallup, Football Retains Dominant Position as Favorite U.S. Sport (Feb 2024)](https://news.gallup.com/poll/610046/football-retains-dominant-position-favorite-sport.aspx)
- [Gallup, Football Top Sport; Soccer Inching Up (Aug 2026)](https://news.gallup.com/poll/714281/football-top-sport-soccer-inching.aspx)
- [CTV News, Canada's favourite sport to watch is hockey (Narrative Research, 2024)](https://ctvnews.ca/sports/canada-s-favourite-sport-to-watch-is-hockey-survey-shows-1.6859143)
- [Angus Reid Institute, NHL playoffs 2024](https://angusreid.org/nhl-playoffs-2024/)
- [YouGov, Japan: interest grows in MLB and the WBC (2026)](https://yougov.com/en-us/articles/54199-japan-interest-grows-in-mlb-wbc)
- [S&P Global, Asia-Pacific sports update 2026](https://www.spglobal.com/market-intelligence/en/news-insights/research/2026/08/asia-pacific-sports-update-2026-american-sports-remain-popular)
- [Philstar, NBA Asia: more than half of Filipinos are NBA fans (2022)](https://philstar.com/sports/2022/11/17/2224480/nba-asia-exec-more-half-filipinos-are-nba-fans)
- [Rakuten Insight, Ranking the popularity of basketball in Asia](https://rakuten.today/blog/ranking-popularity-basketball-asia.html)
- [Nielsen, 12% of Mexicans call themselves American football fans (2017)](https://www.nielsen.com/ja/insights/2017/12-por-ciento-de-los-mexicanos-se-declaran-aficionados-al-futbol-americano-convirtiendolo-en-el-tercer-deporte-mas-popular-del-pais)
- [YouGov, Global popularity of the NFL](https://yougov.com/articles/47184-global-popularity-of-the-nfl)
- [S&P Global, NFL football fans profiled](https://www.spglobal.com/market-intelligence/en/news-insights/research/nfl-football-fans-profiled)
- [Roy Morgan, AFL vs NRL TV audiences 2023-24](https://www.roymorgan.com/findings/9842-afl-vs-nrl-2023-24)
- [Roy Morgan, NRL supporters June 2024](https://www.roymorgan.com/findings/9681-nrl-supporters-june-2024)
- [World Rugby, rise in rugby interest in 2019 (Nielsen)](https://www.world.rugby/news/600417/new-report-highlights-global-rise-in-rugby-interest-in-2019)
- [SBS, Australia and NZ not among the top 10 rugby fan nations](https://www.sbs.com.au/news/aust-nz-not-among-top-10-rugby-union-fans)
- [Wikipedia, Basketball in Lithuania (2015 research, about 41%)](https://en.wikipedia.org/wiki/Basketball_in_Lithuania)
- [FIBA, national team games dominate Lithuania TV ratings](https://www.fiba.basketball/news/national-team-games-dominate-lithuania-tv-ratings)
- [World Rugby, men's Rugby World Cup 2027 schedule](https://www.world.rugby/news/1020949/mens-rugby-world-cup-2027-schedule-revealed-with-first-tickets-available-from-18-february)

Proxy signals (attendance, players per head, national-team standing, viewership) are named on each row; they are general knowledge of each league and team, not looked up row by row.
