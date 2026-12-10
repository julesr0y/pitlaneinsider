const fs = require('fs');
const path = require('path');

/**
 * @description Returns teams championship standings from actual season
 * @async
 * @returns {Array}
 */
async function getTeamsActualStandings() {
    try {
        const { currentYear } = require('../../config.json');
        
        // F1DB Files
        const constructorStandings = require('../../data/f1db/f1db-seasons-constructor-standings.json').filter(s => s.year === currentYear);
        const seasonsConstructors = require('../../data/f1db/f1db-seasons-constructors.json').filter(s => s.year === currentYear);
        const constructors = require('../../data/f1db/f1db-constructors.json');
        
        // Entrants chassis to find which chassis the constructor is using this year
        const entrantsChassis = require('../../data/f1db/f1db-seasons-entrants-chassis.json').filter(c => c.year === currentYear);
        const chassisList = require('../../data/f1db/f1db-chassis.json');

        const getConstructor = (id) => constructors.find(c => c.id === id) || {};
        const getChassisName = (constructorId) => {
            const entrant = entrantsChassis.find(e => e.constructorId === constructorId);
            if (!entrant) return 'TBC';
            const ch = chassisList.find(x => x.id === entrant.chassisId);
            return ch ? (ch.fullName || ch.name) : 'TBC';
        };

        if (constructorStandings.length === 0) {
            // pre-fill standings at zero points from current-season constructors before round 1.
            return seasonsConstructors
                .map(s => {
                    const c = getConstructor(s.constructorId);
                    return {
                        year: currentYear,
                        constructorId: s.constructorId,
                        constructor: c,
                        position: null,
                        name: c.name || s.constructorId,
                        points: 0,
                        chassisName: getChassisName(s.constructorId)
                    };
                })
                .sort((a, b) => a.name.localeCompare(b.name));
        }
        
        let formattedConstructorStandings = constructorStandings.sort((a, b) => a.positionNumber - b.positionNumber).map(s => {
            const c = getConstructor(s.constructorId);

            return {
                ...s,
                constructor: c,
                position: s.positionNumber,
                name: c.name,
                chassisName: getChassisName(s.constructorId)
            };
        });

        return formattedConstructorStandings;
    } catch (error) {
        console.error('getTeamsActualStandings, error during execution :', error);
        throw error;
    }
}

module.exports = getTeamsActualStandings;
