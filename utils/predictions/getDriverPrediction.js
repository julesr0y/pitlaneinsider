const getPredictionsData = require('./getPredictionsData');

/**
 * @description Returns the next grand prix prediction of one driver for the driver page.
 * @async
 * @param {string} driverId - f1db driver id.
 * @returns {Promise<Object>} Prediction with isAvailable flag, ranks and probabilities.
 */
async function getDriverPrediction(driverId) {
    try {
        const data = await getPredictionsData();
        const index = data.field.findIndex(p => p.driverId === driverId);
        if (index === -1) return { isAvailable: false };
        const entry = data.field[index];
        const winRank = data.winFavourites.findIndex(p => p.driverId === driverId) + 1;
        return {
            isAvailable: true,
            grandPrix: data.grandPrix,
            poleProbability: entry.probability,
            poleRank: index + 1,
            winProbability: entry.winProbability,
            winRank: winRank,
            fieldSize: data.field.length,
        };
    } catch (error) {
        // the driver page must still render when the prediction engine is down.
        console.error(new Error('getDriverPrediction unavailable', { cause: error }));
        return { isAvailable: false };
    }
}

module.exports = getDriverPrediction;
