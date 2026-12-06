/**
 * @fileoverview Level dialogue box controller with typewriter animation,
 * automatic desktop vs. touch control instructions, and "?" help reopen support.
 */

import { UI_CONFIG } from '../constants.js'; // Import typewriter rate and media queries
import { InputManager } from './input.js'; // Import touch device detection helper

/**
 * Controls the Cream/Dark-Brown dialogue modal explaining each level's story,
 * controls (desktop vs touch), and physics concept before starting or on "?" help.
 */
export class DialogueBox {
    /**
     * Binds to the dialogue modal DOM elements.
     * @param {Object} elements - DOM references { root, title, keycap, story, concept, controls, startBtn }.
     */
    constructor(elements) {
        this.el = elements; // Store modal DOM node references
        this.timerId = null; // Active typewriter interval/RAF handle
        this.fullText = ''; // Full story text target for typewriter skip
        this.onStartCallback = null; // Callback executed when player presses Start
        // Bind Start button click to dismiss modal and invoke start callback
        this.el.startBtn.addEventListener('click', () => this.confirm());
        // Allow clicking the story paragraph to skip typewriter animation immediately
        this.el.story.addEventListener('click', () => this.finishTypewriter());
    }

    /**
     * Opens the dialogue modal populated with a level's metadata.
     * @param {Object} levelMeta - Level metadata entry from LEVEL_META in constants.js.
     * @param {() => void} onStart - Callback triggered when Start is clicked or Enter pressed.
     */
    open(levelMeta, onStart) {
        this.onStartCallback = onStart; // Store start handler
        this.el.keycap.textContent = levelMeta.keyLabel; // Render level keyboard key badge
        this.el.title.textContent = levelMeta.title; // Render level title
        this.el.concept.textContent = levelMeta.dialogue.concept; // Render physics concept summary
        // Automatically choose touch gesture text on coarse-pointer devices, keyboard on desktop
        const isTouch = InputManager.isTouchDevice(); // Detect primary input type
        this.el.controls.textContent = isTouch ? levelMeta.dialogue.controlsTouch : levelMeta.dialogue.controlsDesktop;
        this.el.root.hidden = false; // Reveal dialogue modal overlay
        this.startTypewriter(levelMeta.dialogue.story); // Animate story text smoothly
        this.el.startBtn.focus(); // Move keyboard focus onto Start button for accessibility
    }

    /**
     * Closes the dialogue modal and clears any active typewriter timer.
     */
    close() {
        this.stopTypewriter(); // Cancel pending typewriter updates
        this.el.root.hidden = true; // Hide dialogue modal overlay
    }

    /**
     * Returns whether the dialogue modal is currently visible.
     * @returns {boolean} True when open.
     */
    isOpen() {
        return !this.el.root.hidden; // Visible when hidden attribute is false
    }

    /**
     * Confirms the dialogue: finishes typewriter if still typing, otherwise closes and starts level.
     */
    confirm() {
        // First click/Enter while typing reveals all remaining text immediately
        if (this.timerId !== null) {
            this.finishTypewriter(); // Reveal full story text
            return; // Keep modal open one step so player can read it
        }
        this.close(); // Hide modal
        if (this.onStartCallback) {
            const cb = this.onStartCallback; // Capture callback reference before clearing
            this.onStartCallback = null; // Prevent duplicate invocations
            cb(); // Start or resume level gameplay
        }
    }

    /**
     * Reveals story text character-by-character, or instantaneously if reduced motion is enabled.
     * @param {string} text - Story paragraph text.
     */
    startTypewriter(text) {
        this.stopTypewriter(); // Clear any previous animation
        this.fullText = text; // Save full string
        const reduceMotion = Boolean(window.matchMedia && window.matchMedia(UI_CONFIG.REDUCED_MOTION_QUERY).matches);
        if (reduceMotion) {
            this.el.story.textContent = text; // Render full text immediately for reduced motion
            return; // Skip timer animation
        }
        let charIndex = 0; // Current revealed character count
        const intervalMs = Math.round(1000 / UI_CONFIG.TYPEWRITER_CHARS_PER_SEC); // Step interval in ms
        this.el.story.textContent = ''; // Clear previous text
        this.timerId = window.setInterval(() => {
            charIndex += 1; // Advance one character
            this.el.story.textContent = this.fullText.slice(0, charIndex); // Update visible substring
            if (charIndex >= this.fullText.length) {
                this.stopTypewriter(); // Stop once entire string is displayed
            }
        }, intervalMs);
    }

    /**
     * Immediately displays the full story text and stops the typewriter timer.
     */
    finishTypewriter() {
        this.stopTypewriter(); // Stop active interval
        this.el.story.textContent = this.fullText; // Show complete story string
    }

    /**
     * Clears the typewriter interval if active.
     */
    stopTypewriter() {
        if (this.timerId !== null) {
            clearInterval(this.timerId); // Stop scheduled interval
            this.timerId = null; // Reset handle
        }
    }
}
