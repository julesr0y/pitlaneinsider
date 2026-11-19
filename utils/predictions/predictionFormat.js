const config = require('../../config.json');

// widths are rounded to twelfths so that every class exists in the Tailwind build (listed in predictions.ejs).
const WIDTH_CLASSES = ['w-0', 'w-1/12', 'w-2/12', 'w-3/12', 'w-4/12', 'w-5/12', 'w-6/12', 'w-7/12', 'w-8/12', 'w-9/12', 'w-10/12', 'w-11/12', 'w-full'];
const ORDINAL_SUFFIXES = { 1: 'st', 2: 'nd', 3: 'rd' };
const DRIVER_IMAGE_URL = 'https://pitlaneinsider-data.alwaysdata.net/drivers_img';
const FALLBACK_IMAGE = '/img/assets/pli-logo-dark.png';

/**
 * @description Formats a probability as a rounded percentage for display.
 * @param {number|null} value - Probability between 0 and 1.
 * @returns {string} Display text such as "18%" or "<1%".
 */
function probability(value) {
    if (value === null || value === undefined) return '–';
    if (value < config.predictions.minDisplayedProbability) return '<1%';
    return `${Math.round(value * 100)}%`;
}

/**
 * @description Picks the Tailwind width class of a bar relative to the largest value.
 * @param {number} value - Probability of the row.
 * @param {number} max - Largest probability of the table.
 * @returns {string} Tailwind width class.
 */
function barWidth(value, max) {
    const steps = WIDTH_CLASSES.length - 1;
    const index = Math.round(((value || 0) / (max || 1)) * steps);
    return WIDTH_CLASSES[Math.max(value > 0 ? 1 : 0, Math.min(steps, index))];
}

/**
 * @description Returns an English ordinal such as 1st, 2nd or 11th.
 * @param {number} n - Rank.
 * @returns {string} Ordinal text.
 */
function ordinal(n) {
    const isTeen = n % 100 >= 11 && n % 100 <= 13;
    return `${n}${isTeen ? 'th' : ORDINAL_SUFFIXES[n % 10] || 'th'}`;
}

/**
 * @description Returns the photo URL of a driver, or the site logo when unknown.
 * @param {Object} driver - Driver with an optional f1db driverId.
 * @returns {string} Image URL.
 */
function driverPhoto(driver) {
    return driver && driver.driverId ? `${DRIVER_IMAGE_URL}/${driver.driverId}.webp` : FALLBACK_IMAGE;
}

module.exports = { probability, barWidth, ordinal, driverPhoto };
