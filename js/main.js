/**
 * @fileoverview Main entry point, screen router, level sequencer, and debug
 * placeholder gallery controller for PHYSESCS.
 */

import { CANVAS, GALLERY_CONFIG, LEVEL_META, PALETTE, UI_CONFIG } from './constants.js'; // Import config constants
import { ASSET_MANIFEST } from '../resources/assets.js'; // Import asset manifest for gallery listing
import { AssetLoader } from './core/asset-loader.js'; // Import image/placeholder asset loader
import { DialogueBox } from './core/dialogue.js'; // Import dialogue modal controller
import { GameLoop } from './core/game-loop.js'; // Import fixed-timestep RAF game loop
import { InputManager } from './core/input.js'; // Import keyboard/touch input manager
import { Renderer } from './core/renderer.js'; // Import letterboxed 1280x720 canvas renderer
import { evaluateLevelOutcome } from './core/scoring.js'; // Import score and star evaluator
import { GameState } from './core/state.js'; // Import persisted game state manager
import { UIManager } from './core/ui.js'; // Import DOM UI helpers
import { createLevel1 } from '../levels/level1-enter.js'; // Import Level 1 factory
import { createLevel2 } from '../levels/level2-shift.js'; // Import Level 2 factory
import { createLevel3 } from '../levels/level3-ctrl.js'; // Import Level 3 factory

/** Maps retained numeric level IDs (1, 2, 3) to their level module factory functions. */
const LEVEL_FACTORIES = Object.freeze({
    1: createLevel1, // Level 1: Enter (Measurement)
    2: createLevel2, // Level 2: Shift (Vectors)
    3: createLevel3 // Level 3: Ctrl (Tension forces)
});

/**
 * Queries and returns all required static DOM elements from index.html.
 * @returns {Object} Dictionary of DOM element references.
 */
function queryDomElements() {
    return {
        welcomeScreen: document.getElementById('welcome-screen'), // Welcome view container
        levelScreen: document.getElementById('level-screen'), // Active level stage container
        resultScreen: document.getElementById('result-screen'), // Per-level result card
        finalScreen: document.getElementById('final-screen'), // Campaign final results screen
        playBtn: document.getElementById('play-btn'), // Welcome screen Play button
        galleryBtn: document.getElementById('gallery-btn'), // Optional link to placeholder gallery
        canvas: document.getElementById('game-canvas'), // Main 1280x720 game canvas
        levelDomLayer: document.getElementById('level-dom-layer'), // Overlay container for DOM-heavy Level 1
        hudTitle: document.getElementById('hud-title'), // HUD level title
        hudTimer: document.getElementById('hud-timer'), // HUD elapsed seconds readout
        hudAttempts: document.getElementById('hud-attempts'), // HUD attempt counter
        hudReadouts: document.getElementById('hud-readouts'), // HUD live physics readout
        galleryBackBtn: document.getElementById('gallery-back-btn'), // Gallery return-to-welcome button
        helpBtn: document.getElementById('hud-help-btn'), // "?" button to reopen dialogue
        rotateOverlay: document.getElementById('rotate-overlay'), // Portrait-phone rotate prompt
        toast: document.getElementById('toast-banner'), // Bottom status toast banner
        dialogueRoot: document.getElementById('dialogue-modal'), // Dialogue modal backdrop
        dialogueKeycap: document.getElementById('dialogue-keycap'), // Keycap badge inside dialogue
        dialogueTitle: document.getElementById('dialogue-title'), // Dialogue heading
        dialogueStory: document.getElementById('dialogue-story'), // Typewriter story text
        dialogueConcept: document.getElementById('dialogue-concept'), // Physics concept summary
        dialogueControls: document.getElementById('dialogue-controls'), // Device-specific controls text
        dialogueStartBtn: document.getElementById('dialogue-start-btn'), // Dialogue Start button
        resultTitle: document.getElementById('result-title'), // Result card title
        resultScore: document.getElementById('result-score'), // Result card score badge
        resultStars: document.getElementById('result-stars'), // Result card star string
        resultSummary: document.getElementById('result-summary'), // Result card narrative summary
        resultFormulas: document.getElementById('result-formulas'), // Result card plugged-in formulas list
        resultNextBtn: document.getElementById('result-next-btn'), // Next level button
        resultRetryBtn: document.getElementById('result-retry-btn'), // Retry level button
        finalProfile: document.getElementById('final-profile'), // Final player profile block
        finalLevels: document.getElementById('final-levels'), // Final per-level score list
        finalTotals: document.getElementById('final-totals'), // Final total score and stars
        playAgainBtn: document.getElementById('play-again-btn') // Play again button
    };
}

