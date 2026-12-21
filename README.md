# Marine Names

A coastal reference desk for scientific names. Look up any scientific name or AphiaID in the **World Register of Marine Species (WoRMS)**, resolve synonyms to the accepted name, and inspect the classification, reported distributions and literature sources.

**Published tool:** https://coolcode.ca/marinenames/

**Repository:** https://github.com/jsdyer/marinenames

<!-- coolcode:guide -->
Pick two familiar marine names or try Surprise me. The diagram finds the most specific group that appears in both saved classifications. Try the two Dungeness crab names to see how an older name leads to the same accepted species. Copy a link to your pair, open either record or search the full register by scientific name or AphiaID. Choose Compare coasts to see when observers recorded harbour seals near Vancouver and Glasgow. Search for another town or open a different species from the register. Counts reflect survey effort and may be incomplete.
In What lives here? choose Mammals to see shared Vancouver and Halifax species. Try Bivalves, then use By year to explore when a species was recorded. Change either place and the dates for your own live search.
<!-- /coolcode:guide -->

## Use the tool

Open **Explore groups** below a pair to keep the first name and choose another member of a shared group. For example, start with the giant Pacific octopus and look for the blue mussel among the molluscs. Each count covers other taxa in the selected capture. A species with an earlier name appears once, using its accepted record where available. When several consecutive ranks give the same options, the most specific label is shown. Browse a different capture to see its own choices. You can also filter the shelf, open a saved record and use it on either side of your comparison. Both paths reuse the existing pair link and work without a live lookup.

- Begin with the comparison. The December 4, 2026 edition has 23 name records for 21 accepted species, including earlier names for the Dungeness crab and giant Pacific octopus. The five questions are editorial introductions. The common labels are aids to browsing and can vary by region.
- Choose any pair. The diagram matches numeric WoRMS identifiers along the classification paths and displays the most specific shared group below the root. It uses the accepted record when that record is on the same shelf. This is a taxonomic comparison. It does not estimate genetic distance or when groups diverged. Open either side to read its full classification and linked evidence.
- **Copy pair link** includes only the two public record IDs and the saved edition. Common-name filtering searches the list on screen, including configured aliases. The full live register accepts scientific names or IDs.

- Enter a scientific name, such as `Mytilus edulis`, or a positive numeric AphiaID. Exact matching is the default. Prefix search is explicit, rather than firing requests as you type.
- Marine-only and living-only filters apply to name searches. An AphiaID directly retrieves that record regardless of these name-search filters.
- Select a result to load its classification, other names, reported distributions and sources. A link and a fresh-lookup button lead from a synonym to its accepted name.
- Initial search and synonym pages contain at most 50 provider records. **Load next 50** follows the API’s `offset` parameter; the tool does not impose a fixed number of species.
- Saved examples are genuine WoRMS responses, collected on the dates printed beside the record. The capture selector reads all entries from `web/data/index.json`. Each new refresh retains earlier captures with their original coverage.
- **Save record JSON** preserves the selected complete record plus its retrieved date and section errors, if any. **Save name CSV** exports its identifying name fields, status, source URL and dates. Imports stay in this tab and do not send a file to WoRMS.

## Compare coasts

