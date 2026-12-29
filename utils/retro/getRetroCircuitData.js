const fs = require('fs');
const path = require('path');

/**
 * @description Returns data of a specific circuit (using F1DB) with its layout identifiers.
 * @async
 * @param {string} circuitId - Unique identifier of the circuit.
 * @returns {Promise<Object|undefined>} Circuit data including its layout IDs.
 */
async function getRetroCircuitData(circuitId) {
    try {
        const circuitDataFilePath = path.join(__dirname, '../../data/f1db/f1db-circuits.json');
        const layoutsDataFilePath = path.join(__dirname, '../../data/f1db/f1db-circuits-layouts.json');
        const circuitData = JSON.parse(fs.readFileSync(circuitDataFilePath, 'utf-8'));
        const layoutsData = JSON.parse(fs.readFileSync(layoutsDataFilePath, 'utf-8'));
        const targetedCircuitData = circuitData.find(item => item.id === circuitId);

        if (!targetedCircuitData) {
            return targetedCircuitData;
        }

        const layouts = layoutsData
            .filter(layout => layout.circuitId === circuitId)
            .map(layout => layout.id);

        return {
            ...targetedCircuitData,
            layouts: layouts.length > 0 ? layouts : [targetedCircuitData.id]
        };
    } catch (error) {
        throw new Error('getRetroCircuitData, error during execution', { cause: error });
    }
}

module.exports = getRetroCircuitData;