/**
 * Top-level application coordinator managing screens, active level lifecycle, and debug gallery.
 */
class PhysescsApp {
    /**
     * Constructs core managers and binds DOM events.
     */
    constructor() {
        this.dom = queryDomElements(); // Cache DOM node references
        this.state = new GameState(); // Load saved or fresh player progress
        this.assets = new AssetLoader(); // Initialize asset loader and placeholder fallback
        this.renderer = new Renderer(this.dom.canvas); // Initialize responsive 1280x720 canvas renderer
        this.ui = new UIManager(this.dom); // Initialize DOM screen and HUD controller
        this.dialogue = new DialogueBox({
            root: this.dom.dialogueRoot, // Modal root
            keycap: this.dom.dialogueKeycap, // Keycap badge
            title: this.dom.dialogueTitle, // Title heading
            story: this.dom.dialogueStory, // Story paragraph
            concept: this.dom.dialogueConcept, // Physics concept paragraph
            controls: this.dom.dialogueControls, // Desktop or touch instructions
            startBtn: this.dom.dialogueStartBtn // Start button
        });
        this.input = new InputManager(this.dom.canvas, (action) => this.routeAction(action)); // Unified input handler
        this.loop = new GameLoop(
            (dt) => this.updateFrame(dt), // Fixed-timestep physics tick
            (_alpha, elapsedS) => this.renderFrame(elapsedS) // Per-frame canvas render
        );
        this.activeLevel = null; // Currently mounted level module instance
        this.activeLevelId = 1; // Current retained level numeric ID (1..3)
        this.isGalleryMode = false; // Whether ?debug=placeholders gallery mode is active
        this.galleryTimeS = 0; // Elapsed animation time for gallery mode
    }

    /**
     * Preloads assets, attaches global UI handlers, and enters either gallery or welcome view.
     */
    async boot() {
        await this.assets.preloadAll(); // Preload manifest images with placeholder fallback
        this.bindEvents(); // Attach button and orientation event handlers
        const params = new URLSearchParams(window.location.search); // Inspect URL query parameters
        if (params.get('debug') === 'placeholders') {
            this.enterPlaceholderGallery(); // Launch animated placeholder gallery
            return; // Skip welcome screen in debug gallery mode
        }
        this.ui.showScreen('welcome'); // Display welcome screen on normal boot
    }

    /**
     * Attaches Play, Help, Gallery, and responsive orientation listeners.
     */
    bindEvents() {
        this.dom.playBtn.addEventListener('click', () => this.startCampaign()); // Start from Welcome Play button
        this.dom.helpBtn.addEventListener('click', () => this.reopenHelpDialogue()); // Reopen level dialogue via "?"
        if (this.dom.galleryBtn) {
            this.dom.galleryBtn.addEventListener('click', () => this.enterPlaceholderGallery()); // Open gallery
        }
        if (this.dom.galleryBackBtn) {
            this.dom.galleryBackBtn.addEventListener('click', () => this.exitPlaceholderGallery()); // Return from gallery
        }
        window.addEventListener('resize', () => this.checkOrientationLock()); // Re-evaluate rotate overlay on resize
        window.addEventListener('orientationchange', () => this.checkOrientationLock()); // Re-evaluate on rotate
    }

