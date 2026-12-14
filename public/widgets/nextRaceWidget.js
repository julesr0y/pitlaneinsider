// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: teal; icon-glyph: flag-checkered;

const WIDGET_CONFIG = {
    defaultBaseUrl: 'https://pitlaneinsider.alwaysdata.net',
    overviewPath: '/api/widgets/overview',
    standingsLimit: 3,
    requestTimeoutSeconds: 10,
    refreshIntervalMinutes: 30,
    cacheFilename: 'pitlaneinsider-next-race-cache.json',
    colors: {
        backgroundTop: '#191919',
        backgroundBottom: '#111111',
        cardBackground: '#262626',
        accent: '#058785',
        live: '#E80020',
        textPrimary: '#FFFFFF',
        textSecondary: '#D1D5DB',
        textMuted: '#8E8E93',
    },
    fonts: {
        brandSize: 9,
        badgeSize: 9,
        titleSmall: 15,
        titleMedium: 17,
        sessionLabel: 11,
        countdownSmall: 14,
        countdownMedium: 16,
        scheduleRow: 10,
        standingsRow: 11,
        lockTitle: 12,
        lockSubtitle: 11,
        circularCode: 10,
        circularTimer: 11,
    },
    layout: {
        paddingSmall: 12,
        paddingMedium: 14,
        cardRadius: 8,
        barWidth: 3,
        barHeight: 12,
        barRadius: 2,
        maxMediumSessions: 5,
    },
    sessionShortLabels: {
        FP1: 'FP1',
        FP2: 'FP2',
        FP3: 'FP3',
        'Sprint Qualifying': 'SQ',
        Sprint: 'SPR',
        Qualifications: 'QUAL',
        Race: 'RACE',
    },
};

/**
 * @description Parses optional Scriptable widget parameters for custom base URL or highlighted driver.
 * @param {string|null} rawParameter - Value from args.widgetParameter.
 * @returns {{baseUrl: string, highlight: string|null}} Parsed widget options.
 */
function parseWidgetParameter(rawParameter) {
    if (!rawParameter || typeof rawParameter !== 'string') {
        return { baseUrl: WIDGET_CONFIG.defaultBaseUrl, highlight: null };
    }

    const trimmed = rawParameter.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        return { baseUrl: trimmed.replace(/\/+$/, ''), highlight: null };
    }

    const parts = trimmed.split('|').map(part => part.trim()).filter(Boolean);
    if (parts.length === 2 && (parts[0].startsWith('http://') || parts[0].startsWith('https://'))) {
        return { baseUrl: parts[0].replace(/\/+$/, ''), highlight: parts[1] };
    }

    return { baseUrl: WIDGET_CONFIG.defaultBaseUrl, highlight: trimmed };
}

/**
 * @description Builds the full API URL for the overview widget endpoint.
 * @param {string} baseUrl - Base origin URL of PitLane Insider.
 * @param {string|null} highlight - Optional driver code or identifier to highlight.
 * @returns {string} Full request URL.
 */
function buildApiUrl(baseUrl, highlight) {
    const query = [`limit=${WIDGET_CONFIG.standingsLimit}`];
    if (highlight) {
        query.push(`highlight=${encodeURIComponent(highlight)}`);
    }
    return `${baseUrl}${WIDGET_CONFIG.overviewPath}?${query.join('&')}`;
}

/**
 * @description Reads cached widget JSON from local Scriptable storage when available.
 * @returns {Object|null} Cached API payload or null when absent or unreadable.
 */
function readCachedPayload() {
    try {
        const fm = FileManager.local();
        const cachePath = fm.joinPath(fm.cacheDirectory(), WIDGET_CONFIG.cacheFilename);
        if (!fm.fileExists(cachePath)) return null;
        return JSON.parse(fm.readString(cachePath));
    } catch (error) {
        console.error(new Error('Failed to read widget cache', { cause: error }));
        return null;
    }
}

/**
 * @description Writes the latest API payload to local Scriptable cache.
 * @param {Object} payload - Validated API response object.
 * @returns {void}
 */
