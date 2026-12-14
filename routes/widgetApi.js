const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const config = require('../config.json');
const {
    getNextRaceWidgetData,
    getStandingsWidgetData,
    getPredictionsWidgetData,
    getNewsWidgetData,
    getOverviewWidgetData,
} = require('../utils/widgets/getWidgetData');

const router = express.Router();

const widgetApiLimiter = rateLimit({
    windowMs: config.widgetsApi.rateLimitWindowMs,
    max: config.widgetsApi.rateLimitMaxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: 'Too many requests',
        message: 'Rate limit exceeded for the widget API. Please retry later.',
    },
});

/**
 * @description Resolves the public base origin URL from the incoming Express request.
 * @param {import('express').Request} req - Incoming HTTP request.
 * @returns {string} Base origin URL including protocol and host.
 */
function getRequestBaseUrl(req) {
    const forwardedProto = req.headers['x-forwarded-proto'];
    const protocol = typeof forwardedProto === 'string' ? forwardedProto.split(',')[0].trim() : req.protocol;
    return `${protocol}://${req.get('host')}`;
}

/**
 * @description Sends a standardized JSON error response for widget API failures.
 * @param {import('express').Response} res - Express response object.
 * @param {string} endpoint - Endpoint identifier for diagnostics.
 * @param {Error} error - Caught error instance.
 * @returns {void}
 */
function sendWidgetError(res, endpoint, error) {
    console.error(new Error(`Widget API error on ${endpoint}`, { cause: error }));
    res.status(500).json({
        error: 'Internal Server Error',
        endpoint,
        message: 'Failed to retrieve widget data.',
    });
}

router.use('/api/widgets', cors(), widgetApiLimiter, (req, res, next) => {
    // allow scriptable and proxies to reuse responses briefly without hammering upstream feeds.
    res.set('Cache-Control', `public, max-age=${config.widgetsApi.cacheControlMaxAgeSeconds}`);
    next();
});

router.get('/api/widgets', (req, res) => {
    const baseUrl = getRequestBaseUrl(req);
    res.json({
        name: 'PitLane Insider Widget API',
        version: config.widgetsApi.version,
        season: config.currentYear,
        endpoints: {
            overview: `${baseUrl}/api/widgets/overview`,
            nextRace: `${baseUrl}/api/widgets/next-race`,
            standings: `${baseUrl}/api/widgets/standings`,
            predictions: `${baseUrl}/api/widgets/predictions`,
            news: `${baseUrl}/api/widgets/news`,
        },
        queryParameters: {
            overview: ['limit', 'highlight'],
            standings: ['type (all|drivers|constructors)', 'limit', 'highlight'],
            news: ['limit'],
        },
    });
});

router.get('/api/widgets/overview', async (req, res) => {
    try {
        const baseUrl = getRequestBaseUrl(req);
        const data = await getOverviewWidgetData(baseUrl, {
            limit: req.query.limit,
            highlight: req.query.highlight,
        });
        res.json(data);
    } catch (error) {
        sendWidgetError(res, '/api/widgets/overview', error);
    }
});

router.get('/api/widgets/next-race', async (req, res) => {
    try {
        const baseUrl = getRequestBaseUrl(req);
        const data = await getNextRaceWidgetData(baseUrl);
        res.json(data);
    } catch (error) {
        sendWidgetError(res, '/api/widgets/next-race', error);
    }
});

router.get('/api/widgets/standings', async (req, res) => {
    try {
        const baseUrl = getRequestBaseUrl(req);
        const data = await getStandingsWidgetData(baseUrl, {
            type: req.query.type,
            limit: req.query.limit,
            highlight: req.query.highlight,
        });
        res.json(data);
    } catch (error) {
        sendWidgetError(res, '/api/widgets/standings', error);
    }
});

router.get('/api/widgets/predictions', async (req, res) => {
    try {
        const baseUrl = getRequestBaseUrl(req);
        const data = await getPredictionsWidgetData(baseUrl);
        res.json(data);
    } catch (error) {
        sendWidgetError(res, '/api/widgets/predictions', error);
    }
});

router.get('/api/widgets/news', async (req, res) => {
    try {
        const baseUrl = getRequestBaseUrl(req);
        const data = await getNewsWidgetData(baseUrl, req.query.limit);
        res.json(data);
    } catch (error) {
        sendWidgetError(res, '/api/widgets/news', error);
    }
});

module.exports = router;
