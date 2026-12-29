const fs = require('fs');
const path = require('path');

/**
 * @description Returns all circuits from F1 history (using F1DB) with their layout identifiers.
 * @async
 * @returns {Promise<Array>} List of circuits with their associated layout IDs.
 */
async function getRetroCircuits() {
    try {
        const circuitsDataFilePath = path.join(__dirname, '../../data/f1db/f1db-circuits.json');
        const layoutsDataFilePath = path.join(__dirname, '../../data/f1db/f1db-circuits-layouts.json');
        const circuitsData = JSON.parse(fs.readFileSync(circuitsDataFilePath, 'utf-8'));
        const layoutsData = JSON.parse(fs.readFileSync(layoutsDataFilePath, 'utf-8'));

        const layoutsByCircuitId = layoutsData.reduce((acc, layout) => {
            const existingLayouts = acc.get(layout.circuitId) || [];
            acc.set(layout.circuitId, [...existingLayouts, layout.id]);
            return acc;
        }, new Map());

        return circuitsData.map((circuit) => ({
            ...circuit,
            layouts: layoutsByCircuitId.get(circuit.id) || [circuit.id]
        }));
    } catch (error) {
        throw new Error('getRetroCircuits, error during execution', { cause: error });
    }
}

module.exports = getRetroCircuits;
