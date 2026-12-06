/**
 * @fileoverview Persistent player profile, level unlock tracking, and per-level
 * scoring state backed by memory and browser localStorage.
 */

import { SCORING, UI_CONFIG } from '../constants.js'; // Import storage key and level count

/**
 * Builds a clean initial game state object for a new playthrough.
 * @returns {Object} Fresh state containing default player profile and empty level results.
 */
function createInitialState() {
    return {
        player: {
            name: 'Citizen', // Default player name until Level 1 registration
            age: 18, // Default age in years
            gender: 'male', // Default humanoid style ('male' | 'female')
            heightPx: 420, // Default height in logical pixels (5'0" = 60 in * 7 px/in)
            heightIn: 60, // Default height in inches (5 ft 0 in)
            heightM: 1.524, // Default height in meters (60 * 0.0254 m)
            massKg: 60, // Default mass in kilograms (kg)
            bmi: 25.83 // Default BMI in kg/m^2
        },
        unlockedLevel: 1, // Highest unlocked retained level index (1, 2, or 3)
        levels: {} // Map of levelId -> { score, stars, attempts, passed, formulas }
    };
}

/**
 * Manages player state across levels with safe localStorage persistence.
 */
export class GameState {
    /**
     * Loads persisted state from localStorage or falls back to a fresh state object.
     */
    constructor() {
        this.data = this.load(); // Initialize state from storage or defaults
    }

    /**
     * Safely reads and parses state JSON from localStorage.
     * @returns {Object} Parsed game state or fresh default state.
     */
    load() {
        const fallback = createInitialState(); // Prepare default structure
        try {
            const raw = window.localStorage.getItem(UI_CONFIG.STORAGE_KEY); // Read serialized JSON
            if (!raw) {
                return fallback; // Nothing saved yet
            }
            const parsed = JSON.parse(raw); // Parse stored JSON
            return {
                player: { ...fallback.player, ...(parsed.player || {}) }, // Merge saved player fields
                unlockedLevel: Number(parsed.unlockedLevel) || 1, // Restore unlock progression
                levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {} // Restore results
            };
        } catch {
            // Gracefully fall back to in-memory state if localStorage is blocked or corrupt
            return fallback;
        }
    }

    /**
     * Persists current in-memory state to localStorage safely.
     */
    save() {
        try {
            window.localStorage.setItem(UI_CONFIG.STORAGE_KEY, JSON.stringify(this.data)); // Serialize to localStorage
        } catch {
            // Ignore storage quota or privacy-mode errors without breaking gameplay
        }
    }

    /**
     * Resets all progress and profile values back to a fresh campaign.
     */
    resetAll() {
        this.data = createInitialState(); // Replace state with fresh defaults
        this.save(); // Persist reset state
    }

    /**
     * Updates stored player calibration measurements from Level 1.
     * @param {Object} profilePatch - Subset of player profile fields to merge.
     */
    updatePlayer(profilePatch) {
        this.data.player = { ...this.data.player, ...profilePatch }; // Merge updated player fields
        this.save(); // Persist updated profile
    }

    /**
     * Records a completed or failed attempt for a specific level and unlocks the next level if passed.
     * @param {number} levelId - Numeric level ID (1..5).
     * @param {Object} result - { score, stars, passed, attempts, formulas, summary }.
     */
    recordLevelResult(levelId, result) {
        const prev = this.data.levels[levelId] || { score: 0, stars: 0, attempts: 0, passed: false }; // Prior record
        const bestScore = Math.max(prev.score, result.score); // Keep highest score achieved
        const bestStars = Math.max(prev.stars, result.stars); // Keep highest star count achieved
        const passed = Boolean(prev.passed || result.passed); // Preserve passed status once earned
        this.data.levels[levelId] = {
            ...result, // Save latest formula readouts and summary
            score: bestScore, // Best score
            stars: bestStars, // Best stars
            passed // Pass flag
        };
        if (result.passed) {
            const nextLevel = levelId === 1 ? 2 : levelId === 2 ? 3 : null;
            if (nextLevel && nextLevel > this.data.unlockedLevel) {
                this.data.unlockedLevel = nextLevel;
            }
        }
        this.save(); // Persist updated level progression
    }

    /**
     * Increments and returns the attempt count for a given level.
     * @param {number} levelId - Numeric level ID (1..5).
     * @returns {number} Updated attempt count starting at 1.
     */
    incrementAttempt(levelId) {
        const prev = this.data.levels[levelId] || { score: 0, stars: 0, attempts: 0, passed: false }; // Prior record
        const nextAttempts = (prev.attempts || 0) + 1; // Increment attempt counter
        this.data.levels[levelId] = { ...prev, attempts: nextAttempts }; // Store updated count
        this.save(); // Persist attempt counter
        return nextAttempts; // Return new attempt count
    }

    /**
     * Returns the current stored attempt count for a given level (minimum 0).
     * @param {number} levelId - Numeric level ID (1..5).
     * @returns {number} Recorded attempts so far.
     */
    getAttempts(levelId) {
        const entry = this.data.levels[levelId]; // Look up level record
        return entry && typeof entry.attempts === 'number' ? entry.attempts : 0; // Return count or 0
    }

    /**
     * Checks whether a level is currently unlocked for play.
     * @param {number} levelId - Numeric level ID (1..5).
     * @returns {boolean} True if levelId <= unlockedLevel.
     */
    isLevelUnlocked(levelId) {
        return levelId <= this.data.unlockedLevel; // Sequential unlock check
    }
}
