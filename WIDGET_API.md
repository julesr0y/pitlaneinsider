# PitLane Insider — Widget API

JSON API designed to feed external widgets (such as **Scriptable** on iOS, iPadOS, and macOS) using PitLane Insider's live and historical F1 data.

## Base URL

```text
https://<your-domain>/api/widgets
```

- **CORS:** Enabled (`*`) on all `/api/widgets/*` routes.
- **Caching:** Responses include `Cache-Control: public, max-age=300` (5 minutes).
- **Rate Limiting:** 120 requests per 15-minute window per IP (`RateLimit-*` standard headers included).
- **Assets & Links:** All image URLs and deep-link `url` fields are returned as absolute URLs based on the request origin.

---

## Endpoints

### `GET /api/widgets`

Returns API metadata, current season, and the list of available endpoints and query parameters.

---

### `GET /api/widgets/overview`

Combined payload for dashboard/hub widgets in a single HTTP request (next race, last podium, championship standings, and AI predictions).

**Query parameters**

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `limit` | integer (`1–30`) | `5` | Number of entries returned for both driver and constructor standings. |
| `highlight` | string | — | Optional `driverId`, 3-letter code (e.g. `VER`), or `constructorId` to flag with `isHighlighted: true`. |

---

### `GET /api/widgets/next-race`

Returns the upcoming Grand Prix, its next session countdown timestamp, live session status, full weekend schedule, and asset URLs.

**Key response fields**

- `season` (`number`): Active championship year.
- `generatedAt` (`string`): ISO 8601 UTC generation timestamp.
- `nextRace` (`object | null`):
  - `id`, `round`, `name`, `country`, `circuitLayoutId`
  - `nextSessionName`, `nextSessionDate`, `nextSessionTime`, `nextSessionIso`, `hasSessionTime`
  - `isSessionLive` (`boolean`), `liveSessionName` (`string | null`)
  - `sessions` (`Array`): Ordered weekend sessions (`name`, `date`, `time`, `hasTime`, `isoStart`, `isLive`)
  - `assets`: `{ flagUrl, circuitUrl }`
  - `url`: Deep link (`/live` when a session is active, `/calendar` otherwise)

---

### `GET /api/widgets/standings`

Returns current season championship standings with team hex colors and point gaps to the leader.

**Query parameters**

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `type` | `all` \| `drivers` \| `constructors` | `all` | Filter which championship table(s) to include. |
| `limit` | integer (`1–30`) | `5` | Maximum number of rows per table. |
| `highlight` | string | — | Optional `driverId`, 3-letter abbreviation, or `constructorId` to flag with `isHighlighted: true`. |

**Key response fields**

- `driverLeader`, `drivers[]`: `{ position, driverId, firstName, lastName, abbreviation, permanentNumber, constructorId, color, points, gapToLeader, isHighlighted }`
- `constructorLeader`, `constructors[]`: `{ position, constructorId, name, color, points, gapToLeader, logoUrl, isHighlighted }`
- `url`: Deep link to `/standings`.

---

### `GET /api/widgets/predictions`

Returns the AI prediction summary for the upcoming Grand Prix (pole and race win favourites with team colors and weather data).

**Key response fields**

- `isAvailable` (`boolean`): `false` when the upstream prediction engine is temporarily unavailable.
- `grandPrix`, `isQualifyingDone`, `isSeasonOver`, `hasPracticeData`, `weather`
- `pole[]`, `win[]`: Prediction entries enriched with `color` (hex string).
- `url`: Deep link to `/predictions`.

---

### `GET /api/widgets/news`

Returns the latest Formula 1 news articles aggregated from configured feeds alongside the last completed race podium.

**Query parameters**

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `limit` | integer (`1–20`) | `4` | Maximum number of news articles to return. |

**Key response fields**

- `lastPodium`: `{ raceId, year, name, country, flagUrl, podium[], url }`
- `articles[]`: `{ title, link, source, pubDate, timestamp, imageUrl }`
- `url`: Deep link to `/news`.

---

## Error Responses

Errors return HTTP `500` (or `429` when rate-limited) with a JSON body:

```json
{
  "error": "Internal Server Error",
  "endpoint": "/api/widgets/next-race",
  "message": "Failed to retrieve widget data."
}
```

---

## Ready-to-Use Scriptable Widgets

Scripts are hosted under `public/widgets/` (served statically at `/widgets/<filename>`):

- **[nextRaceWidget.js](public/widgets/nextRaceWidget.js)** (`/widgets/nextRaceWidget.js`) — Next Grand Prix countdown, weekend schedule, live session badge, and Top 3 drivers standings (supports `small`, `medium`, `large`, and Lock Screen `accessoryInline`, `accessoryRectangular`, `accessoryCircular`, with local offline cache).
  - Optional `widgetParameter` formats:
    - `VER` (highlight a driver in the Large standings section)
    - `https://your-host` (use a custom PitLane Insider instance)
    - `https://your-host|VER` (both custom host and highlighted driver)

---

## Quick Scriptable Example

```javascript
const req = new Request("https://pitlaneinsider.alwaysdata.net/api/widgets/next-race");
const data = await req.loadJSON();

const widget = new ListWidget();
widget.backgroundColor = new Color("#191919");
widget.url = data.nextRace?.url;

const title = widget.addText(data.nextRace ? data.nextRace.name : "Off-season");
title.textColor = Color.white();
title.font = Font.boldSystemFont(14);

if (data.nextRace?.nextSessionIso) {
  const subtitle = widget.addText(data.nextRace.nextSessionName);
  subtitle.textColor = new Color("#058785");
  subtitle.font = Font.mediumSystemFont(11);

  const countdown = widget.addDate(new Date(data.nextRace.nextSessionIso));
  countdown.applyRelativeStyle();
  countdown.textColor = new Color("#d1d5db");
  countdown.font = Font.systemFont(12);
}

Script.setWidget(widget);
Script.complete();
```
