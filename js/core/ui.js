/**
 * @fileoverview DOM UI helper utilities for PHYSESCS: screen switching, HUD updates,
 * keycap badges, toast messages, level result cards, and final campaign summary.
 */

import { LEVEL_META, UI_CONFIG } from '../constants.js'; // Import level metadata and toast duration
import { computeCampaignTotals } from './scoring.js'; // Import campaign score aggregation

/**
 * Formats an integer star count (0..3) into an accessible star glyph string.
 * @param {number} stars - Number of earned stars (0..3).
 * @returns {string} Unicode star string e.g. '★★☆'.
 */
export function formatStars(stars) {
    const filled = '★'.repeat(Math.max(0, Math.min(3, stars))); // Earned filled stars
    const empty = '☆'.repeat(3 - filled.length); // Remaining empty stars
    return `${filled}${empty}`; // Combine into 3-character indicator
}

/**
 * Escapes HTML special characters to safely inject dynamic player strings into templates.
 * @param {string} value - Untrusted text input.
 * @returns {string} HTML-escaped safe string.
 */
export function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;') // Escape ampersands first
        .replaceAll('<', '&lt;') // Escape opening angle brackets
        .replaceAll('>', '&gt;') // Escape closing angle brackets
        .replaceAll('"', '&quot;') // Escape double quotes
        .replaceAll("'", '&#39;'); // Escape single quotes
}

/**
 * Manages shared DOM screens, HUD readouts, toast notifications, and result panels.
 */
export class UIManager {
    /**
     * Captures references to top-level screen and HUD DOM elements.
     * @param {Object} dom - Map of DOM container references queried in main.js.
     */
    constructor(dom) {
        this.dom = dom; // Store DOM element map
        this.toastTimer = null; // Active toast auto-dismiss timer handle
    }

    /**
     * Switches visible screen section between 'welcome', 'level', 'results', and 'final'.
     * @param {'welcome'|'level'|'results'|'final'} screenName - Target active screen.
     */
    showScreen(screenName) {
        this.dom.welcomeScreen.hidden = screenName !== 'welcome'; // Toggle welcome screen
        this.dom.levelScreen.hidden = screenName !== 'level'; // Toggle active level stage
        this.dom.resultScreen.hidden = screenName !== 'results'; // Toggle per-level result card
        this.dom.finalScreen.hidden = screenName !== 'final'; // Toggle final results screen
    }

    /**
     * Updates the top HUD strip with level name, elapsed timer, attempt count, and live readouts.
     * @param {Object} info - { title, timeS, attempts, readouts }.
     */
    updateHud({ title, timeS, attempts, readouts }) {
        if (title !== undefined) {
            this.dom.hudTitle.textContent = title; // Update level title text
        }
        if (timeS !== undefined) {
            this.dom.hudTimer.textContent = `Time: ${timeS.toFixed(1)} s`; // Format timer to tenths of a second
        }
        if (attempts !== undefined) {
            this.dom.hudAttempts.textContent = `Attempts: ${attempts}`; // Display attempt count
        }
        if (readouts !== undefined) {
            this.dom.hudReadouts.textContent = readouts; // Show live physics numbers
        }
    }

    /**
     * Toggles the portrait-device rotation overlay for canvas levels (Levels 2-5).
     * @param {boolean} shouldShow - True when portrait orientation blocks canvas gameplay.
     */
    setRotateOverlay(shouldShow) {
        this.dom.rotateOverlay.hidden = !shouldShow; // Show or hide rotate prompt overlay
    }

    /**
     * Displays a brief accessible status toast at the bottom of the screen.
     * @param {string} message - Short notification text.
     */
    showToast(message) {
        if (this.toastTimer !== null) {
            clearTimeout(this.toastTimer); // Reset active dismissal timer
        }
        this.dom.toast.textContent = message; // Set toast message content
        this.dom.toast.hidden = false; // Reveal toast banner
        this.toastTimer = window.setTimeout(() => {
            this.dom.toast.hidden = true; // Auto-hide toast after configured duration
            this.toastTimer = null; // Clear timer reference
        }, UI_CONFIG.TOAST_DURATION_MS);
    }

    /**
     * Populates and displays the per-level result card with plugged-in formulas and Next/Retry buttons.
     * @param {Object} levelMeta - Level metadata from constants.js.
     * @param {Object} outcome - { score, stars, passed, attempts, formulas, summary }.
     * @param {{ onNext: () => void, onRetry: () => void }} handlers - Action callbacks.
     */
    showLevelResult(levelMeta, outcome, handlers) {
        this.showScreen('results'); // Switch to level result screen
        this.dom.resultTitle.textContent = `${levelMeta.title} — ${outcome.passed ? 'Complete!' : 'Try Again'}`; // Header
        this.dom.resultScore.textContent = `${outcome.score} / 100`; // Numeric score
        this.dom.resultStars.textContent = `${formatStars(outcome.stars)} (${outcome.stars}/3 stars)`; // Star rating
        this.dom.resultSummary.textContent = outcome.summary || ''; // Outcome explanation
        // Render list of formulas with the player's own numbers plugged in
        const formulas = Array.isArray(outcome.formulas) ? outcome.formulas : []; // Guard formula array
        this.dom.resultFormulas.innerHTML = formulas.map((f) => `<li>${escapeHtml(f)}</li>`).join(''); // Safe list HTML
        this.dom.resultNextBtn.hidden = !outcome.passed; // Hide Next until score >= 50 (at least 1 star)
        this.dom.resultNextBtn.onclick = handlers.onNext; // Bind Next button handler
        this.dom.resultRetryBtn.onclick = handlers.onRetry; // Bind Retry button handler
        // Focus primary action button for keyboard accessibility
        (outcome.passed ? this.dom.resultNextBtn : this.dom.resultRetryBtn).focus();
    }

    /**
     * Populates and displays the final campaign results summary after Level 3.
     * @param {Object} stateData - Full saved GameState.data object.
     * @param {() => void} onPlayAgain - Callback to restart campaign from Level 1.
     */
    showFinalSummary(stateData, onPlayAgain) {
        this.showScreen('final'); // Switch to final results screen
        const p = stateData.player; // Player profile data
        const totals = computeCampaignTotals(stateData.levels); // Aggregate score and stars
        this.dom.finalProfile.innerHTML = [
            `<strong>Citizen:</strong> ${escapeHtml(p.name)} (Age ${p.age}, ${escapeHtml(p.gender)})`, // Profile line
            `<strong>Height:</strong> ${p.heightIn.toFixed(1)} in (${p.heightM.toFixed(2)} m)`, // Height line
            `<strong>Mass &amp; BMI:</strong> ${p.massKg.toFixed(2)} kg — BMI ${p.bmi.toFixed(1)} kg/m²` // Mass/BMI line
        ].map((line) => `<p>${line}</p>`).join('');
        // Render per-level breakdown rows
        this.dom.finalLevels.innerHTML = LEVEL_META.map((meta) => {
            const res = stateData.levels[meta.id] || { score: 0, stars: 0 }; // Level score entry
            return `<li><span>${escapeHtml(meta.keyLabel)} (${escapeHtml(meta.topic)})</span>` +
                `<span>${formatStars(res.stars)} — ${res.score}/100</span></li>`; // List item row
        }).join('');
        this.dom.finalTotals.textContent =
            `Total Score: ${totals.totalScore} / ${totals.maxScore} | Stars: ${totals.totalStars} / ${totals.maxStars}`; // Totals
        this.dom.playAgainBtn.onclick = onPlayAgain; // Bind Play Again handler
        this.dom.playAgainBtn.focus(); // Focus Play Again button
    }
}