Open [Compare coasts](https://coolcode.ca/marinenames/#coasts), choose a name and press **Compare records**. The two default areas centre on Vancouver, Canada and Glasgow, Scotland. Try Edinburgh or search for another town by name using **Find another town or city worldwide**. Verify the region in the matches. Other location accepts decimal latitude and longitude. For a species outside the shelf, open a live WoRMS record and choose **Compare coasts** in its actions. A synonym goes to its accepted AphiaID when available.

- Both areas have the same nominal width. The tool builds approximate WGS84 boxes using 111.2 km per degree of latitude and scaling longitude by the cosine of centre latitude. Boxes can include land and neighbouring countries or overlap. Poles and the date line cannot be crossed. Narrow the width or move the centre in those cases.
- The chart counts annual **presence records**. One animal can be recorded repeatedly. Survey effort, publishing delays and how much sea each box contains affect results. Higher counts do not establish abundance. A dash indicates no dated records returned. Years without records in either area are omitted. Range presets end at the latest year in either area. Higher taxa can include descendants.
- Each comparison is live and manual. The **year range** changes locally. A failed comparison leaves the previous result labelled. The JSON export includes all dated counts, box coordinates, retrieval time, both provider URLs and citations and usage terms for contributing datasets. Dataset metadata covers the full search, including any undated material.

### Reusable public lookups

- [OBIS API v3](https://api.obis.org/) uses `GET https://api.obis.org/v3/statistics/years` and `GET https://api.obis.org/v3/dataset`, with identical `taxonid` (WoRMS AphiaID) and `geometry` (WKT polygon, longitude first) parameters. Join on the exact query, keep `year` and `records` plus dataset `id`, `title`, `citation`, and `intellectualrights`. Cite OBIS and each dataset. Some restrict reuse to noncommercial purposes. Check [data policy](https://manual.obis.org/policy.html) and [citations](https://manual.obis.org/citing). Use the aggregate counts and source links for other noncommercial marine exhibits.
- [Open-Meteo geocoding](https://open-meteo.com/en/docs/geocoding-api) uses `GET https://geocoding-api.open-meteo.com/v1/search` with `name`, `count` and `language`. GeoNames via Open-Meteo, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Keep the town, administrative area and country beside decimal coordinates for disambiguation in other location tools. This is the [free noncommercial service](https://open-meteo.com/en/terms). Confirm terms before changing the business model.
- Both APIs worked without signup or keys from the browser origin on 2026-12-12. No automated collection or background provider requests are needed. OBIS receives the public coordinates as boxes with a taxon ID only on comparison. Place text goes to Open-Meteo only when submitted. Requests omit cookies and referrer. Neither service receives the imported file. Search inputs stay out of share links.

## Expand or customize

Set `coasts.initialName` in `web/config.json` to a saved scientific name, `coasts.widthKm` to the default box width and `coasts.placeLimit` to a result count from 1 to 100. Add city centres to `coasts.centres` as objects with `label`, `lat` and `lon`. Keep at least two centres. The first two start selected. Browser requests and calculations are in `web/coast-model.mjs` and rendering is in `web/coasts.mjs`. No WoRMS refresh is needed for these edits.

1. Edit `web/config.json`. Add objects to `startingNames`, for example:
   ```json
   {"name": "Patella vulgata", "label": "Common limpet"}
   ```
   `label` is your optional shelf label, not a new taxonomic claim. Any number of selected names can be configured; use a small personal selection, not a whole-register harvest. Arbitrary visitor searches already work without editing this list.
   Add an optional `alias` to help common-name searches. Each optional `pairs` item takes two scientific names in `names`, a `question` button label and a short `hint`. A pair appears only when both names occur in the chosen edition.
2. The same config holds `marineOnly`, `extantOnly`, `timeoutMs`, `requestGapMs` and `maxImportBytes`. Request spacing has a minimum of 1,000 ms as a conservative application choice, not a claimed WoRMS rate allowance. The documented provider page does not publish a numeric API quota. The API base is validated against the official HTTPS service.
3. Run `python3 scripts/refresh.py` from this repository. It reads all configured exact names, fetches each evidence section and follows synonym pagination. If any source fetch or validation fails, it exits without replacing the current manifest. Successful refreshes add a uniquely named JSON file in `web/data/captures/` and prepend its entry to `web/data/index.json`; earlier files remain unchanged.
4. Run the checks below. Review the new JSON, dates and source citations. Commit `web/config.json`, the newly created capture index, its matching directory of individual evidence files and `web/data/index.json`. Do not commit `dist/`.
5. Push the reviewed change to `main`; **Marine Names · Check and publish** builds and deploys GitHub Pages. The default build makes no network requests. You can run that workflow manually to republish committed files; it does not refresh WoRMS. No scheduled harvesting is configured.

New editions use schema 2. The small index carries the two classification paths needed for any comparison. Full evidence loads for one selected record at a time. Original single-file editions and portable individual exports retain schema 1.

The app’s layout and interaction code are `web/index.html`, `web/style.css`, `web/app.mjs`; API input handling, provenance validation, CSV and response adapters are in `web/model.mjs`. Metadata for the CoolCode catalogue is `tool.json`.

## Sources, attribution and limits

- [WoRMS webservice](https://www.marinespecies.org/aphia.php?p=webservice) explicitly supports resolving accepted names, synonyms, classifications, sources and distributions for other applications. [REST API documentation](https://www.marinespecies.org/rest/) and [OpenAPI schema](https://www.marinespecies.org/rest/api-docs/openapi.yaml) describe the operations used here.
- **No registration or API key is required** for these public REST lookups. WoRMS asks application authors to let `info@marinespecies.org` know about use of the service so they can add the application to their user list. This is a notification request, not a key gate. This project has not sent that email on your behalf.
- [WoRMS terms and citation guidance](https://www.marinespecies.org/about.php#terms): page text is CC BY unless individually stated otherwise. The entire database must not be redistributed without prior written agreement; this app only keeps a small configurable set of selected name records. It includes no WoRMS photographs, whose default image license differs.
- **WoRMS Editorial Board (2026). World Register of Marine Species. Available from https://www.marinespecies.org at VLIZ. doi:10.14284/170.** The app preserves the individually authored citation supplied with each taxon, including MolluscaBase attribution where returned. Access/retrieval dates are displayed with the record.
- A record’s `modified` date is not the date an organism was observed and not necessarily the date its name changed. Synonym status and relationships are a current snapshot, not a reconstruction of historical taxonomy.
- Distribution records preserve locality, parent geography, record status, review quality, establishment/occurrence and invasiveness where supplied. Missing values remain unknown. A zero count means no distributions were returned for that name; it does not mean the species has no geographic range. No map or inferred coordinates are manufactured.
- Some evidence requests may fail independently. The main name record stays usable, affected sections are explicitly marked unavailable, and the exported receipt keeps those errors. A failed search preserves the prior results. There is no proxy or anti-bot challenge bypass; the app links to the original provider.

Live name lookup was checked on 2026-11-23: HTTP 200, JSON, `Access-Control-Allow-Origin: *`. The saved specimens were fetched from all four evidence endpoints on that date. Actual browser checks are performed separately; API availability can change.

## Privacy

An explicit live lookup sends the name or ID and the visitor’s network connection information to WoRMS. API requests omit credentials and referrer information. No API secrets exist in the application. Saved snapshots load from the same site. Search results and imported records are kept in memory only; reload clears them. Clicking an external source opens its website. CoolCode’s shared anonymous visit counter remains part of the standard template.

## Check and build

Requires Python 3.12+ and Node 24 in CI; no application dependencies.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
```

These checks validate arbitrary input, expanded configuration, pagination, source errors, date/provenance handling, safe CSV, import schema and an offline build. CI installs its test-only Playwright dependency and runs `python3 tests/browser_smoke.py` against recorded real-provider fixtures. It checks working searches, error retention, exports/imports, safe text rendering and 390 px layout without sending CI traffic to WoRMS. Preview `dist/` through the project’s managed preview workflow.

## [What lives here?](https://coolcode.ca/marinenames/#species)

The December 2026 educational example uses two 50 km boxes around Vancouver and Halifax for 2000–2025. It retains derived counts with credited sources, no individual occurrence positions. Select an area, use place search or custom public coordinates, and optionally bound the dates. **Find species** sends two polygons and dates to [OBIS](https://api.obis.org/). Filters then run locally. **By year** selects the species and locations on Compare coasts. Submit there for the whole historical series. Live query coordinates stay out of the URL.

The [OBIS checklist](https://api.obis.org/v3/checklist) and dataset endpoints use matching `geometry`, `startdate` and `enddate`. We filter returned taxa to accepted marine species with positive record counts, joined by accepted WoRMS AphiaID. Totals refer to species passing these filters, not the API’s approximate taxon count. A large response at the request limit triggers a request to shrink the area. A record can cover a bird, estuarine species or freshwater visitor, and does not establish present occupancy. A missing record never establishes absence. Overlapping boxes can count the same records. Some familiar names have editorial English labels.

OBIS (2026) Ocean Biodiversity Information System. Intergovernmental Oceanographic Commission of UNESCO. https://obis.org. Retrieved 13 December 2026. Each coast’s contributing dataset citations, publisher links, terms, exact geometry and queries accompany the results and the [saved example](https://coolcode.ca/marinenames/data/species.json). Records have been filtered, grouped and presented side by side for noncommercial education. Check each dataset's licence when reusing counts, including CC BY-NC conditions. [OBIS citation guidance](https://manual.obis.org/citing).

To prepare a new example, review the two labels, square width, dates, timeout and response limit under `coasts.checklist` in `web/config.json`. Run `node scripts/species.mjs` with Node 24. Review attributions and rights before publishing. Keep the dated example available if changing the selection. Update the comparison counts in tests to match an intentionally reviewed new edition. This fixed historical example requires no scheduled service or new key.
