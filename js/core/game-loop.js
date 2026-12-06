
/**
 * @fileoverview Fixed-timestep requestAnimationFrame game loop for PHYSESCS.
 * Accumulates frame delta time (clamped to MAX_FRAME_DT_S) and steps physics at 120 Hz.
 */

import { LOOP } from '../constants.js'; // Import fixed timestep and max dt constants

/**
 * Coordinates fixed-timestep physics updates and variable-rate canvas rendering,
 * pausing automatically when the browser tab becomes hidden.
 */
export class GameLoop {
    /**
     * Constructs a new simulation loop bound to update and render callbacks.
     * @param {(dt: number) => void} onUpdate - Fixed-timestep physics update callback (dt in seconds).
     * @param {(alpha: number, elapsedS: number) => void} onRender - Render callback per animation frame.
     */
    constructor(onUpdate, onRender) {
        this.onUpdate = onUpdate; // Physics tick handler
        this.onRender = onRender; // Frame draw handler
        this.rafId = null; // Active requestAnimationFrame handle
        this.running = false; // Whether the loop is currently active
        this.paused = false; // Whether updates are temporarily paused
        this.lastTimestampMs = 0; // Previous frame timestamp in milliseconds
        this.accumulatorS = 0; // Leftover simulation time waiting for next fixed step
        this.elapsedS = 0; // Total simulated time in seconds
        this.tickBound = (ts) => this.tick(ts); // Pre-bound RAF callback
        this.visibilityBound = () => this.handleVisibilityChange(); // Pre-bound tab visibility listener
    }

    /**
     * Starts the requestAnimationFrame loop and attaches visibility pause handling.
     */
    start() {
        // Avoid starting duplicate loops if already running
        if (this.running) {
            return; // Loop already active
        }
        this.running = true; // Mark loop active
        this.paused = document.hidden; // Respect initial tab visibility
        this.lastTimestampMs = performance.now(); // Anchor frame clock to current time
        this.accumulatorS = 0; // Reset residual time accumulator
        document.addEventListener('visibilitychange', this.visibilityBound); // Auto-pause on tab switch
        this.rafId = requestAnimationFrame(this.tickBound); // Schedule first frame
    }

    /**
     * Stops the loop and detaches event listeners cleanly.
     */
    stop() {
        this.running = false; // Mark loop inactive
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId); // Cancel pending frame callback
            this.rafId = null; // Clear handle
        }
        document.removeEventListener('visibilitychange', this.visibilityBound); // Clean up visibility listener
    }

    /**
     * Sets manual pause state (e.g. while a help dialogue is open).
     * @param {boolean} isPaused - True to pause physics updates, false to resume.
     */
    setPaused(isPaused) {
        this.paused = Boolean(isPaused); // Update pause flag
        if (!this.paused) {
            this.lastTimestampMs = performance.now(); // Reset clock so resume has zero jump
            this.accumulatorS = 0; // Discard accumulated time across pause gap
        }
    }

    /**
     * Automatically pauses simulation when the page is hidden to preserve battery and stability.
     */
    handleVisibilityChange() {
        // Pause while hidden; reset timestamp when tab returns to foreground
        this.setPaused(document.hidden);
    }

    /**
     * Executes one animation frame: integrates fixed physics steps and triggers render.
     * @param {number} timestampMs - High-resolution frame timestamp from requestAnimationFrame.
     */
    tick(timestampMs) {
        // Exit immediately if stop() was called
        if (!this.running) {
            return; // Do not schedule further frames
        }
        // Compute elapsed seconds since last frame and clamp to prevent huge jumps after lag
        const rawDtS = (timestampMs - this.lastTimestampMs) / LOOP.MS_PER_SECOND; // Raw frame delta in seconds
        this.lastTimestampMs = timestampMs; // Advance previous timestamp
        const clampedDtS = Math.min(Math.max(0, rawDtS), LOOP.MAX_FRAME_DT_S); // Safe bounded delta time
        // Advance physics in fixed 1/120 s increments unless paused
        if (!this.paused) {
            this.accumulatorS += clampedDtS; // Add frame duration to accumulator
            while (this.accumulatorS >= LOOP.FIXED_DT_S) {
                this.onUpdate(LOOP.FIXED_DT_S); // Step physics with constant 1/120 s dt
                this.elapsedS += LOOP.FIXED_DT_S; // Advance total simulation clock
                this.accumulatorS -= LOOP.FIXED_DT_S; // Consume one fixed step
            }
        }
        // Compute interpolation fraction [0, 1) and render current scene
        const alpha = this.accumulatorS / LOOP.FIXED_DT_S; // Sub-step interpolation ratio
        this.onRender(alpha, this.elapsedS); // Invoke scene render callback
        this.rafId = requestAnimationFrame(this.tickBound); // Schedule next frame
    }
}