function writeCachedPayload(payload) {
    try {
        const fm = FileManager.local();
        const cachePath = fm.joinPath(fm.cacheDirectory(), WIDGET_CONFIG.cacheFilename);
        fm.writeString(cachePath, JSON.stringify(payload));
    } catch (error) {
        console.error(new Error('Failed to write widget cache', { cause: error }));
    }
}

/**
 * @description Fetches widget data from PitLane Insider with automatic offline cache fallback.
 * @async
 * @param {string} apiUrl - Full API endpoint URL.
 * @returns {Promise<{data: Object|null, isOffline: boolean}>} Payload and offline status flag.
 */
async function fetchWidgetData(apiUrl) {
    try {
        const request = new Request(apiUrl);
        request.timeoutInterval = WIDGET_CONFIG.requestTimeoutSeconds;
        const data = await request.loadJSON();
        if (!data || typeof data !== 'object' || data.error) {
            throw new Error('Invalid API payload received');
        }
        writeCachedPayload(data);
        return { data, isOffline: false };
    } catch (error) {
        const cached = readCachedPayload();
        if (cached) {
            return { data: cached, isOffline: true };
        }
        throw new Error('Unable to load PitLane Insider widget data', { cause: error });
    }
}

/**
 * @description Formats an ISO timestamp into a short local weekday and time string.
 * @param {string|null} isoString - ISO 8601 UTC timestamp.
 * @param {boolean} hasTime - Whether the session has a confirmed start time.
 * @returns {string} Localized schedule string.
 */
function formatLocalSessionTime(isoString, hasTime) {
    if (!isoString) return 'TBC';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'TBC';

    const formatter = new DateFormatter();
    formatter.dateFormat = hasTime ? 'EEE HH:mm' : 'EEE dd MMM';
    return formatter.string(date);
}

/**
 * @description Creates the dark vertical gradient matching PitLane Insider theme colors.
 * @returns {LinearGradient} Configured background gradient.
 */
function createBackgroundGradient() {
    const gradient = new LinearGradient();
    gradient.locations = [0, 1];
    gradient.colors = [
        new Color(WIDGET_CONFIG.colors.backgroundTop),
        new Color(WIDGET_CONFIG.colors.backgroundBottom),
    ];
    return gradient;
}

/**
 * @description Adds the top brand header and round or live status badge to a stack.
 * @param {WidgetStack|ListWidget} container - Target Scriptable container.
 * @param {Object|null} nextRace - Next race payload from the API.
 * @param {boolean} isOffline - Whether displayed data comes from local cache.
 * @returns {void}
 */
function addHeaderRow(container, nextRace, isOffline) {
    const header = container.addStack();
    header.layoutHorizontally();
    header.centerAlignContent();

    const brand = header.addText('PITLANE INSIDER');
    brand.font = Font.heavySystemFont(WIDGET_CONFIG.fonts.brandSize);
    brand.textColor = new Color(WIDGET_CONFIG.colors.accent);
    brand.lineLimit = 1;

    header.addSpacer();

    if (nextRace && nextRace.isSessionLive) {
        const liveText = header.addText('● LIVE');
        liveText.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.badgeSize);
        liveText.textColor = new Color(WIDGET_CONFIG.colors.live);
        return;
    }

    const badgeLabel = isOffline
        ? 'OFFLINE'
        : (nextRace && nextRace.round ? `R${nextRace.round}` : 'F1');
    const badge = header.addText(badgeLabel);
    badge.font = Font.semiboldSystemFont(WIDGET_CONFIG.fonts.badgeSize);
    badge.textColor = new Color(WIDGET_CONFIG.colors.textMuted);
}

/**
 * @description Renders the Lock Screen inline widget variant.
 * @param {ListWidget} widget - Root Scriptable widget.
 * @param {Object|null} nextRace - Next race payload.
 * @returns {void}
 */
function renderAccessoryInline(widget, nextRace) {
    if (!nextRace) {
        widget.addText('🏁 F1 Off-season');
        return;
    }

    const shortSession = WIDGET_CONFIG.sessionShortLabels[nextRace.nextSessionName] || nextRace.nextSessionName;
    if (nextRace.isSessionLive) {
        widget.addText(`🔴 ${nextRace.name} · ${shortSession} LIVE`);
        return;
    }

    const row = widget.addStack();
    row.layoutHorizontally();
    row.addText(`🏁 ${nextRace.name} · ${shortSession} `);
    if (nextRace.nextSessionIso && nextRace.hasSessionTime) {
        const timer = row.addDate(new Date(nextRace.nextSessionIso));
        timer.applyRelativeStyle();
    }
}

