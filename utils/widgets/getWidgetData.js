const config = require('../../config.json');
const tailwindConfig = require('../../tailwind.config');
const getHomeData = require('../home/getHomeData');
const getNews = require('../news/getNews');
const getPredictionsSummary = require('../predictions/getPredictionsSummary');
const allRaces = require('../../data/f1db/f1db-races.json');

const TEAM_COLORS = tailwindConfig.theme.extend.colors;

/**
 * @description Resolves a constructor hex color from the Tailwind theme palette.
 * @param {string} constructorId - F1DB constructor identifier.
 * @returns {string} Hex color string or configured fallback color.
 */
function resolveConstructorColor(constructorId) {
    if (!constructorId) return config.widgetsApi.fallbackColor;
    const color = TEAM_COLORS[constructorId];
    if (typeof color === 'string' && color.startsWith('#')) {
        return color;
    }
    return config.widgetsApi.fallbackColor;
}

/**
 * @description Builds an absolute URL from a base origin and a relative path.
 * @param {string} baseUrl - Base origin URL (e.g. https://example.com).
 * @param {string|null} assetPath - Relative asset path or existing absolute URL.
 * @returns {string|null} Absolute URL or null when assetPath is empty.
 */
function buildAssetUrl(baseUrl, assetPath) {
    if (!assetPath) return null;
    if (assetPath.startsWith('http://') || assetPath.startsWith('https://')) {
        return assetPath;
    }
    const normalizedBase = baseUrl.replace(/\/+$/, '');
    const normalizedPath = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
    return `${normalizedBase}${normalizedPath}`;
}

/**
 * @description Clamps an integer query limit within configured bounds.
 * @param {string|number|undefined} rawValue - Raw limit value from query parameters.
 * @param {number} defaultValue - Fallback value when rawValue is invalid.
 * @param {number} maxValue - Upper bound allowed for the limit.
 * @returns {number} Sanitized positive integer limit.
 */
function parsePositiveLimit(rawValue, defaultValue, maxValue) {
    const parsed = Number.parseInt(rawValue, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
        return defaultValue;
    }
    return Math.min(parsed, maxValue);
}

/**
 * @description Converts an F1DB date and optional UTC time into an ISO 8601 timestamp.
 * @param {string|null} dateStr - ISO calendar date (YYYY-MM-DD).
 * @param {string|null} timeStr - UTC time string (HH:MM:SS).
 * @returns {string|null} ISO 8601 UTC string or null when dateStr is missing.
 */
function toIsoTimestamp(dateStr, timeStr) {
    if (!dateStr) return null;
    const suffix = timeStr ? `T${timeStr}Z` : 'T00:00:00Z';
    const timestamp = Date.parse(`${dateStr}${suffix}`);
    if (Number.isNaN(timestamp)) return null;
    return new Date(timestamp).toISOString();
}

/**
 * @description Extracts ordered weekend sessions and live status for a given race record.
 * @param {Object|undefined} raceRecord - Raw F1DB race entry.
 * @param {number} nowMs - Current epoch timestamp in milliseconds.
 * @returns {{sessions: Object[], isSessionLive: boolean, liveSessionName: string|null}} Weekend sessions and live status.
 */
function buildRaceSessions(raceRecord, nowMs) {
    if (!raceRecord) {
        return { sessions: [], isSessionLive: false, liveSessionName: null };
    }

    const rawSessions = [
        { name: 'FP1', date: raceRecord.freePractice1Date, time: raceRecord.freePractice1Time, durationMs: config.widgetsApi.sessionLiveDurationMs },
        { name: 'FP2', date: raceRecord.freePractice2Date, time: raceRecord.freePractice2Time, durationMs: config.widgetsApi.sessionLiveDurationMs },
        { name: 'FP3', date: raceRecord.freePractice3Date, time: raceRecord.freePractice3Time, durationMs: config.widgetsApi.sessionLiveDurationMs },
        { name: 'Sprint Qualifying', date: raceRecord.sprintQualifyingDate, time: raceRecord.sprintQualifyingTime, durationMs: config.widgetsApi.sessionLiveDurationMs },
        { name: 'Sprint', date: raceRecord.sprintRaceDate, time: raceRecord.sprintRaceTime, durationMs: config.widgetsApi.sessionLiveDurationMs },
        { name: 'Qualifications', date: raceRecord.qualifyingDate, time: raceRecord.qualifyingTime, durationMs: config.widgetsApi.sessionLiveDurationMs },
        { name: 'Race', date: raceRecord.date, time: raceRecord.time, durationMs: config.widgetsApi.raceLiveDurationMs },
    ];

    let liveSessionName = null;

    const sessions = rawSessions
        .filter(session => Boolean(session.date))
        .map(session => {
            const isoStart = toIsoTimestamp(session.date, session.time);
            const hasTime = Boolean(session.time);
            const startMs = isoStart ? Date.parse(isoStart) : null;
            const isLive = hasTime && startMs !== null && nowMs >= startMs && nowMs <= startMs + session.durationMs;

            if (isLive && !liveSessionName) {
                liveSessionName = session.name;
            }

            return {
                name: session.name,
                date: session.date,
                time: session.time || null,
                hasTime,
                isoStart,
                isLive,
            };
        });

    return {
        sessions,
        isSessionLive: Boolean(liveSessionName),
        liveSessionName,
    };
}