    /**
     * Starts or resumes the campaign at Level 1 (or the latest unlocked level).
     */
    startCampaign() {
        this.isGalleryMode = false; // Ensure normal gameplay mode
        this.launchLevel(1); // Begin at Level 1: Enter
    }

    /**
     * Activates the ?debug=placeholders gallery showcasing every animated placeholder shape.
     */
    enterPlaceholderGallery() {
        this.destroyActiveLevel(); // Clean up any running level first
        this.isGalleryMode = true; // Enable gallery rendering mode
        this.galleryTimeS = 0; // Reset gallery animation clock
        this.ui.showScreen('level'); // Show canvas stage screen
        this.dom.galleryBackBtn.hidden = false; // Show gallery Back button
        this.dom.helpBtn.hidden = true; // Hide level Help button in gallery mode
        this.renderer.resize(); // Recompute 1280x720 fitted dimensions now that stage is visible
        this.ui.setRotateOverlay(false); // Gallery adapts to any viewport without locking portrait
        this.ui.updateHud({
            title: 'Placeholder Gallery (?debug=placeholders)', // Gallery HUD heading
            timeS: 0, // Initial clock
            attempts: 0, // No attempts in debug view
            readouts: 'Showing all 12 placeholder shapes & 7 time-driven animations' // Readout summary
        });
        this.loop.setPaused(false); // Ensure simulation ticks
        this.loop.start(); // Start RAF animation loop
    }

