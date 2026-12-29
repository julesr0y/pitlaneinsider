/**
 * @description Cycles through stacked circuit layout images with a fade transition.
 * @param {HTMLElement} container - Container element holding stacked layout images.
 * @returns {void}
 */
function startLayoutCarousel(container) {
    const images = Array.from(container.querySelectorAll('img'));
    const fadeDurationMs = Number(container.dataset.fadeDuration);
    const hasMultipleLayouts = images.length > 1;
    const isValidDuration = Number.isFinite(fadeDurationMs) && fadeDurationMs > 0;

    if (!hasMultipleLayouts || !isValidDuration) {
        return;
    }

    let currentIndex = 0;

    // match interval to fade duration so each layout cross-fades smoothly into the next.
    setInterval(() => {
        const previousImage = images[currentIndex];
        currentIndex = (currentIndex + 1) % images.length;
        const nextImage = images[currentIndex];

        previousImage.classList.remove('opacity-100');
        previousImage.classList.add('opacity-0');
        nextImage.classList.remove('opacity-0');
        nextImage.classList.add('opacity-100');
    }, fadeDurationMs);
}

/**
 * @description Initializes layout carousels for all multi-layout circuit containers on the page.
 * @returns {void}
 */
function initCircuitLayoutCarousels() {
    const containers = document.querySelectorAll('[data-circuit-layouts]');
    containers.forEach((container) => startLayoutCarousel(container));
}

document.addEventListener('DOMContentLoaded', initCircuitLayoutCarousels);