/**
 * @description Formats the next race payload for Scriptable widgets.
 * @param {Object|null} nextRaceInfo - Next race object from getHomeData.
 * @param {string} baseUrl - Base origin URL for absolute links and assets.
 * @returns {Object|null} Formatted next race widget payload or null if season ended.
 */
function formatNextRacePayload(nextRaceInfo, baseUrl) {
    if (!nextRaceInfo) return null;

    const raceRecord = allRaces.find(race => race.id === nextRaceInfo.id);
    const { sessions, isSessionLive, liveSessionName } = buildRaceSessions(raceRecord, Date.now());
    const nextSessionIso = toIsoTimestamp(nextRaceInfo.nextSessionDate, nextRaceInfo.nextSessionTime);

    return {
        id: nextRaceInfo.id,
        round: raceRecord ? raceRecord.round : null,
        name: nextRaceInfo.name,
        country: nextRaceInfo.country,
        circuitLayoutId: nextRaceInfo.circuitLayoutId,
        nextSessionName: nextRaceInfo.nextSessionName,
        nextSessionDate: nextRaceInfo.nextSessionDate,
        nextSessionTime: nextRaceInfo.nextSessionTime || null,
        nextSessionIso,
        hasSessionTime: nextRaceInfo.hasSessionTime,
        isSessionLive,
        liveSessionName,
        sessions,
        assets: {
            flagUrl: nextRaceInfo.country ? buildAssetUrl(baseUrl, `/img/countryFlags/${nextRaceInfo.country}.svg`) : null,
            circuitUrl: nextRaceInfo.circuitLayoutId ? buildAssetUrl(baseUrl, `/img/circuits/${nextRaceInfo.circuitLayoutId}.svg`) : null,
        },
        url: buildAssetUrl(baseUrl, isSessionLive ? '/live' : '/calendar'),
    };
}

/**
 * @description Formats driver standings entries for widget consumption.
 * @param {Object[]} standings - Driver standings from getHomeData.
 * @param {number} limit - Maximum number of entries to return.
 * @param {string|null} highlight - Optional driverId or abbreviation to flag.
 * @returns {Object[]} Formatted driver standings array.
 */
function formatDriverStandings(standings, limit, highlight) {
    const leaderPoints = standings[0] ? standings[0].points : 0;
    const normalizedHighlight = highlight ? highlight.toLowerCase() : null;

    return standings.slice(0, limit).map(entry => {
        const driver = entry.driver || {};
        const abbreviation = driver.threeLetterCode || (entry.lastName ? entry.lastName.substring(0, 3).toUpperCase() : '');
        const isHighlighted = Boolean(
            normalizedHighlight &&
            (entry.driverId.toLowerCase() === normalizedHighlight || abbreviation.toLowerCase() === normalizedHighlight)
        );

        return {
            position: entry.position,
            driverId: entry.driverId,
            firstName: driver.firstName || '',
            lastName: entry.lastName,
            abbreviation,
            permanentNumber: driver.permanentNumber || null,
            constructorId: entry.constructorId,
            color: resolveConstructorColor(entry.constructorId),
            points: entry.points,
            gapToLeader: leaderPoints - entry.points,
            isHighlighted,
        };
    });
}

/**
 * @description Formats constructor standings entries for widget consumption.
 * @param {Object[]} standings - Constructor standings from getHomeData.
 * @param {number} limit - Maximum number of entries to return.
 * @param {string|null} highlight - Optional constructorId to flag.
 * @param {string} baseUrl - Base origin URL for constructor logo assets.
 * @returns {Object[]} Formatted constructor standings array.
 */