/**
 * @description Renders the Lock Screen rectangular widget variant.
 * @param {ListWidget} widget - Root Scriptable widget.
 * @param {Object|null} nextRace - Next race payload.
 * @returns {void}
 */
function renderAccessoryRectangular(widget, nextRace) {
    if (!nextRace) {
        const title = widget.addText('PitLane Insider');
        title.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.lockTitle);
        const sub = widget.addText('Off-season');
        sub.font = Font.systemFont(WIDGET_CONFIG.fonts.lockSubtitle);
        return;
    }

    const title = widget.addText(nextRace.name);
    title.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.lockTitle);
    title.lineLimit = 1;

    const statusLine = nextRace.isSessionLive
        ? `● LIVE · ${nextRace.liveSessionName}`
        : `${nextRace.nextSessionName} · ${formatLocalSessionTime(nextRace.nextSessionIso, nextRace.hasSessionTime)}`;
    const sub = widget.addText(statusLine);
    sub.font = Font.mediumSystemFont(WIDGET_CONFIG.fonts.lockSubtitle);
    sub.lineLimit = 1;

    if (!nextRace.isSessionLive && nextRace.nextSessionIso && nextRace.hasSessionTime) {
        const countdown = widget.addDate(new Date(nextRace.nextSessionIso));
        countdown.applyRelativeStyle();
        countdown.font = Font.semiboldSystemFont(WIDGET_CONFIG.fonts.lockSubtitle);
    }
}

/**
 * @description Renders the Lock Screen circular widget variant.
 * @param {ListWidget} widget - Root Scriptable widget.
 * @param {Object|null} nextRace - Next race payload.
 * @returns {void}
 */
function renderAccessoryCircular(widget, nextRace) {
    const stack = widget.addStack();
    stack.layoutVertically();
    stack.centerAlignContent();

    if (!nextRace) {
        const label = stack.addText('F1');
        label.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.circularTimer);
        return;
    }

    const shortSession = WIDGET_CONFIG.sessionShortLabels[nextRace.nextSessionName] || 'GP';
    const top = stack.addText(nextRace.isSessionLive ? 'LIVE' : shortSession);
    top.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.circularCode);

    if (!nextRace.isSessionLive && nextRace.nextSessionIso && nextRace.hasSessionTime) {
        const countdown = stack.addDate(new Date(nextRace.nextSessionIso));
        countdown.applyRelativeStyle();
        countdown.font = Font.semiboldSystemFont(WIDGET_CONFIG.fonts.circularTimer);
        countdown.minimumScaleFactor = 0.6;
        countdown.lineLimit = 1;
    } else if (nextRace.round) {
        const roundText = stack.addText(`R${nextRace.round}`);
        roundText.font = Font.semiboldSystemFont(WIDGET_CONFIG.fonts.circularTimer);
    }
}

/**
 * @description Renders the Small Home Screen widget showing next GP and native countdown.
 * @param {ListWidget} widget - Root Scriptable widget.
 * @param {Object|null} nextRace - Next race payload.
 * @param {boolean} isOffline - Offline cache indicator.
 * @returns {void}
 */
