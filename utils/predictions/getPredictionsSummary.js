const config = require('../../config.json');
const getPredictionsData = require('./getPredictionsData');

/**
 * @description Returns the short prediction summary shown on the home page.
 * @async
 * @returns {Promise<Object>} Summary with isAvailable flag, top pole and win favourites.
 */
async function getPredictionsSummary() {
    try {
        const data = await getPredictionsData();
        return {
            isAvailable: true,
            grandPrix: data.grandPrix,
            isQualifyingDone: data.isQualifyingDone,
            isSeasonOver: data.isSeasonOver,
            hasPracticeData: data.hasPracticeData,
            weather: data.weather,
            pole: data.grid.slice(0, config.predictions.homeWidgetSize),
            win: data.winFavourites.slice(0, config.predictions.homeWidgetSize),
        };
    } catch (error) {
        // the home page must still render when the prediction engine is down.
        console.error(new Error('getPredictionsSummary unavailable', { cause: error }));
        return { isAvailable: false };
    }
}

module.exports = getPredictionsSummary;