    /** Returns from the placeholder gallery to the default welcome page. */
    exitPlaceholderGallery() {
        this.loop.stop(); // Stop gallery animation loop
        this.isGalleryMode = false; // Leave gallery mode
        this.dom.galleryBackBtn.hidden = true; // Hide gallery-only Back button
        this.dom.helpBtn.hidden = false; // Restore normal HUD Help button
        this.ui.showScreen('welcome'); // Return to default welcome page

        const url = new URL(window.location.href); // Inspect current URL
        if (url.searchParams.has('debug')) {
            url.searchParams.delete('debug'); // Remove gallery debug mode
            window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`); // Update address bar
        }
    }

    /**
     * Initializes a level module, shows its dialogue box, and starts the simulation loop.
     * @param {number} levelId - Numeric level ID (1..3).
     */
    launchLevel(levelId) {
        const meta = LEVEL_META.find((item) => item.id === levelId); // Look up level metadata
        const factory = LEVEL_FACTORIES[levelId]; // Look up level module factory
        if (!meta || !factory) {
            this.ui.showToast('Level not found.'); // Guard against invalid level IDs
            return; // Abort launch
        }
        this.destroyActiveLevel(); // Dispose of any prior level instance
        this.dom.galleryBackBtn.hidden = true; // Hide gallery-only Back button
        this.dom.helpBtn.hidden = false; // Show level Help button
        this.activeLevelId = levelId; // Track active level ID
        this.isGalleryMode = false; // Disable debug gallery mode
        const attempts = this.state.incrementAttempt(levelId); // Record new attempt number
        this.ui.showScreen('level'); // Display level stage container
        this.renderer.resize(); // Recompute canvas size after unhiding stage
        this.ui.updateHud({ title: meta.title, timeS: 0, attempts, readouts: 'Ready' }); // Populate HUD
        this.checkOrientationLock(); // Show rotate overlay on portrait phones if required
        this.activeLevel = factory(); // Instantiate level controller
        this.activeLevel.init({
            assets: this.assets, // Shared asset/placeholder renderer
            renderer: this.renderer, // Shared 1280x720 canvas renderer
            state: this.state, // Shared persistent game state
            ui: this.ui, // Shared DOM UI helpers
            domLayer: this.dom.levelDomLayer, // Overlay container for Level 1 DOM controls
            onComplete: (rawOutcome) => this.handleLevelComplete(levelId, rawOutcome) // Completion callback
        });
        this.loop.setPaused(true); // Pause updates while dialogue box is open
        this.loop.start(); // Begin rendering background preview behind modal
        this.dialogue.open(meta, () => {
            this.loop.setPaused(false); // Resume physics ticks once player clicks Start
            if (this.activeLevel) {
                this.activeLevel.start(); // Notify level that active play has started
            }
        });
    }

    /**
     * Reopens the current level's dialogue box via the "?" HUD button while pausing physics.
     */
    reopenHelpDialogue() {
        const meta = LEVEL_META.find((item) => item.id === this.activeLevelId); // Lookup current level metadata
        if (!meta || this.isGalleryMode) {
            return; // Nothing to show in gallery mode
        }
        this.loop.setPaused(true); // Pause simulation while reading help
        this.dialogue.open(meta, () => {
            this.loop.setPaused(false); // Resume simulation when dismissed
        });
    }

    /**
     * Evaluates a completed level attempt, stores results, and shows the level result card.
     * @param {number} levelId - Completed level ID (1..3).
     * @param {Object} rawOutcome - { rawScore, formulas, summary }.
     */
    handleLevelComplete(levelId, rawOutcome) {
        this.loop.setPaused(true); // Halt level simulation
        const attempts = Math.max(1, this.state.getAttempts(levelId)); // Fetch current attempt count
        const scored = evaluateLevelOutcome(rawOutcome.rawScore || 0, attempts); // Apply retry penalty & stars
        const fullResult = { ...scored, formulas: rawOutcome.formulas || [], summary: rawOutcome.summary || '' };
        this.state.recordLevelResult(levelId, fullResult); // Persist score and unlock next level
        const meta = LEVEL_META.find((item) => item.id === levelId); // Fetch level metadata
        this.ui.showLevelResult(meta, fullResult, {
            onNext: () => this.advanceFromLevel(levelId), // Advance to next level or final screen
            onRetry: () => this.launchLevel(levelId) // Retry current level
        });
    }

    /**
     * Advances to Level 2 or Level 3, or shows the final campaign results after Level 3.
     * @param {number} completedId - Just-finished level ID (1..3).
     */
    advanceFromLevel(completedId) {
        this.destroyActiveLevel(); // Clean up completed level
        if (completedId === 1) {
            this.launchLevel(2); // Advance to retained Level 2
            return;
        }
        if (completedId === 2) {
            this.launchLevel(3); // Advance to retained Level 3
            return;
        }
        this.loop.stop(); // Stop RAF loop on final summary screen
        this.ui.showFinalSummary(this.state.data, () => {
            this.state.resetAll(); // Reset campaign progress for Play Again
            this.ui.showScreen('welcome'); // Return to welcome screen
        });
    }

    /**
     * Routes abstract InputManager actions to welcome, dialogue, or active level.
     * @param {Object} action - { type, active, value }.
     */
    routeAction(action) {
        // Confirm (Enter / tap) advances Welcome screen or active Dialogue modal
        if (action.type === 'confirm' && action.active) {
            if (!this.dom.welcomeScreen.hidden) {
                this.startCampaign(); // Enter or tap on Welcome starts Level 1
                return; // Consumed by welcome screen
            }
            if (this.dialogue.isOpen()) {
                this.dialogue.confirm(); // Enter confirms dialogue
                return; // Consumed by dialogue box
            }
        }
        if (this.activeLevel && !this.loop.paused) {
            this.activeLevel.handleAction(action); // Forward action to active level
        }
    }

    /**
     * Advances either gallery clock or active level physics by fixed timestep dt.
     * @param {number} dt - Fixed timestep in seconds (1/120 s).
     */
    updateFrame(dt) {
        if (this.isGalleryMode) {
            this.galleryTimeS += dt; // Advance placeholder animation clock
            this.ui.updateHud({ timeS: this.galleryTimeS }); // Update HUD timer in gallery
            return; // Skip level update
        }
        if (this.activeLevel) {
            this.activeLevel.update(dt); // Step active level simulation
        }
    }

    /**
     * Clears the 1280x720 frame and renders either the placeholder gallery or active level.
     * @param {number} elapsedS - Total elapsed loop time in seconds.
     */
    renderFrame(elapsedS) {
        this.renderer.beginFrame(PALETTE.DARK_BROWN); // Reset DPR transform and clear canvas
        if (this.isGalleryMode) {
            this.renderPlaceholderGallery(this.renderer.ctx, elapsedS); // Draw all animated placeholders
            return; // Done rendering gallery
        }
        if (this.activeLevel) {
            this.activeLevel.render(this.renderer.ctx); // Draw active level scene
        }
    }

    /**
     * Renders every manifest entry in a 5x3 grid to visually verify shapes and animations.
     * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
     * @param {number} elapsedS - Elapsed simulation time in seconds.
     */
    renderPlaceholderGallery(ctx, elapsedS) {
        const reduceMotion = Boolean(window.matchMedia && window.matchMedia(UI_CONFIG.REDUCED_MOTION_QUERY).matches);
        this.renderer.drawText('ANIMATED PLACEHOLDER GALLERY', CANVAS.LOGICAL_WIDTH_PX * 0.5, GALLERY_CONFIG.TITLE_Y_PX, {
            color: PALETTE.GOLD, font: '700 26px system-ui, sans-serif', align: 'center' // Gallery banner
        });
        const entries = Object.entries(ASSET_MANIFEST); // Iterate over all manifest entries
        entries.forEach(([id, entry], index) => {
            const col = index % GALLERY_CONFIG.COLUMNS; // Column index (0..4)
            const row = Math.floor(index / GALLERY_CONFIG.COLUMNS); // Row index (0..2)
            const cx = GALLERY_CONFIG.MARGIN_X_PX + col * GALLERY_CONFIG.CELL_WIDTH_PX; // Cell center X
            const cy = GALLERY_CONFIG.MARGIN_Y_PX + row * GALLERY_CONFIG.CELL_HEIGHT_PX; // Cell center Y
            // Draw asset using AssetLoader (falls back automatically to animated placeholder)
            this.assets.drawAsset(ctx, id, cx, cy, elapsedS, {
                w: Math.min(entry.w, 126), // Scale oversized items cleanly inside gallery cell
                h: Math.min(entry.h, 84), // Fit tall shapes cleanly above animation caption
                reducedMotion: reduceMotion // Respect accessibility reduced motion setting
            });
            // Draw small animation tag beneath shape label with clear vertical margin
            this.renderer.drawText(`anim: ${entry.placeholder.anim}`, cx, cy + 86, {
                color: PALETTE.AMBER, font: '600 12px system-ui, sans-serif', align: 'center' // Animation caption
            });
        });
    }

    /**
     * Shows the rotate-device overlay on portrait mobile viewports during Levels 2-5.
     */
    checkOrientationLock() {
        if (this.isGalleryMode || this.dom.levelScreen.hidden) {
            this.ui.setRotateOverlay(false); // Never block welcome, results, or gallery
            return; // Exit early
        }
        const meta = LEVEL_META.find((item) => item.id === this.activeLevelId); // Current level metadata
        const isPortrait = window.innerHeight > window.innerWidth; // Portrait viewport check
        const isPhoneWidth = window.innerWidth < 768; // Narrow phone screen check
        this.ui.setRotateOverlay(Boolean(meta && meta.requiresLandscape && isPortrait && isPhoneWidth));
    }

    /**
     * Destroys the currently active level and clears any level-owned DOM controls.
     */
    destroyActiveLevel() {
        if (this.activeLevel) {
            this.activeLevel.destroy(); // Invoke level cleanup hook
            this.activeLevel = null; // Release reference
        }
        if (this.dom.levelDomLayer) {
            this.dom.levelDomLayer.innerHTML = ''; // Clear level-injected DOM elements
        }
    }
}

// Instantiate and boot PHYSESCS once DOM content is parsed
const app = new PhysescsApp(); // Create root application instance
window.addEventListener('DOMContentLoaded', () => app.boot()); // Boot app cleanly on DOM ready