function renderSmallWidget(widget, nextRace, isOffline) {
    widget.setPadding(
        WIDGET_CONFIG.layout.paddingSmall,
        WIDGET_CONFIG.layout.paddingSmall,
        WIDGET_CONFIG.layout.paddingSmall,
        WIDGET_CONFIG.layout.paddingSmall
    );

    addHeaderRow(widget, nextRace, isOffline);
    widget.addSpacer(8);

    if (!nextRace) {
        const empty = widget.addText('Off-season');
        empty.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.titleSmall);
        empty.textColor = new Color(WIDGET_CONFIG.colors.textPrimary);
        widget.addSpacer();
        return;
    }

    const gpTitle = widget.addText(nextRace.name);
    gpTitle.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.titleSmall);
    gpTitle.textColor = new Color(WIDGET_CONFIG.colors.textPrimary);
    gpTitle.lineLimit = 2;
    gpTitle.minimumScaleFactor = 0.8;

    widget.addSpacer();

    const card = widget.addStack();
    card.layoutVertically();
    card.backgroundColor = new Color(WIDGET_CONFIG.colors.cardBackground);
    card.cornerRadius = WIDGET_CONFIG.layout.cardRadius;
    card.setPadding(8, 9, 8, 9);

    const sessionLabel = card.addText(
        nextRace.isSessionLive ? `${nextRace.liveSessionName} LIVE` : nextRace.nextSessionName.toUpperCase()
    );
    sessionLabel.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.badgeSize);
    sessionLabel.textColor = new Color(
        nextRace.isSessionLive ? WIDGET_CONFIG.colors.live : WIDGET_CONFIG.colors.accent
    );
    sessionLabel.lineLimit = 1;

    card.addSpacer(2);

    if (nextRace.nextSessionIso && nextRace.hasSessionTime && !nextRace.isSessionLive) {
        const countdown = card.addDate(new Date(nextRace.nextSessionIso));
        countdown.applyRelativeStyle();
        countdown.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.countdownSmall);
        countdown.textColor = new Color(WIDGET_CONFIG.colors.textPrimary);
        countdown.lineLimit = 1;
        countdown.minimumScaleFactor = 0.75;
    }

    const localTime = card.addText(formatLocalSessionTime(nextRace.nextSessionIso, nextRace.hasSessionTime));
    localTime.font = Font.mediumSystemFont(WIDGET_CONFIG.fonts.scheduleRow);
    localTime.textColor = new Color(WIDGET_CONFIG.colors.textSecondary);
    localTime.lineLimit = 1;
}

/**
 * @description Renders the weekend schedule list inside a target stack.
 * @param {WidgetStack} container - Right-hand column stack.
 * @param {Object} nextRace - Next race payload.
 * @returns {void}
 */
function addWeekendSchedule(container, nextRace) {
    const sessions = (nextRace.sessions || []).slice(0, WIDGET_CONFIG.layout.maxMediumSessions);
    const nowMs = Date.now();

    sessions.forEach((session, index) => {
        if (index > 0) container.addSpacer(4);

        const row = container.addStack();
        row.layoutHorizontally();
        row.centerAlignContent();

        const isNext = session.name === nextRace.nextSessionName && !nextRace.isSessionLive;
        const startMs = session.isoStart ? Date.parse(session.isoStart) : null;
        const isPast = Boolean(startMs && startMs < nowMs && !session.isLive);

        const shortName = WIDGET_CONFIG.sessionShortLabels[session.name] || session.name;
        const nameText = row.addText(shortName);
        nameText.font = isNext || session.isLive
            ? Font.boldSystemFont(WIDGET_CONFIG.fonts.scheduleRow)
            : Font.semiboldSystemFont(WIDGET_CONFIG.fonts.scheduleRow);

        if (session.isLive) {
            nameText.textColor = new Color(WIDGET_CONFIG.colors.live);
        } else if (isNext) {
            nameText.textColor = new Color(WIDGET_CONFIG.colors.accent);
        } else {
            nameText.textColor = new Color(
                isPast ? WIDGET_CONFIG.colors.textMuted : WIDGET_CONFIG.colors.textPrimary
            );
        }

        row.addSpacer();

        const timeText = row.addText(formatLocalSessionTime(session.isoStart, session.hasTime));
        timeText.font = Font.mediumSystemFont(WIDGET_CONFIG.fonts.scheduleRow);
        timeText.textColor = new Color(
            isPast ? WIDGET_CONFIG.colors.textMuted : WIDGET_CONFIG.colors.textSecondary
        );
        timeText.lineLimit = 1;
    });
}

/**
 * @description Renders the Top 3 drivers standings section for the Large widget.
 * @param {ListWidget} widget - Root Scriptable widget.
 * @param {Object[]} drivers - Formatted driver standings from overview payload.
 * @returns {void}
 */
