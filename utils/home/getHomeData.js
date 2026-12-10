const fs = require('fs');
const path = require('path');

/**
 * @description Returns data needed for home page from f1db
 * @async
 * @returns {Object}
 */
async function getHomeData() {
    try {
        const { currentYear } = require('../../config.json');

        // F1DB Files
        const allRaces = require('../../data/f1db/f1db-races.json');
        const races = allRaces.filter(r => r.year === currentYear);
        const results = require('../../data/f1db/f1db-races-race-results.json');
        const allDriverStandings = require('../../data/f1db/f1db-seasons-driver-standings.json');
        const allConstructorStandings = require('../../data/f1db/f1db-seasons-constructor-standings.json');
        const driverStandings = allDriverStandings.filter(s => s.year === currentYear);
        const constructorStandings = allConstructorStandings.filter(s => s.year === currentYear);
        const entrantsDrivers = require('../../data/f1db/f1db-seasons-entrants-drivers.json');
        const seasonsConstructors = require('../../data/f1db/f1db-seasons-constructors.json');

        const drivers = require('../../data/f1db/f1db-drivers.json');
        const constructors = require('../../data/f1db/f1db-constructors.json');
        const grandPrix = require('../../data/f1db/f1db-grands-prix.json');
        const countries = require('../../data/f1db/f1db-countries.json');

        const previousYear = currentYear - 1;

        // Helpers to get entities
        const getDriver = (id) => drivers.find(d => d.id === id) || {};
        const getConstructor = (id) => constructors.find(c => c.id === id) || {};
        const getCountry = (id) => countries.find(c => c.id === id) || {};
        const getGP = (id) => grandPrix.find(g => g.id === id) || {};

        // Find last race and next race
        let lastRace = null;
        let nextRaceInfo = null;
        const now = Date.now();

        for (let i = 0; i < races.length; i++) {
            // Find nextRace based on time
            if (!nextRaceInfo) {
                if (races[i].date && races[i].time) {
                    const raceEndTime = new Date(`${races[i].date}T${races[i].time}Z`).getTime() + (3 * 60 * 60 * 1000);
                    if (now <= raceEndTime) {
                        nextRaceInfo = races[i];
                    }
                } else if (races[i].date) {
                    const raceDayEnd = new Date(`${races[i].date}T23:59:59Z`).getTime();
                    if (now <= raceDayEnd) {
                        nextRaceInfo = races[i];
                    }
                } else {
                    nextRaceInfo = races[i];
                }
            }

            // Find lastRace based on actual results existing in DB
            if (results.some(r => r.raceId === races[i].id)) {
                lastRace = races[i];
            }
        }

        // fall back to the last completed race of the previous season before round 1.
        if (!lastRace) {
            const previousSeasonRaces = allRaces.filter(r => r.year === previousYear);
            for (let i = previousSeasonRaces.length - 1; i >= 0; i--) {
                if (results.some(r => r.raceId === previousSeasonRaces[i].id)) {
                    lastRace = previousSeasonRaces[i];
                    break;
                }
            }
        }

        // Format Next Race
        let nextRaceData = null;
        if (nextRaceInfo) {
            const gp = getGP(nextRaceInfo.grandPrixId);
            const country = getCountry(gp.countryId);

            const sessions = [
                { name: 'FP1', date: nextRaceInfo.freePractice1Date, time: nextRaceInfo.freePractice1Time },
                { name: 'FP2', date: nextRaceInfo.freePractice2Date, time: nextRaceInfo.freePractice2Time },
                { name: 'FP3', date: nextRaceInfo.freePractice3Date, time: nextRaceInfo.freePractice3Time },
                { name: 'Sprint Qualifying', date: nextRaceInfo.sprintQualifyingDate, time: nextRaceInfo.sprintQualifyingTime },
                { name: 'Sprint', date: nextRaceInfo.sprintRaceDate, time: nextRaceInfo.sprintRaceTime },
                { name: 'Qualifications', date: nextRaceInfo.qualifyingDate, time: nextRaceInfo.qualifyingTime },
                { name: 'Race', date: nextRaceInfo.date, time: nextRaceInfo.time }
            ];

            let nextSessionName = 'Race';
            let nextSessionDate = nextRaceInfo.date;
            let nextSessionTime = nextRaceInfo.time;

            const now = Date.now();
            for (let s of sessions) {
                if (s.date && s.time) {
                    const sessionTimeObj = new Date(`${s.date}T${s.time}Z`).getTime();
                    if (sessionTimeObj > now) {
                        nextSessionName = s.name;
                        nextSessionDate = s.date;
                        nextSessionTime = s.time;
                        break;
                    }
                }
            }

            nextRaceData = {
                id: nextRaceInfo.id,
                name: gp.shortName || gp.fullName,
                country: country.id,
                circuitLayoutId: nextRaceInfo.circuitLayoutId,
                nextSessionName: nextSessionName,
                nextSessionDate: nextSessionDate,
                nextSessionTime: nextSessionTime,
                hasSessionTime: Boolean(nextSessionTime)
            };
        }

        // Format Last Race & Podium
        let lastPodiumLocalisation = null;
        let lastPodium = [];
        if (lastRace) {
            const gp = getGP(lastRace.grandPrixId);
            const country = getCountry(gp.countryId);
            lastPodiumLocalisation = {
                id: lastRace.id,
                year: lastRace.year,
                name: gp.shortName || gp.fullName,
                country: country.id
            };

            const raceResults = results.filter(r => r.raceId === lastRace.id);
            const top3 = raceResults.filter(r => r.positionNumber >= 1 && r.positionNumber <= 3).sort((a, b) => a.positionNumber - b.positionNumber);

            top3.forEach(r => {
                const driver = getDriver(r.driverId);
                lastPodium.push({
                    position: r.positionNumber,
                    driverId: driver.id,
                    driverName: driver.firstName ? `${driver.firstName} ${driver.lastName}` : driver.lastName || driver.id,
                    abbreviation: driver.threeLetterCode || driver.lastName.substring(0, 3).toUpperCase()
                });
            });
        }

        // Standings
        const hasCurrentDriverStandings = driverStandings.length > 0;
        let formattedDriverStandings = [];
        if (hasCurrentDriverStandings) {
            formattedDriverStandings = driverStandings.sort((a, b) => a.positionNumber - b.positionNumber).map(s => {
                const d = getDriver(s.driverId);
                return {
                    ...s,
                    driver: d,
                    position: s.positionNumber,
                    lastName: d.lastName,
                    constructorId: results.find(r => r.driverId === s.driverId && r.raceId >= races[0]?.id)?.constructorId || 'default',
                };
            });
        } else {
            // pre-fill standings at zero points from current-season entrants before round 1.
            const seenDriverIds = new Set();
            formattedDriverStandings = entrantsDrivers
                .filter(e => e.year === currentYear && e.testDriver === false)
                .filter(e => {
                    if (seenDriverIds.has(e.driverId)) return false;
                    seenDriverIds.add(e.driverId);
                    return true;
                })
                .map(e => {
                    const d = getDriver(e.driverId);
                    return {
                        year: currentYear,
                        driverId: e.driverId,
                        driver: d,
                        position: null,
                        lastName: d.lastName || e.driverId,
                        points: 0,
                        constructorId: e.constructorId || 'default',
                    };
                })
                .sort((a, b) => a.lastName.localeCompare(b.lastName));
        }

        const hasCurrentConstructorStandings = constructorStandings.length > 0;
        let formattedConstructorStandings = [];
        if (hasCurrentConstructorStandings) {
            formattedConstructorStandings = constructorStandings.sort((a, b) => a.positionNumber - b.positionNumber).map(s => {
                const c = getConstructor(s.constructorId);
                return {
                    ...s,
                    constructor: c,
                    position: s.positionNumber,
                    name: c.name
                };
            });
        } else {
            formattedConstructorStandings = seasonsConstructors
                .filter(s => s.year === currentYear)
                .map(s => {
                    const c = getConstructor(s.constructorId);
                    return {
                        year: currentYear,
                        constructorId: s.constructorId,
                        constructor: c,
                        position: null,
                        name: c.name || s.constructorId,
                        points: 0
                    };
                })
                .sort((a, b) => a.name.localeCompare(b.name));
        }

        // Leaders
        let driverLeader = null;
        if (hasCurrentDriverStandings && formattedDriverStandings[0]) {
            driverLeader = {
                year: currentYear,
                driverId: formattedDriverStandings[0].driverId,
                firstName: formattedDriverStandings[0].driver.firstName,
                lastName: formattedDriverStandings[0].driver.lastName,
                abbreviation: formattedDriverStandings[0].driver.threeLetterCode || formattedDriverStandings[0].driver.lastName.substring(0, 3).toUpperCase(),
                position: 1,
                points: formattedDriverStandings[0].points,
                permanentNumber: formattedDriverStandings[0].driver.permanentNumber,
                constructorId: results.find(r => r.driverId === formattedDriverStandings[0].driverId && r.raceId >= races[0]?.id)?.constructorId || 'default',
                isDefendingChampion: false
            };
        } else {
            const defendingDriverStanding = allDriverStandings.find(s => s.year === previousYear && s.positionNumber === 1);
            if (defendingDriverStanding) {
                const d = getDriver(defendingDriverStanding.driverId);
                const defendingEntrant = entrantsDrivers.find(e => e.year === previousYear && e.driverId === defendingDriverStanding.driverId && e.testDriver === false);
                driverLeader = {
                    year: previousYear,
                    driverId: defendingDriverStanding.driverId,
                    firstName: d.firstName,
                    lastName: d.lastName,
                    abbreviation: d.threeLetterCode || (d.lastName ? d.lastName.substring(0, 3).toUpperCase() : ''),
                    position: 1,
                    points: defendingDriverStanding.points,
                    permanentNumber: d.permanentNumber,
                    constructorId: defendingEntrant?.constructorId || 'default',
                    isDefendingChampion: true
                };
            }
        }

        let constructorLeader = null;
        if (hasCurrentConstructorStandings && formattedConstructorStandings[0]) {
            constructorLeader = {
                year: currentYear,
                constructorId: formattedConstructorStandings[0].constructorId,
                name: formattedConstructorStandings[0].constructor.name,
                position: 1,
                points: formattedConstructorStandings[0].points,
                isDefendingChampion: false
            };
        } else {
            const defendingConstructorStanding = allConstructorStandings.find(s => s.year === previousYear && s.positionNumber === 1);
            if (defendingConstructorStanding) {
                const c = getConstructor(defendingConstructorStanding.constructorId);
                constructorLeader = {
                    year: previousYear,
                    constructorId: defendingConstructorStanding.constructorId,
                    name: c.name,
                    position: 1,
                    points: defendingConstructorStanding.points,
                    isDefendingChampion: true
                };
            }
        }

        const homeData = {
            nextRaceInfo: nextRaceData,
            lastPodiumLocalisation: lastPodiumLocalisation,
            lastPodium: lastPodium,
            driverStandings: formattedDriverStandings,
            constructorStandings: formattedConstructorStandings,
            driverLeader: driverLeader,
            constructorLeader: constructorLeader
        };

        return {
            homeData
        };
    } catch (error) {
        console.error('getHomeData, error during execution :', error);
        throw error;
    }
}

module.exports = getHomeData;