function formatConstructorStandings(standings, limit, highlight, baseUrl) {
    const leaderPoints = standings[0] ? standings[0].points : 0;
    const normalizedHighlight = highlight ? highlight.toLowerCase() : null;

    return standings.slice(0, limit).map(entry => {
        const isHighlighted = Boolean(normalizedHighlight && entry.constructorId.toLowerCase() === normalizedHighlight);

        return {
            position: entry.position,
            constructorId: entry.constructorId,
            name: entry.name,
            color: resolveConstructorColor(entry.constructorId),
            points: entry.points,
            gapToLeader: leaderPoints - entry.points,
            logoUrl: buildAssetUrl(baseUrl, `/img/constructors/${entry.constructorId}.webp`),
            isHighlighted,
        };
    });
}

/**
 * @description Formats the last completed race podium payload.
 * @param {Object|null} lastPodiumLocalisation - Last race metadata from getHomeData.
 * @param {Object[]} lastPodium - Top 3 finishers from getHomeData.
 * @param {string} baseUrl - Base origin URL for flag and deep-link URLs.
 * @returns {Object|null} Formatted last podium object or null when unavailable.
 */
function formatLastPodium(lastPodiumLocalisation, lastPodium, baseUrl) {
    if (!lastPodiumLocalisation) return null;

    return {
        raceId: lastPodiumLocalisation.id,
        year: lastPodiumLocalisation.year,
        name: lastPodiumLocalisation.name,
        country: lastPodiumLocalisation.country,
        flagUrl: lastPodiumLocalisation.country ? buildAssetUrl(baseUrl, `/img/countryFlags/${lastPodiumLocalisation.country}.svg`) : null,
        podium: lastPodium.map(entry => ({
            position: entry.position,
            driverId: entry.driverId,
            driverName: entry.driverName,
            abbreviation: entry.abbreviation,
        })),
        url: buildAssetUrl(baseUrl, '/calendar'),
    };
}

/**
 * @description Returns the next race widget payload.
 * @async
 * @param {string} baseUrl - Base origin URL of the request.
 * @returns {Promise<Object>} Next race API response object.
 */
async function getNextRaceWidgetData(baseUrl) {
    try {
        const { homeData } = await getHomeData();
        return {
            season: config.currentYear,
            generatedAt: new Date().toISOString(),
            nextRace: formatNextRacePayload(homeData.nextRaceInfo, baseUrl),
        };
    } catch (error) {
        throw new Error('getNextRaceWidgetData failed', { cause: error });
    }
}

/**
 * @description Returns championship standings widget payload with optional filtering.
 * @async
 * @param {string} baseUrl - Base origin URL of the request.
 * @param {Object} [options={}] - Query filter options.
 * @param {string} [options.type] - Filter type (all, drivers, or constructors).
 * @param {string|number} [options.limit] - Maximum number of entries per table.
 * @param {string} [options.highlight] - Optional driver or constructor identifier to highlight.
 * @returns {Promise<Object>} Standings API response object.
 */
async function getStandingsWidgetData(baseUrl, options = {}) {
    try {
        const { homeData } = await getHomeData();
        const type = config.widgetsApi.validStandingTypes.includes(options.type) ? options.type : 'all';
        const limit = parsePositiveLimit(options.limit, config.widgetsApi.defaultStandingsLimit, config.widgetsApi.maxStandingsLimit);
        const highlight = typeof options.highlight === 'string' && options.highlight.trim() ? options.highlight.trim() : null;

        const payload = {
            season: config.currentYear,
            generatedAt: new Date().toISOString(),
            type,
            limit,
            url: buildAssetUrl(baseUrl, '/standings'),
        };

        if (type === 'all' || type === 'drivers') {
            payload.driverLeader = homeData.driverLeader;
            payload.drivers = formatDriverStandings(homeData.driverStandings, limit, highlight);
        }

        if (type === 'all' || type === 'constructors') {
            payload.constructorLeader = homeData.constructorLeader;
            payload.constructors = formatConstructorStandings(homeData.constructorStandings, limit, highlight, baseUrl);
        }

        return payload;
    } catch (error) {
        throw new Error('getStandingsWidgetData failed', { cause: error });
    }
}

/**
 * @description Returns AI prediction summary widget payload for the upcoming Grand Prix.
 * @async
 * @param {string} baseUrl - Base origin URL of the request.
 * @returns {Promise<Object>} Predictions API response object.
 */
