/**
 * @fileoverview Global scoring, retry penalty, star rating, and campaign total calculations.
 */

import { SCORING } from '../constants.js'; // Import score bounds, retry penalty, and star thresholds
import { clamp } from './physics.js'; // Import shared clamp helper

/**
 * Computes final level score after deducting retry penalties, clamped to [0, 100].
 * Formula: finalScore = clamp(rawScore - retries * RETRY_PENALTY_POINTS, 0, 100).
 * @param {number} rawScore - Unpenalized performance score in [0..100].
 * @param {number} [attempts=1] - Total attempts taken on this level (>= 1).
 * @returns {number} Rounded integer final score in [0..100].
 */
export function computeFinalScore(rawScore, attempts = 1) {
    const retries = Math.max(0, Math.floor(attempts) - 1); // First attempt incurs zero retry penalty
    const penalized = rawScore - retries * SCORING.RETRY_PENALTY_POINTS; // Deduct 5 pts per retry
    return Math.round(clamp(penalized, SCORING.MIN_SCORE, SCORING.MAX_SCORE)); // Clamp and round to integer
}

/**
 * Converts a numeric score [0..100] into a 0-3 star rating.
 * @param {number} score - Final level score in [0..100].
 * @returns {number} Star count: 3 (>=90), 2 (>=70), 1 (>=50), or 0 (<50, retry required).
 */
export function computeStars(score) {
    if (score >= SCORING.STAR_3_THRESHOLD) {
        return 3; // 3 stars for 90-100 points
    }
    if (score >= SCORING.STAR_2_THRESHOLD) {
        return 2; // 2 stars for 70-89 points
    }
    if (score >= SCORING.STAR_1_THRESHOLD) {
        return 1; // 1 star for 50-69 points
    }
    return 0; // Below 50 points requires retry
}

/**
 * Evaluates a complete level result summary including pass status and star count.
 * @param {number} rawScore - Raw performance score [0..100].
 * @param {number} attempts - Attempt count (>= 1).
 * @returns {{score: number, stars: number, passed: boolean, attempts: number}} Evaluated outcome.
 */
export function evaluateLevelOutcome(rawScore, attempts) {
    const score = computeFinalScore(rawScore, attempts); // Apply retry penalty and clamp
    const stars = computeStars(score); // Determine 0-3 stars
    const passed = stars >= 1; // Level passes with at least 1 star (score >= 50)
    return { score, stars, passed, attempts }; // Return normalized outcome bundle
}

/**
 * Aggregates total score and total stars across all levels recorded in state.
 * @param {Object} levelsMap - Dictionary mapping levelId -> { score, stars }.
 * @returns {{totalScore: number, maxScore: number, totalStars: number, maxStars: number}} Campaign totals.
 */
export function computeCampaignTotals(levelsMap) {
    let totalScore = 0; // Running sum of best scores
    let totalStars = 0; // Running sum of best stars
    const retainedLevelIds = [1, 2, 3];
    retainedLevelIds.forEach((id) => {
        const entry = levelsMap[id];
        if (entry) {
            totalScore += entry.score || 0;
            totalStars += entry.stars || 0;
        }
    });
    return {
        totalScore, // Earned total score
        maxScore: retainedLevelIds.length * SCORING.MAX_SCORE, // Maximum possible score (500)
        totalStars, // Earned total stars
        maxStars: retainedLevelIds.length * 3 // Maximum possible stars (15)
    };
}