function addCompactStandings(widget, drivers) {
    if (!Array.isArray(drivers) || drivers.length === 0) return;

    const section = widget.addStack();
    section.layoutVertically();
    section.backgroundColor = new Color(WIDGET_CONFIG.colors.cardBackground);
    section.cornerRadius = WIDGET_CONFIG.layout.cardRadius;
    section.setPadding(10, 12, 10, 12);

    const heading = section.addText('DRIVERS CHAMPIONSHIP');
    heading.font = Font.heavySystemFont(WIDGET_CONFIG.fonts.brandSize);
    heading.textColor = new Color(WIDGET_CONFIG.colors.textMuted);

    section.addSpacer(6);

    drivers.forEach((driver, index) => {
        if (index > 0) section.addSpacer(5);

        const row = section.addStack();
        row.layoutHorizontally();
        row.centerAlignContent();

        const posLabel = driver.position ? `P${driver.position}` : '—';
        const pos = row.addText(posLabel);
        pos.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.standingsRow);
        pos.textColor = new Color(WIDGET_CONFIG.colors.textMuted);
        pos.lineLimit = 1;

        row.addSpacer(6);

        const colorBar = row.addStack();
        colorBar.size = new Size(WIDGET_CONFIG.layout.barWidth, WIDGET_CONFIG.layout.barHeight);
        colorBar.backgroundColor = new Color(driver.color || WIDGET_CONFIG.colors.accent);
        colorBar.cornerRadius = WIDGET_CONFIG.layout.barRadius;

        row.addSpacer(6);

        const name = row.addText(`${driver.abbreviation} · ${driver.lastName}`);
        name.font = driver.isHighlighted
            ? Font.boldSystemFont(WIDGET_CONFIG.fonts.standingsRow)
            : Font.semiboldSystemFont(WIDGET_CONFIG.fonts.standingsRow);
        name.textColor = new Color(
            driver.isHighlighted ? WIDGET_CONFIG.colors.accent : WIDGET_CONFIG.colors.textPrimary
        );
        name.lineLimit = 1;

        row.addSpacer();

        const points = row.addText(`${driver.points} pts`);
        points.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.standingsRow);
        points.textColor = new Color(WIDGET_CONFIG.colors.textSecondary);
        points.lineLimit = 1;
    });
}

/**
 * @description Renders the Medium and Large Home Screen widget variants.
 * @param {ListWidget} widget - Root Scriptable widget.
 * @param {Object} data - Full overview API payload.
 * @param {boolean} isOffline - Offline cache indicator.
 * @param {boolean} isLarge - Whether to include the standings footer.
 * @returns {void}
 */