async function getPredictionsWidgetData(baseUrl) {
    try {
        const summary = await getPredictionsSummary();

        if (!summary.isAvailable) {
            return {
                season: config.currentYear,
                generatedAt: new Date().toISOString(),
                isAvailable: false,
                url: buildAssetUrl(baseUrl, '/predictions'),
            };
        }

        return {
            season: config.currentYear,
            generatedAt: new Date().toISOString(),
            isAvailable: true,
            grandPrix: summary.grandPrix,
            isQualifyingDone: summary.isQualifyingDone,
            isSeasonOver: summary.isSeasonOver,
            hasPracticeData: summary.hasPracticeData,
            weather: summary.weather,
            pole: summary.pole.map(item => ({
                ...item,
                color: resolveConstructorColor(item.constructorId),
            })),
            win: summary.win.map(item => ({
                ...item,
                color: resolveConstructorColor(item.constructorId),
            })),
            url: buildAssetUrl(baseUrl, '/predictions'),
        };
    } catch (error) {
        throw new Error('getPredictionsWidgetData failed', { cause: error });
    }
}

/**
 * @description Returns latest Formula 1 news articles and last podium for widget display.
 * @async
 * @param {string} baseUrl - Base origin URL of the request.
 * @param {string|number} [rawLimit] - Optional maximum number of articles.
 * @returns {Promise<Object>} News and last podium API response object.
 */
async function getNewsWidgetData(baseUrl, rawLimit) {
    try {
        const limit = parsePositiveLimit(rawLimit, config.widgetsApi.defaultNewsLimit, config.widgetsApi.maxNewsLimit);
        const [articles, { homeData }] = await Promise.all([getNews(), getHomeData()]);

        return {
            season: config.currentYear,
            generatedAt: new Date().toISOString(),
            limit,
            lastPodium: formatLastPodium(homeData.lastPodiumLocalisation, homeData.lastPodium, baseUrl),
            articles: articles.slice(0, limit).map(article => ({
                title: article.title,
                link: article.link,
                source: article.source,
                pubDate: article.pubDate,
                timestamp: article.timestamp,
                imageUrl: buildAssetUrl(baseUrl, article.enclosure ? article.enclosure.url : null),
            })),
            url: buildAssetUrl(baseUrl, '/news'),
        };
    } catch (error) {
        throw new Error('getNewsWidgetData failed', { cause: error });
    }
}

/**
 * @description Returns a combined hub payload aggregating next race, standings, last podium, and predictions.
 * @async
 * @param {string} baseUrl - Base origin URL of the request.
 * @param {Object} [options={}] - Optional standings filter options.
 * @param {string|number} [options.limit] - Maximum number of standings entries.
 * @param {string} [options.highlight] - Optional driver or constructor identifier to highlight.
 * @returns {Promise<Object>} Combined widget overview response object.
 */
async function getOverviewWidgetData(baseUrl, options = {}) {
    try {
        const limit = parsePositiveLimit(options.limit, config.widgetsApi.defaultStandingsLimit, config.widgetsApi.maxStandingsLimit);
        const highlight = typeof options.highlight === 'string' && options.highlight.trim() ? options.highlight.trim() : null;

        const [{ homeData }, predictions] = await Promise.all([
            getHomeData(),
            getPredictionsWidgetData(baseUrl),
        ]);

        return {
            season: config.currentYear,
            generatedAt: new Date().toISOString(),
            nextRace: formatNextRacePayload(homeData.nextRaceInfo, baseUrl),
            lastPodium: formatLastPodium(homeData.lastPodiumLocalisation, homeData.lastPodium, baseUrl),
            standings: {
                driverLeader: homeData.driverLeader,
                constructorLeader: homeData.constructorLeader,
                drivers: formatDriverStandings(homeData.driverStandings, limit, highlight),
                constructors: formatConstructorStandings(homeData.constructorStandings, limit, highlight, baseUrl),
            },
            predictions,
            url: buildAssetUrl(baseUrl, '/'),
        };
    } catch (error) {
        throw new Error('getOverviewWidgetData failed', { cause: error });
    }
}

module.exports = {
    resolveConstructorColor,
    buildAssetUrl,
    parsePositiveLimit,
    toIsoTimestamp,
    buildRaceSessions,
    getNextRaceWidgetData,
    getStandingsWidgetData,
    getPredictionsWidgetData,
    getNewsWidgetData,
    getOverviewWidgetData,
};
