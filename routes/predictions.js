const express = require('express');
const router = express.Router();

// functions
const getPredictionsData = require('../utils/predictions/getPredictionsData');

router.get('/predictions', async (req, res) => {
    try {
        var predictions = await getPredictionsData();
        const requestedSeason = Number(req.query.season);
        const season = predictions.historySeasons.includes(requestedSeason) ? requestedSeason : predictions.historySeasons[0];
        res.render('predictions/predictions', { predictions: predictions, historySeason: season, pageTitle: 'PLI - Predictions' });
    } catch (error) {
        res.render('security/error', { textError: '/predictions route, error during execution', error: error });
    }
});

module.exports = router;