function renderMediumOrLargeWidget(widget, data, isOffline, isLarge) {
    const nextRace = data.nextRace;
    widget.setPadding(
        WIDGET_CONFIG.layout.paddingMedium,
        WIDGET_CONFIG.layout.paddingMedium,
        WIDGET_CONFIG.layout.paddingMedium,
        WIDGET_CONFIG.layout.paddingMedium
    );

    addHeaderRow(widget, nextRace, isOffline);
    widget.addSpacer(10);

    if (!nextRace) {
        const empty = widget.addText(`Season ${data.season} — Off-season`);
        empty.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.titleMedium);
        empty.textColor = new Color(WIDGET_CONFIG.colors.textPrimary);
        widget.addSpacer();
        if (isLarge && data.standings) {
            addCompactStandings(widget, data.standings.drivers);
        }
        return;
    }

    const columns = widget.addStack();
    columns.layoutHorizontally();
    columns.topAlignContent();

    const leftCol = columns.addStack();
    leftCol.layoutVertically();

    const gpTitle = leftCol.addText(nextRace.name);
    gpTitle.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.titleMedium);
    gpTitle.textColor = new Color(WIDGET_CONFIG.colors.textPrimary);
    gpTitle.lineLimit = 2;
    gpTitle.minimumScaleFactor = 0.8;

    leftCol.addSpacer(8);

    const nextBox = leftCol.addStack();
    nextBox.layoutVertically();
    nextBox.backgroundColor = new Color(WIDGET_CONFIG.colors.cardBackground);
    nextBox.cornerRadius = WIDGET_CONFIG.layout.cardRadius;
    nextBox.setPadding(8, 10, 8, 10);

    const nextLabel = nextBox.addText(
        nextRace.isSessionLive ? `${nextRace.liveSessionName} LIVE` : `NEXT · ${nextRace.nextSessionName.toUpperCase()}`
    );
    nextLabel.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.badgeSize);
    nextLabel.textColor = new Color(
        nextRace.isSessionLive ? WIDGET_CONFIG.colors.live : WIDGET_CONFIG.colors.accent
    );

    if (nextRace.nextSessionIso && nextRace.hasSessionTime && !nextRace.isSessionLive) {
        nextBox.addSpacer(2);
        const countdown = nextBox.addDate(new Date(nextRace.nextSessionIso));
        countdown.applyRelativeStyle();
        countdown.font = Font.boldSystemFont(WIDGET_CONFIG.fonts.countdownMedium);
        countdown.textColor = new Color(WIDGET_CONFIG.colors.textPrimary);
    }

    columns.addSpacer(12);

    const rightCol = columns.addStack();
    rightCol.layoutVertically();
    rightCol.backgroundColor = new Color(WIDGET_CONFIG.colors.cardBackground);
    rightCol.cornerRadius = WIDGET_CONFIG.layout.cardRadius;
    rightCol.setPadding(8, 10, 8, 10);
    addWeekendSchedule(rightCol, nextRace);

    if (isLarge && data.standings) {
        widget.addSpacer(12);
        addCompactStandings(widget, data.standings.drivers);
    }
}

/**
 * @description Renders a graceful fallback widget when both network and cache are unavailable.
 * @param {ListWidget} widget - Root Scriptable widget.
 * @returns {void}
 */
function renderErrorWidget(widget) {
    widget.backgroundGradient = createBackgroundGradient();
    widget.setPadding(12, 12, 12, 12);

    const title = widget.addText('PITLANE INSIDER');
    title.font = Font.heavySystemFont(WIDGET_CONFIG.fonts.brandSize);
    title.textColor = new Color(WIDGET_CONFIG.colors.accent);

    widget.addSpacer(6);

    const message = widget.addText('Unable to load F1 data. Tap to open the site.');
    message.font = Font.mediumSystemFont(WIDGET_CONFIG.fonts.sessionLabel);
    message.textColor = new Color(WIDGET_CONFIG.colors.textSecondary);
}

/**
 * @description Main Scriptable entry point building and presenting the Next Race widget.
 * @async
 * @returns {Promise<void>}
 */
async function main() {
    const widget = new ListWidget();
    const { baseUrl, highlight } = parseWidgetParameter(args.widgetParameter);
    const apiUrl = buildApiUrl(baseUrl, highlight);

    const nextRefresh = new Date(Date.now() + WIDGET_CONFIG.refreshIntervalMinutes * 60 * 1000);
    widget.refreshAfterDate = nextRefresh;

    try {
        const { data, isOffline } = await fetchWidgetData(apiUrl);
        const family = config.widgetFamily || 'medium';
        const isLockScreen = family.startsWith('accessory');

        widget.url = (data.nextRace && data.nextRace.url) || data.url || baseUrl;

        if (!isLockScreen) {
            widget.backgroundGradient = createBackgroundGradient();
        }

        if (family === 'accessoryInline') {
            renderAccessoryInline(widget, data.nextRace);
        } else if (family === 'accessoryRectangular') {
            renderAccessoryRectangular(widget, data.nextRace);
        } else if (family === 'accessoryCircular') {
            renderAccessoryCircular(widget, data.nextRace);
        } else if (family === 'small') {
            renderSmallWidget(widget, data.nextRace, isOffline);
        } else {
            renderMediumOrLargeWidget(widget, data, isOffline, family === 'large');
        }
    } catch (error) {
        console.error(new Error('PitLane Insider widget render failed', { cause: error }));
        widget.url = baseUrl;
        renderErrorWidget(widget);
    }

    if (config.runsInWidget) {
        Script.setWidget(widget);
    } else {
        await widget.presentMedium();
    }

    Script.complete();
}

await main();
