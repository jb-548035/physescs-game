/**
 * @fileoverview Level 1 ("Enter" — Measurement) interactive calibration module.
 * Implements Citizen Registration, Pixel Ruler Height Calibration, Balance Scale
 * Mass Calibration, Mystery Crate Challenge, Personalized Quiz, and BMI summary.
 */

import { CANVAS, LEVEL1, PALETTE, PHYSICS } from '../js/constants.js'; // Import Level 1 bounds and constants
import {
    accuracyScore,
    bmi,
    bmiCategory,
    clamp,
    gramsToKg,
    inchesToCm,
    inchesToFeetInches,
    inchesToMeters,
    inchesToPx,
    isWithinTolerance,
    pxToInches,
    weightForceN
} from '../js/core/physics.js'; // Import pure measurement and conversion formulas
import { escapeHtml } from '../js/core/ui.js'; // Import HTML escaping helper

/**
 * Formats integer grams into a compact weight label (e.g. '20 kg' or '0.10 kg').
 * @param {number} grams - Weight denomination in integer grams (g).
 * @returns {string} Human-readable kilogram label.
 */
function formatDenomLabel(grams) {
    const kg = gramsToKg(grams); // Convert integer grams to kilograms via physics.js
    return kg >= 1 ? `${kg.toFixed(0)} kg` : `${kg.toFixed(2)} kg`; // Show 2 decimals below 1 kg
}

/**
 * Summarizes an array of integer-gram weights into grouped counts (e.g. '2 × 20 kg, 1 × 5 kg').
 * @param {number[]} weightsG - Array of placed weights in integer grams (g).
 * @returns {string} Readable breakdown string.
 */
function summarizeWeights(weightsG) {
    if (weightsG.length === 0) {
        return 'Pan is empty (0 weights)'; // Empty pan message
    }
    const counts = new Map(); // Track count per denomination in grams
    for (const g of weightsG) {
        counts.set(g, (counts.get(g) || 0) + 1); // Tally placed weights
    }
    return LEVEL1.WEIGHT_DENOMINATIONS_G
        .filter((g) => counts.has(g)) // Preserve descending denomination order
        .map((g) => `${counts.get(g)} × ${formatDenomLabel(g)}`) // Format quantity × label
        .join(', '); // Join with commas
}

/**
 * Generates a random mystery crate mass between 0.50 and 35.00 kg in 0.01 kg increments.
 * @returns {number} True crate mass in integer grams (500..35000 g in 10 g steps).
 */
function generateMysteryCrateGrams() {
    const spanCg = LEVEL1.CRATE_MAX_CG - LEVEL1.CRATE_MIN_CG + 1; // Number of 0.01 kg steps
    const randomCg = LEVEL1.CRATE_MIN_CG + Math.floor(Math.random() * spanCg); // Random centigram value
    return randomCg * 10; // Convert centigrams (0.01 kg) into integer grams (10 g)
}

/**
 * Draws the vertical 0-7 ft pixel ruler and foot/inch ticks onto the 1280x720 canvas.
 * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
 */
function drawVerticalRuler(ctx) {
    const groundY = LEVEL1.RULER_GROUND_Y_PX; // Baseline Y coordinate (0 ft)
    const rulerX = LEVEL1.RULER_X_PX; // Left edge X of the ruler bar
    const totalInches = LEVEL1.RULER_MAX_FT * PHYSICS.INCHES_PER_FOOT; // 84 inches (7 ft)
    const rulerHeightPx = inchesToPx(totalInches); // Total ruler height in logical pixels (588 px)
    // Draw ground platform line spanning hero and ruler
    ctx.strokeStyle = PALETTE.GOLD; // High-visibility ground line
    ctx.lineWidth = 3; // Crisp 3 px floor line
    ctx.beginPath(); // Start floor line
    ctx.moveTo(220, groundY); // Left ground anchor
    ctx.lineTo(1060, groundY); // Right ground anchor
    ctx.stroke(); // Render floor
    // Draw Cream ruler body with Dark Brown ticks and 14 px top/bottom cap padding
    ctx.fillStyle = PALETTE.CREAM; // Light ruler background
    ctx.fillRect(rulerX, groundY - rulerHeightPx - 14, 78, rulerHeightPx + 24); // Ruler body
    ctx.strokeStyle = PALETTE.DARK_BROWN; // Dark Brown tick color
    ctx.lineWidth = 2; // Ruler border width
    ctx.strokeRect(rulerX, groundY - rulerHeightPx - 14, 78, rulerHeightPx + 24); // Ruler outline
    ctx.fillStyle = PALETTE.DARK_BROWN; // Label ink
    ctx.font = '700 15px system-ui, sans-serif'; // Tick label font
    ctx.textBaseline = 'middle'; // Center labels vertically on foot ticks
    ctx.textAlign = 'left'; // Left-align foot numbers inside ruler
    for (let inch = 0; inch <= totalInches; inch += 1) {
        const y = groundY - inchesToPx(inch); // Tick Y position in logical pixels
        const isFoot = inch % PHYSICS.INCHES_PER_FOOT === 0; // Major tick every 12 inches
        const tickLen = isFoot ? 26 : 12; // Major vs minor tick width
        ctx.beginPath(); // Start tick stroke
        ctx.moveTo(rulerX, y); // Tick left edge
        ctx.lineTo(rulerX + tickLen, y); // Tick end
        ctx.stroke(); // Draw tick
        if (isFoot) {
            ctx.fillText(`${inch / PHYSICS.INCHES_PER_FOOT}'`, rulerX + 34, y); // Draw foot label e.g. 5'
        }
    }
}

/**
 * Draws a horizontal dashed indicator line from the top of the character's head to the ruler
 * plus a circular drag handle on the head top.
 * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
 * @param {number} headTopY - Exact Y coordinate of the top of the character's head (px).
 * @param {string} feetLabel - Formatted feet/inches label shown beside the indicator.
 */
function drawHeightIndicator(ctx, headTopY, feetLabel) {
    ctx.save(); // Isolate dashed stroke state
    ctx.setLineDash([8, 6]); // Dashed horizontal sightline
    ctx.strokeStyle = PALETTE.GOLD; // High-contrast Gold indicator line
    ctx.lineWidth = 3; // Indicator line thickness
    ctx.beginPath(); // Start horizontal indicator
    ctx.moveTo(LEVEL1.HERO_X_PX, headTopY); // Anchor at top of head
    ctx.lineTo(LEVEL1.RULER_X_PX, headTopY); // Meet ruler edge
    ctx.stroke(); // Draw dashed indicator
    ctx.restore(); // Restore solid stroke state
    // Draw draggable head-top handle circle
    ctx.fillStyle = PALETTE.BURNT_ORANGE; // Interactive handle fill
    ctx.strokeStyle = PALETTE.CREAM; // Crisp rim
    ctx.lineWidth = 3; // Rim width
    ctx.beginPath(); // Start drag handle circle
    ctx.arc(LEVEL1.HERO_X_PX, headTopY, LEVEL1.HEAD_HANDLE_RADIUS_PX, 0, Math.PI * 2); // Handle circle
    ctx.fill(); // Fill handle
    ctx.stroke(); // Stroke handle
    // Draw live ft/in pill above indicator line
    ctx.fillStyle = PALETTE.DARK_BROWN; // Dark pill backdrop
    ctx.fillRect(LEVEL1.HERO_X_PX + 70, headTopY - 34, 150, 28); // Label pill
    ctx.fillStyle = PALETTE.GOLD; // Gold text on Dark Brown (7.55:1)
    ctx.font = '700 15px system-ui, sans-serif'; // Readout font
    ctx.textAlign = 'center'; // Center inside pill
    ctx.textBaseline = 'middle'; // Vertical center
    ctx.fillText(feetLabel, LEVEL1.HERO_X_PX + 145, headTopY - 20); // Draw feet & inches readout
}

/**
 * Draws the balance/platform scale with animated needle and stacked weights (Step 3 or Step 4 crate).
 * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
 * @param {Object} stateObj - { needleKg, panWeightsG, isCrateStep, crateMassG, timeS, assets }.
 */
function drawBalanceScale(ctx, stateObj) {
    const cx = 640; // Horizontal center of the balance scale
    const baseY = 610; // Ground baseline of the scale
    const measuredKg = gramsToKg(stateObj.panWeightsG.reduce((sum, g) => sum + g, 0)); // Sum placed weights
    const crateKg = gramsToKg(stateObj.crateMassG || 0); // Mystery crate mass in kg
    const deltaKg = measuredKg - crateKg; // Positive when player's right pan is heavier
    const beamTiltRad = stateObj.isCrateStep ? Math.tanh(deltaKg * 0.45) * 0.24 : 0; // Sensitive tilt curve
    if (stateObj.isCrateStep) {
        const status = Math.abs(deltaKg) <= 0.02 ? 'BALANCED!' : deltaKg < 0 ? 'Crate Heavier — Add More' : 'Weights Heavier — Remove Some';
        ctx.fillStyle = Math.abs(deltaKg) <= 0.02 ? PALETTE.GOLD : PALETTE.CREAM; // Highlight when balanced
        ctx.font = '700 22px system-ui, sans-serif'; // Clear balance indicator font
        ctx.textAlign = 'center'; // Center above scale
        ctx.fillText(status, cx, 118); // Render live balance guidance
    }
    // Draw scale pedestal base
    ctx.fillStyle = PALETTE.BROWN; // Pedestal mid-tone
    ctx.strokeStyle = PALETTE.GOLD; // Gold trim
    ctx.lineWidth = 3; // Stroke thickness
    ctx.fillRect(cx - 110, baseY - 36, 220, 36); // Pedestal base
    ctx.strokeRect(cx - 110, baseY - 36, 220, 36); // Base border
    ctx.fillRect(cx - 20, baseY - 230, 40, 194); // Vertical column
    // Draw circular analog dial with spring-animated needle
    const dialY = baseY - 140; // Dial center Y
    ctx.fillStyle = PALETTE.CREAM; // Cream dial face
    ctx.beginPath(); // Start dial circle
    ctx.arc(cx, dialY, 64, 0, Math.PI * 2); // Dial circle
    ctx.fill(); // Fill dial
    ctx.stroke(); // Stroke dial rim
    const frac = clamp(stateObj.needleKg / LEVEL1.SCALE_NEEDLE_MAX_KG, 0, 1); // Needle deflection ratio
    const needleAngle = -Math.PI * 0.8 + frac * Math.PI * 1.6; // Sweep -144 deg to +144 deg
    ctx.strokeStyle = PALETTE.BURNT_ORANGE; // Needle pointer color
    ctx.lineWidth = 4; // Needle width
    ctx.beginPath(); // Start needle line
    ctx.moveTo(cx, dialY); // Dial center
    ctx.lineTo(cx + Math.cos(needleAngle) * 50, dialY + Math.sin(needleAngle) * 50); // Needle tip
    ctx.stroke(); // Draw needle
    ctx.fillStyle = PALETTE.DARK_BROWN; // Dark readout label
    ctx.font = '700 15px system-ui, sans-serif'; // Dial text font
    ctx.textAlign = 'center'; // Center text
    ctx.fillText(`${stateObj.needleKg.toFixed(2)} kg`, cx, dialY + 34); // Live needle kg label
    // Draw tilting balance beam and pan(s)
    ctx.save(); // Isolate beam rotation
    ctx.translate(cx, baseY - 245); // Pivot point at top of column
    ctx.rotate(beamTiltRad); // Rotate beam by mass imbalance
    ctx.fillStyle = PALETTE.GOLD; // Beam bar color
    ctx.fillRect(-260, -8, 520, 16); // Horizontal balance beam
    if (stateObj.isCrateStep) {
        // Left pan holds mystery crate; right pan holds player weights
        drawPanAndWeights(ctx, -200, 16, [], true, stateObj); // Left crate pan
        drawPanAndWeights(ctx, 200, 16, stateObj.panWeightsG, false, stateObj); // Right weight pan
    } else {
        // Single central weighing pan for player mass calibration
        drawPanAndWeights(ctx, 0, -24, stateObj.panWeightsG, false, stateObj); // Central pan
    }
    ctx.restore(); // Restore unrotated transform
}

/**
 * Draws a scale pan and stacks placed weight blocks (or the mystery crate) above it.
 * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
 * @param {number} px - Local pan center X coordinate.
 * @param {number} py - Local pan surface Y coordinate.
 * @param {number[]} weightsG - Array of placed weights in integer grams.
 * @param {boolean} hasCrate - True if this pan displays the mystery crate placeholder.
 * @param {Object} stateObj - Shared drawing context { assets, timeS }.
 */
function drawPanAndWeights(ctx, px, py, weightsG, hasCrate, stateObj) {
    ctx.fillStyle = PALETTE.AMBER; // Pan tray fill
    ctx.strokeStyle = PALETTE.CREAM; // Pan rim
    ctx.lineWidth = 2; // Rim thickness
    ctx.fillRect(px - 110, py, 220, 16); // Pan plate
    ctx.strokeRect(px - 110, py, 220, 16); // Pan outline
    if (hasCrate) {
        stateObj.assets.drawAsset(ctx, 'mysteryCrate', px, py - 42, stateObj.timeS, { w: 78, h: 78 }); // Draw crate
        return; // Done drawing crate pan
    }
    // Draw up to 15 compact stacked weight blocks visually on the pan
    weightsG.forEach((grams, idx) => {
        const col = idx % 5; // 5 blocks per row
        const row = Math.floor(idx / 5); // Stack vertically in rows of 5
        const bx = px - 84 + col * 42; // Block center X
        const by = py - 14 - row * 24; // Block center Y
        ctx.fillStyle = grams >= 5000 ? PALETTE.DARK_BROWN : grams >= 1000 ? PALETTE.GOLD : PALETTE.CREAM; // Color tier
        ctx.strokeStyle = PALETTE.DARK_BROWN; // Block outline
        ctx.fillRect(bx - 18, by - 10, 36, 20); // Weight block
        ctx.strokeRect(bx - 18, by - 10, 36, 20); // Block border
        ctx.fillStyle = grams >= 5000 ? PALETTE.GOLD : PALETTE.DARK_BROWN; // High-contrast text color
        ctx.font = '700 10px system-ui, sans-serif'; // Label font
        ctx.textAlign = 'center'; // Center label
        ctx.textBaseline = 'middle'; // Vertical center
        ctx.fillText(grams >= 1000 ? `${grams / 1000}` : `${(grams / 1000).toFixed(2)}`, bx, by); // Short kg text
    });
}

/**
 * Creates the Level 1 ("Enter" — Measurement) controller adhering to the standard level interface.
 * @returns {Object} Standard level interface { init, start, update, render, handleAction, getResult, destroy }.
 */
export function createLevel1() {
    let ctxRef = null; // Shared engine context from main.js
    let elapsedS = 0; // Active level timer in seconds
    let active = false; // Whether simulation updates are running
    let step = 1; // Current calibration step (1=Profile, 2=Height, 3=Mass, 4=Challenge/Quiz)
    let profile = { name: '', age: '', gender: 'male' }; // Step 1 draft profile fields
    let errors = { name: '', age: '' }; // Step 1 inline validation errors
    let heightPx = inchesToPx(LEVEL1.HEIGHT_DEFAULT_IN); // Calibrated height in logical px (default 420)
    let lastHeightEdit = 'Default (5\'0")'; // Last height adjustment source badge
    let draggingHead = false; // Whether pointer is dragging the top-of-head handle
    let panWeightsG = []; // Placed weights on the balance pan in integer grams
    let needleKg = 0; // Spring-animated balance needle reading in kg
    let resetCount = 0; // Total resets performed (affects efficiency score)
    let crateGrams = generateMysteryCrateGrams(); // Random true crate mass in integer grams
    let crateLocked = false; // Whether player locked in their mystery crate measurement
    let crateAccuracyPct = 0; // Scored crate accuracy percentage (0..100)
    let quizSubmitted = false; // Whether Step 4 conversion quiz has been graded
    let quizFeedback = null; // Graded quiz results & worked solutions
    let dragOverlayEl = null; // Floating ghost element during pointer drag of weight chips

    /**
     * Initializes Level 1 state and configures split responsive DOM + Canvas layout.
     * @param {Object} context - Shared engine context { assets, renderer, state, ui, domLayer, onComplete }.
     */
    function init(context) {
        ctxRef = context; // Save shared engine context
        elapsedS = 0; // Reset timer
        active = false; // Wait for start()
        step = 1; // Start at Step 1 profile form
        profile = { name: '', age: '', gender: 'male' }; // Reset profile draft
        errors = { name: '', age: '' }; // Clear errors
        heightPx = inchesToPx(LEVEL1.HEIGHT_DEFAULT_IN); // Restore default 420 px height
        lastHeightEdit = 'Default (5\'0")'; // Reset adjustment label
        panWeightsG = []; // Empty scale pan
        needleKg = 0; // Reset needle
        resetCount = 0; // Reset penalty counter
        crateGrams = generateMysteryCrateGrams(); // Roll new random mystery crate
        crateLocked = false; // Unlock crate check
        crateAccuracyPct = 0; // Reset crate score
        quizSubmitted = false; // Reset quiz state
        quizFeedback = null; // Clear quiz feedback
        const stageEl = ctxRef.domLayer.parentElement; // Acquire #stage-container element
        if (stageEl) {
            stageEl.classList.add('stage-container--split'); // Enable responsive side-by-side / portrait stack
        }
        ctxRef.renderer.resize(); // Recompute canvas size inside split slot
        attachCanvasPointerHandlers(); // Enable head-handle drag & weight drop on canvas
        renderStepDom(); // Render Step 1 form DOM
    }

    /**
     * Starts active gameplay after the intro dialogue closes.
     */
    function start() {
        active = true; // Enable fixed-timestep updates
        ctxRef.renderer.resize(); // Ensure crisp canvas fit after modal closes
        updateHudReadout(); // Refresh HUD status
    }

    /**
     * Advances simulation timer and animates the balance scale needle spring.
     * @param {number} dt - Fixed timestep in seconds (1/120 s).
     */
    function update(dt) {
        if (!active) { return; } // Pause ticks while dialogue is open
        elapsedS += dt; // Advance elapsed time
        const totalG = panWeightsG.reduce((acc, g) => acc + g, 0); // Sum integer grams on pan
        const targetKg = gramsToKg(totalG); // Target scale reading in kg
        needleKg += (targetKg - needleKg) * Math.min(1, dt * LEVEL1.SCALE_SPRING_RATE); // Smooth spring ease
        ctxRef.ui.updateHud({ timeS: elapsedS }); // Refresh HUD timer
    }

    /**
     * Renders the active Level 1 visual scene (character + ruler OR balance scale) on the canvas.
     * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
     */
    function render(ctx) {
        if (step <= 2) {
            drawVerticalRuler(ctx); // Draw 0-7 ft vertical ruler
            const assetId = profile.gender === 'female' ? 'heroFemale' : 'heroMale'; // Swap style by gender
            const headTopY = LEVEL1.RULER_GROUND_Y_PX - heightPx; // Exact top-of-head Y position
            const centerY = LEVEL1.RULER_GROUND_Y_PX - heightPx * 0.5; // Stand character on ground line
            const charWidth = clamp(heightPx * 0.24, 64, 140); // Scale shoulder width proportionally
            ctxRef.assets.drawAsset(ctx, assetId, LEVEL1.HERO_X_PX, centerY, elapsedS, {
                w: charWidth, h: heightPx, showLabel: false // Exact heightPx so head touches indicator
            });
            const fi = inchesToFeetInches(pxToInches(heightPx)); // Convert height to ft/in via physics.js
            drawHeightIndicator(ctx, headTopY, `${fi.feet} ft ${fi.inches.toFixed(1)} in`); // Draw head line
            return; // Done rendering ruler view
        }
        // Render balance scale view for Step 3 (Mass) and Step 4 (Mystery Crate)
        drawBalanceScale(ctx, {
            needleKg, panWeightsG, isCrateStep: step === 4, crateMassG: crateGrams,
            timeS: elapsedS, assets: ctxRef.assets // Pass asset loader for mysteryCrate sprite
        });
    }

    /**
     * Handles abstract input actions (unused directly because Level 1 uses DOM + canvas Pointer Events).
     * @param {Object} _action - Normalized input action.
     */
    function handleAction(_action) {
        // Level 1 interactions are driven by accessible DOM controls and canvas Pointer Events
    }

    /**
     * Computes final Level 1 result payload after quiz completion.
     * @returns {Object} Result payload { rawScore, formulas, summary }.
     */
    function getResult() {
        const p = ctxRef.state.data.player; // Read calibrated player profile
        const cratePts = (crateAccuracyPct / 100) * LEVEL1.SCORE_CRATE_MAX; // Up to 40 pts for crate
        const correctCount = quizFeedback ? quizFeedback.correctCount : 0; // Correct quiz answers (0..3)
        const quizPts = (correctCount / LEVEL1.QUIZ_QUESTION_COUNT) * LEVEL1.SCORE_QUIZ_MAX; // Up to 40 pts
        const effPts = Math.max(0, LEVEL1.SCORE_EFFICIENCY_MAX - resetCount * LEVEL1.EFFICIENCY_PENALTY_PER_RESET);
        const rawScore = Math.round(cratePts + quizPts + effPts); // Combined raw score out of 100
        const wN = weightForceN(p.massKg); // Weight force in newtons
        const fi = inchesToFeetInches(p.heightIn); // Feet and inches breakdown
        return {
            rawScore, // Raw score before global retry penalty
            formulas: [
                `Height: ${p.heightPx} px ÷ ${PHYSICS.PX_PER_INCH} px/in = ${p.heightIn.toFixed(1)} in (${fi.feet} ft ${fi.inches.toFixed(1)} in)`,
                `Metric Height: ${p.heightIn.toFixed(1)} in × ${PHYSICS.CM_PER_INCH} = ${inchesToCm(p.heightIn).toFixed(1)} cm (${p.heightM.toFixed(3)} m)`,
                `Weight Force: W = m·g = ${p.massKg.toFixed(2)} kg × ${PHYSICS.GRAVITY_MPS2} m/s² = ${wN.toFixed(2)} N`,
                `BMI: m / h² = ${p.massKg.toFixed(2)} / (${p.heightM.toFixed(3)})² = ${p.bmi.toFixed(1)} kg/m² (${bmiCategory(p.bmi)})`,
                `Crate Accuracy: ${crateAccuracyPct.toFixed(1)}% (True ${gramsToKg(crateGrams).toFixed(2)} kg)`
            ],
            summary: `Registered ${p.name}: ${fi.feet} ft ${fi.inches.toFixed(1)} in, ${p.massKg.toFixed(2)} kg, BMI ${p.bmi.toFixed(1)}.`
        };
    }

    /**
     * Cleans up canvas listeners, drag ghost elements, and split layout classes.
     */
    function destroy() {
        active = false; // Halt updates
        detachCanvasPointerHandlers(); // Remove Level 1 canvas pointer listeners
        removeDragGhost(); // Clean up any leftover floating weight ghost
        const stageEl = ctxRef && ctxRef.domLayer ? ctxRef.domLayer.parentElement : null; // Locate stage
        if (stageEl) {
            stageEl.classList.remove('stage-container--split'); // Restore normal stage layout for Levels 2-5
        }
    }

    /** Updates top HUD readout string to reflect the current Level 1 calibration step. */
    function updateHudReadout() {
        const labels = {
            1: 'Step 1/4: Citizen Profile',
            2: `Step 2/4: Height (${Math.round(heightPx)} px)`,
            3: `Step 3/4: Mass (${gramsToKg(panWeightsG.reduce((s, g) => s + g, 0)).toFixed(2)} kg)`,
            4: 'Step 4/4: Mystery Crate & Quiz'
        };
        ctxRef.ui.updateHud({ readouts: labels[step] }); // Update HUD live text
    }

    /** Attaches Pointer Events to #game-canvas for head-handle dragging and pan weight removal. */
    function attachCanvasPointerHandlers() {
        const canvas = ctxRef.renderer.canvas; // Target canvas element
        canvas.addEventListener('pointerdown', onCanvasPointerDown); // Begin head drag or pan click
        window.addEventListener('pointermove', onCanvasPointerMove); // Track drag across window
        window.addEventListener('pointerup', onCanvasPointerUp); // End drag cleanly
    }

    /** Detaches Level 1 canvas and window pointer listeners. */
    function detachCanvasPointerHandlers() {
        const canvas = ctxRef.renderer.canvas; // Target canvas element
        canvas.removeEventListener('pointerdown', onCanvasPointerDown); // Remove pointerdown
        window.removeEventListener('pointermove', onCanvasPointerMove); // Remove pointermove
        window.removeEventListener('pointerup', onCanvasPointerUp); // Remove pointerup
    }

    /** Handles pointerdown on the canvas to grab the head-top handle or remove the top pan weight. */
    function onCanvasPointerDown(event) {
        const pt = ctxRef.renderer.clientToLogical(event.clientX, event.clientY); // Convert to 1280x720 coords
        if (step === 2) {
            const headTopY = LEVEL1.RULER_GROUND_Y_PX - heightPx; // Current head top coordinate
            const dist = Math.hypot(pt.x - LEVEL1.HERO_X_PX, pt.y - headTopY); // Distance from drag handle
            if (dist <= LEVEL1.HEAD_HANDLE_RADIUS_PX * 2.2) {
                draggingHead = true; // Begin dragging head height handle
                updateHeightFromPointerY(pt.y, 'Head Drag'); // Snap immediately to pointer
            }
        } else if ((step === 3 || (step === 4 && !crateLocked)) && panWeightsG.length > 0) {
            if (pt.y > 260 && pt.y < 420 && pt.x > 460 && pt.x < 940) {
                panWeightsG.pop(); // Remove last placed weight when tapping pan area
                syncMassStepUi(); // Refresh mass readout
            }
        }
    }

    /** Updates character height smoothly while dragging the head handle. */
    function onCanvasPointerMove(event) {
        if (!draggingHead || step !== 2) { return; } // Ignore when not dragging head handle
        const pt = ctxRef.renderer.clientToLogical(event.clientX, event.clientY); // Convert pointer Y
        updateHeightFromPointerY(pt.y, 'Head Drag'); // Resize height
    }

    /** Releases active head handle drag on pointerup. */
    function onCanvasPointerUp() {
        draggingHead = false; // End head handle drag
    }

    /** Clamps and applies a new heightPx derived from canvas pointer Y coordinate. */
    function updateHeightFromPointerY(logicalY, sourceLabel) {
        const rawPx = LEVEL1.RULER_GROUND_Y_PX - logicalY; // Height above ground baseline
        setHeightPx(rawPx, sourceLabel); // Apply clamped height and refresh DOM
    }

    /** Updates heightPx within [36..90 in] and synchronizes Step 2 DOM inputs/labels. */
    function setHeightPx(nextPx, sourceLabel) {
        const minPx = inchesToPx(LEVEL1.HEIGHT_MIN_IN); // 252 px (36 in)
        const maxPx = inchesToPx(LEVEL1.HEIGHT_MAX_IN); // 630 px (90 in)
        heightPx = Math.round(clamp(nextPx, minPx, maxPx)); // Clamp to valid integer px
        lastHeightEdit = sourceLabel; // Record last adjustment label
        syncHeightStepUi(); // Refresh slider, textbox, and ft/in label
        updateHudReadout(); // Refresh HUD height readout
    }

    /** Adds a weight (integer grams) onto the scale pan if below the 15-weight cap. */
    function addWeightToPan(grams) {
        if (panWeightsG.length >= LEVEL1.MAX_PAN_WEIGHTS) {
            ctxRef.ui.showToast(`Maximum ${LEVEL1.MAX_PAN_WEIGHTS} weights on the pan.`); // Enforce max 15
            return; // Reject excess weight
        }
        panWeightsG.push(grams); // Push integer grams onto pan
        syncMassStepUi(); // Update textbox and breakdown label
        updateHudReadout(); // Update HUD mass readout
    }

    /** Validates Step 1 name, age, and gender inputs, returning true if valid. */
    function validateProfile() {
        const trimmed = profile.name.trim(); // Trim outer whitespace
        errors.name = ''; // Clear previous name error
        errors.age = ''; // Clear previous age error
        if (trimmed.length < LEVEL1.NAME_MIN_LEN || trimmed.length > LEVEL1.NAME_MAX_LEN || !LEVEL1.NAME_REGEX.test(trimmed)) {
            errors.name = 'Name must be 2–30 letters (spaces, hyphens, apostrophes allowed; no digits/symbols).';
        }
        const ageStr = String(profile.age).trim(); // Normalize age string
        const ageNum = Number(ageStr); // Parse numeric value
        if (!/^\d+$/.test(ageStr) || !Number.isInteger(ageNum) || ageNum < LEVEL1.AGE_MIN || ageNum > LEVEL1.AGE_MAX) {
            errors.age = `Age must be a whole number between ${LEVEL1.AGE_MIN} and ${LEVEL1.AGE_MAX}.`;
        }
        return !errors.name && !errors.age; // Valid only when both errors are empty
    }

    /** Renders the DOM panel for the active calibration step (1..4). */
    function renderStepDom() {
        const stepLabels = ['1. Profile', '2. Height', '3. Mass', '4. Quiz']; // Step progress indicators
        const stepsHtml = stepLabels.map((lbl, idx) => {
            const num = idx + 1; // 1-based step index
            const cls = num === step ? 'is-active' : num < step ? 'is-done' : ''; // Visual step class
            return `<div class="l1-step-pill ${cls}">${lbl}</div>`; // Step pill markup
        }).join('');
        ctxRef.domLayer.innerHTML = `<div class="l1-panel"><div class="l1-steps">${stepsHtml}</div><div id="l1-body"></div></div>`;
        const body = document.getElementById('l1-body'); // Mount container for active step
        if (step === 1) { renderStep1Profile(body); }
        else if (step === 2) { renderStep2Height(body); }
        else if (step === 3) { renderStep3Mass(body); }
        else { renderStep4Challenge(body); }
        updateHudReadout(); // Keep HUD synchronized
    }

    /** Renders Step 1 Citizen Registration form into container. */
    function renderStep1Profile(container) {
        container.innerHTML = `
            <form id="l1-profile-form" novalidate>
                <div class="l1-field">
                    <label for="l1-name">Citizen Name</label>
                    <input id="l1-name" type="text" maxlength="30" placeholder="e.g. Ada Lovelace" value="${escapeHtml(profile.name)}" aria-label="Citizen Name">
                    <p id="l1-name-err" class="l1-error" ${errors.name ? '' : 'hidden'}>${escapeHtml(errors.name)}</p>
                </div>
                <div class="l1-field">
                    <label for="l1-age">Age (${LEVEL1.AGE_MIN}–${LEVEL1.AGE_MAX})</label>
                    <input id="l1-age" type="number" inputmode="numeric" min="${LEVEL1.AGE_MIN}" max="${LEVEL1.AGE_MAX}" placeholder="e.g. 19" value="${escapeHtml(profile.age)}" aria-label="Citizen Age">
                    <p id="l1-age-err" class="l1-error" ${errors.age ? '' : 'hidden'}>${escapeHtml(errors.age)}</p>
                </div>
                <div class="l1-field">
                    <span class="l1-group-label">Character Style</span>
                    <div class="l1-gender-grid">
                        <button type="button" class="l1-gender-card ${profile.gender === 'male' ? 'is-selected' : ''}" data-gender="male" aria-pressed="${profile.gender === 'male'}">Male</button>
                        <button type="button" class="l1-gender-card ${profile.gender === 'female' ? 'is-selected' : ''}" data-gender="female" aria-pressed="${profile.gender === 'female'}">Female</button>
                    </div>
                </div>
                <div class="l1-row" style="margin-top:0.75rem;">
                    <button id="l1-profile-submit" type="submit" class="btn btn-primary">Continue to Height</button>
                </div>
            </form>`;
        bindStep1Events(container); // Attach input and card handlers
    }

    /** Attaches live input and submit handlers for Step 1 profile form. */
    function bindStep1Events(container) {
        const nameInput = container.querySelector('#l1-name'); // Name field
        const ageInput = container.querySelector('#l1-age'); // Age field
        const nameErrEl = container.querySelector('#l1-name-err'); // Inline name error
        const ageErrEl = container.querySelector('#l1-age-err'); // Inline age error
        nameInput.addEventListener('input', () => {
            profile.name = nameInput.value; // Update draft name
            validateProfile(); // Live-check name rules
            nameErrEl.textContent = errors.name; // Update inline text
            nameErrEl.hidden = !errors.name; // Toggle visibility
        });
        ageInput.addEventListener('input', () => {
            profile.age = ageInput.value; // Update draft age
            validateProfile(); // Live-check age rules
            ageErrEl.textContent = errors.age; // Update inline text
            ageErrEl.hidden = !errors.age; // Toggle visibility
        });
        container.querySelectorAll('.l1-gender-card').forEach((btn) => {
            btn.addEventListener('click', () => {
                profile.gender = btn.dataset.gender; // Swap male/female style
                renderStepDom(); // Refresh selected card state
            });
        });
        container.querySelector('#l1-profile-form').addEventListener('submit', (e) => {
            e.preventDefault(); // Prevent page reload
            profile.name = nameInput.value; // Capture latest name
            profile.age = ageInput.value; // Capture latest age
            if (!validateProfile()) {
                nameErrEl.textContent = errors.name; // Show name error if invalid
                nameErrEl.hidden = !errors.name;
                ageErrEl.textContent = errors.age; // Show age error if invalid
                ageErrEl.hidden = !errors.age;
                return; // Block transition on invalid profile
            }
            ctxRef.state.updatePlayer({ name: profile.name.trim(), age: Number(profile.age), gender: profile.gender });
            step = 2; // Advance to Step 2 height calibration
            renderStepDom(); // Render Step 2 UI
        });
    }

    /** Renders Step 2 Height Calibration controls into container. */
    function renderStep2Height(container) {
        const minPx = inchesToPx(LEVEL1.HEIGHT_MIN_IN); // 252 px
        const maxPx = inchesToPx(LEVEL1.HEIGHT_MAX_IN); // 630 px
        container.innerHTML = `
            <div class="l1-field">
                <label for="l1-height-slider">Height Slider (3'0" – 7'6") — or drag head on canvas</label>
                <input id="l1-height-slider" class="l1-range" type="range" min="${minPx}" max="${maxPx}" value="${heightPx}" aria-label="Height slider in pixels">
            </div>
            <div class="l1-btn-grid">
                <button type="button" class="btn btn-secondary" data-delta="-10">-10 px</button>
                <button type="button" class="btn btn-secondary" data-delta="-1">-1 px</button>
                <button type="button" class="btn btn-secondary" data-delta="1">+1 px</button>
                <button type="button" class="btn btn-secondary" data-delta="10">+10 px</button>
            </div>
            <div class="l1-field">
                <label for="l1-height-px">Height (px)</label>
                <input id="l1-height-px" type="number" min="${minPx}" max="${maxPx}" value="${heightPx}" aria-label="Height in pixels">
            </div>
            <div class="l1-conversion-box">
                <span id="l1-height-conv" class="l1-conversion-main"></span>
                <span id="l1-height-last"></span>
            </div>
            <div class="l1-row">
                <button id="l1-height-reset" type="button" class="btn btn-secondary">Reset (5'0")</button>
                <button id="l1-height-submit" type="button" class="btn btn-primary">Submit Height</button>
            </div>`;
        bindStep2Events(container); // Attach slider, buttons, textbox, and Submit/Reset
        syncHeightStepUi(); // Populate initial live conversion text
    }

    /** Attaches Step 2 height control listeners. */
    function bindStep2Events(container) {
        const slider = container.querySelector('#l1-height-slider'); // Range slider
        const pxBox = container.querySelector('#l1-height-px'); // Editable pixel textbox
        slider.addEventListener('input', () => setHeightPx(Number(slider.value), 'Slider')); // Sync slider
        container.querySelectorAll('[data-delta]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const delta = Number(btn.dataset.delta); // +/- 1 or 10 px
                setHeightPx(heightPx + delta, `${delta > 0 ? '+' : ''}${delta} px`); // Apply delta
            });
        });
        pxBox.addEventListener('input', () => {
            const parsed = Number(pxBox.value); // Parse typed pixel count
            if (Number.isFinite(parsed) && pxBox.value.trim() !== '') {
                const minPx = inchesToPx(LEVEL1.HEIGHT_MIN_IN); // 252 px
                const maxPx = inchesToPx(LEVEL1.HEIGHT_MAX_IN); // 630 px
                heightPx = Math.round(clamp(parsed, minPx, maxPx)); // Clamp character live
                lastHeightEdit = 'Typed px'; // Update edit label
                slider.value = String(heightPx); // Sync slider
                updateHeightConversionLabels(); // Update ft/in label without overwriting active input
                updateHudReadout(); // Refresh HUD
            }
        });
        pxBox.addEventListener('change', () => setHeightPx(Number(pxBox.value) || heightPx, 'Typed px')); // Normalize
        container.querySelector('#l1-height-reset').addEventListener('click', () => {
            resetCount += 1; // Track reset count
            setHeightPx(inchesToPx(LEVEL1.HEIGHT_DEFAULT_IN), 'Reset (5\'0")'); // Restore 420 px
        });
        container.querySelector('#l1-height-submit').addEventListener('click', () => {
            const hIn = pxToInches(heightPx); // Convert pixels to inches via physics.js
            const hM = inchesToMeters(hIn); // Convert inches to SI meters via physics.js
            ctxRef.state.updatePlayer({ heightPx, heightIn: hIn, heightM: hM }); // Save calibrated height
            step = 3; // Advance to Step 3 mass scale
            renderStepDom(); // Render Step 3 UI
        });
    }

    /** Synchronizes Step 2 slider, textbox, and conversion readout labels. */
    function syncHeightStepUi() {
        const slider = document.getElementById('l1-height-slider'); // Range slider
        const pxBox = document.getElementById('l1-height-px'); // Pixel input box
        if (slider) { slider.value = String(heightPx); } // Update slider
        if (pxBox) { pxBox.value = String(heightPx); } // Update textbox
        updateHeightConversionLabels(); // Update conversion text
    }

    /** Computes and writes the live ft/in conversion text and last adjustment pill. */
    function updateHeightConversionLabels() {
        const convEl = document.getElementById('l1-height-conv'); // Conversion span
        const lastEl = document.getElementById('l1-height-last'); // Last edit span
        const totalIn = pxToInches(heightPx); // Convert px -> inches via physics.js
        const fi = inchesToFeetInches(totalIn); // Decompose inches -> feet & remainder
        if (convEl) {
            convEl.textContent = `${fi.feet} ft ${fi.inches.toFixed(1)} in (${totalIn.toFixed(1)} in)`; // Live ft/in
        }
        if (lastEl) {
            lastEl.textContent = `Last: ${lastHeightEdit}`; // Last adjustment tag
        }
    }

    /** Renders Step 3 Balance Scale weight tray, mass readout, and Submit/Reset buttons. */
    function renderStep3Mass(container) {
        container.innerHTML = `
            <span class="l1-group-label">Drag onto scale (or tap) — max ${LEVEL1.MAX_PAN_WEIGHTS} weights:</span>
            <div id="l1-weight-tray" class="l1-weight-tray">${buildTrayButtonsHtml()}</div>
            <div class="l1-field">
                <label for="l1-total-mass">Total Mass (kg) — valid ${LEVEL1.MASS_MIN_KG}–${LEVEL1.MASS_MAX_KG} kg</label>
                <input id="l1-total-mass" type="text" readonly value="0.00 kg" aria-label="Total mass on scale in kilograms">
            </div>
            <div class="l1-field">
                <span class="l1-group-label">Placed Weights (tap a pill or pan to remove)</span>
                <div id="l1-pan-summary" class="l1-conversion-box"><span id="l1-pan-text"></span></div>
                <div id="l1-pan-chips" class="l1-pan-chips"></div>
            </div>
            <p id="l1-mass-err" class="l1-error" hidden></p>
            <div class="l1-row">
                <button id="l1-mass-reset" type="button" class="btn btn-secondary">Reset Scale</button>
                <button id="l1-mass-submit" type="button" class="btn btn-primary">Submit Mass</button>
            </div>`;
        bindTrayInteractions(container.querySelector('#l1-weight-tray')); // Attach drag-and-tap weights
        container.querySelector('#l1-mass-reset').addEventListener('click', () => {
            resetCount += 1; // Increment reset penalty count
            panWeightsG = []; // Clear pan
            syncMassStepUi(); // Refresh display
        });
        container.querySelector('#l1-mass-submit').addEventListener('click', () => {
            const totalKg = gramsToKg(panWeightsG.reduce((s, g) => s + g, 0)); // Sum integer grams -> kg
            const errEl = container.querySelector('#l1-mass-err'); // Inline error message
            if (totalKg < LEVEL1.MASS_MIN_KG || totalKg > LEVEL1.MASS_MAX_KG) {
                errEl.textContent = `Enter your mass between ${LEVEL1.MASS_MIN_KG} and ${LEVEL1.MASS_MAX_KG} kg (current: ${totalKg.toFixed(2)} kg).`;
                errEl.hidden = false; // Show validation message
                return; // Block invalid mass submission
            }
            const hM = ctxRef.state.data.player.heightM; // Stored height in meters
            ctxRef.state.updatePlayer({ massKg: totalKg, bmi: bmi(totalKg, hM) }); // Save mass & BMI
            panWeightsG = []; // Clear pan for Step 4 Mystery Crate challenge
            needleKg = 0; // Reset needle for crate weighing
            step = 4; // Advance to Step 4 challenge & quiz
            renderStepDom(); // Render Step 4 UI
        });
        syncMassStepUi(); // Populate initial readout
    }

    /** Builds HTML buttons for all 7 weight denominations in the tray. */
    function buildTrayButtonsHtml() {
        return LEVEL1.WEIGHT_DENOMINATIONS_G.map((g) =>
            `<button type="button" class="l1-weight-chip l1-w-${g}" data-grams="${g}">${formatDenomLabel(g)}</button>`
        ).join('');
    }

    /** Enables both Pointer drag-to-canvas and click/tap adding for weight tray chips. */
    function bindTrayInteractions(trayEl) {
        trayEl.querySelectorAll('.l1-weight-chip').forEach((chip) => {
            const grams = Number(chip.dataset.grams); // Denomination in integer grams
            chip.addEventListener('pointerdown', (e) => startWeightDrag(e, grams, chip.textContent)); // Pointer drag
        });
    }

    /** Tracks pointer drag from tray chip and drops onto canvas pan (or treats short tap as add). */
    function startWeightDrag(downEvent, grams, label) {
        downEvent.preventDefault(); // Prevent scroll or text selection during drag
        const startX = downEvent.clientX; // Starting client X
        const startY = downEvent.clientY; // Starting client Y
        let moved = false; // Whether pointer moved enough to show drag ghost
        const onMove = (moveEvent) => {
            if (!moved && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > 8) {
                moved = true; // Enter active drag mode
                createDragGhost(label, moveEvent.clientX, moveEvent.clientY); // Show floating weight badge
            }
            if (moved && dragOverlayEl) {
                dragOverlayEl.style.left = `${moveEvent.clientX}px`; // Follow pointer X
                dragOverlayEl.style.top = `${moveEvent.clientY}px`; // Follow pointer Y
            }
        };
        const onUp = (upEvent) => {
            window.removeEventListener('pointermove', onMove); // Detach move listener
            window.removeEventListener('pointerup', onUp); // Detach up listener
            window.removeEventListener('pointercancel', onUp); // Detach cancel listener
            removeDragGhost(); // Remove ghost badge
            if (!moved) {
                addWeightToPan(grams); // Tap/click adds weight directly
                return; // Done
            }
            const rect = ctxRef.renderer.canvas.getBoundingClientRect(); // Check drop inside canvas
            const overCanvas = upEvent.clientX >= rect.left && upEvent.clientX <= rect.right &&
                upEvent.clientY >= rect.top && upEvent.clientY <= rect.bottom;
            if (overCanvas) {
                addWeightToPan(grams); // Dropped over scale canvas
            }
        };
        window.addEventListener('pointermove', onMove); // Track pointer motion
        window.addEventListener('pointerup', onUp); // Handle pointer release
        window.addEventListener('pointercancel', onUp); // Handle pointer cancel
    }

    /** Creates a floating badge under the pointer while dragging a weight chip. */
    function createDragGhost(label, x, y) {
        removeDragGhost(); // Ensure no duplicate ghost exists
        dragOverlayEl = document.createElement('div'); // Create floating badge
        dragOverlayEl.textContent = label; // Set weight label
        Object.assign(dragOverlayEl.style, {
            position: 'fixed', left: `${x}px`, top: `${y}px`, transform: 'translate(-50%, -50%)',
            padding: '0.4rem 0.7rem', borderRadius: '8px', backgroundColor: PALETTE.DARK_BROWN,
            color: PALETTE.GOLD, border: `2px solid ${PALETTE.GOLD}`, fontWeight: '700',
            pointerEvents: 'none', zIndex: '50'
        });
        document.body.appendChild(dragOverlayEl); // Attach to body
    }

    /** Removes any floating drag ghost element from the document. */
    function removeDragGhost() {
        if (dragOverlayEl) {
            dragOverlayEl.remove(); // Remove node
            dragOverlayEl = null; // Clear reference
        }
    }

    /** Updates the mass textbox, breakdown string, and removable pan pills in Step 3 or 4. */
    function syncMassStepUi() {
        const totalKg = gramsToKg(panWeightsG.reduce((s, g) => s + g, 0)); // Sum integer grams
        const box = document.getElementById('l1-total-mass'); // Mass textbox
        const textEl = document.getElementById('l1-pan-text'); // Breakdown label
        const chipsEl = document.getElementById('l1-pan-chips'); // Individual removable pills
        if (box) { box.value = `${totalKg.toFixed(2)} kg`; } // Update 2-decimal kg display
        if (textEl) { textEl.textContent = summarizeWeights(panWeightsG); } // Update breakdown text
        if (chipsEl) {
            chipsEl.innerHTML = panWeightsG.map((g, idx) =>
                `<button type="button" class="l1-pan-chip" data-idx="${idx}" aria-label="Remove ${formatDenomLabel(g)}">${formatDenomLabel(g)} ×</button>`
            ).join('');
            chipsEl.querySelectorAll('.l1-pan-chip').forEach((btn) => {
                btn.addEventListener('click', () => {
                    if (step === 4 && crateLocked) { return; } // Lock pan once crate weighed
                    panWeightsG.splice(Number(btn.dataset.idx), 1); // Remove clicked weight
                    syncMassStepUi(); // Refresh UI
                });
            });
        }
    }

    /** Renders Step 4 Mystery Crate Challenge, 3-question Quiz, and BMI card. */
    function renderStep4Challenge(container) {
        const p = ctxRef.state.data.player; // Calibrated player profile
        container.innerHTML = `
            <div class="l1-field">
                <span class="l1-group-label">Challenge A: Balance the Mystery Crate (0.50–35.00 kg)</span>
                <div id="l1-weight-tray" class="l1-weight-tray">${buildTrayButtonsHtml()}</div>
                <div class="l1-conversion-box">
                    <span id="l1-pan-text"></span>
                    <input id="l1-total-mass" type="text" readonly value="0.00 kg" style="width:120px;min-height:36px;">
                </div>
                <div id="l1-pan-chips" class="l1-pan-chips"></div>
                <div class="l1-row">
                    <button id="l1-crate-reset" type="button" class="btn btn-secondary" ${crateLocked ? 'disabled' : ''}>Reset Pan</button>
                    <button id="l1-crate-lock" type="button" class="btn btn-primary" ${crateLocked ? 'disabled' : ''}>Weigh Crate</button>
                </div>
                <p id="l1-crate-result" class="l1-conversion-box" ${crateLocked ? '' : 'hidden'}></p>
            </div>
            <form id="l1-quiz-form" class="l1-field" novalidate>
                <span class="l1-group-label">Challenge B: Your Conversion Quiz (±1% tolerance)</span>
                <label for="l1-q1">1) Height in inches (${p.heightPx} px ÷ ${PHYSICS.PX_PER_INCH} px/in):</label>
                <input id="l1-q1" type="number" step="0.01" required aria-label="Height in inches">
                <label for="l1-q2">2) Height in centimeters (${p.heightIn.toFixed(1)} in × ${PHYSICS.CM_PER_INCH} cm/in):</label>
                <input id="l1-q2" type="number" step="0.01" required aria-label="Height in centimeters">
                <label for="l1-q3">3) Your weight force W = m·g in N (${p.massKg.toFixed(2)} kg × ${PHYSICS.GRAVITY_MPS2} m/s²):</label>
                <input id="l1-q3" type="number" step="0.01" required aria-label="Weight force in newtons">
                <p class="l1-conversion-box"><span>Your BMI: ${p.bmi.toFixed(1)} kg/m²</span><span>${bmiCategory(p.bmi)}</span></p>
                <div id="l1-quiz-solutions" class="l1-field" ${quizSubmitted ? '' : 'hidden'}></div>
                <button id="l1-quiz-submit" type="submit" class="btn btn-primary">${quizSubmitted ? 'View Level 1 Results' : 'Check Quiz & Finish'}</button>
            </form>`;
        bindStep4Events(container); // Attach crate & quiz handlers
        syncMassStepUi(); // Populate current pan weights
    }

    /** Attaches Step 4 crate weighing and quiz grading listeners. */
    function bindStep4Events(container) {
        if (!crateLocked) {
            bindTrayInteractions(container.querySelector('#l1-weight-tray')); // Allow tray dragging/tapping
        }
        container.querySelector('#l1-crate-reset').addEventListener('click', () => {
            if (crateLocked) { return; } // Ignore if already locked
            resetCount += 1; // Increment reset penalty
            panWeightsG = []; // Clear weights
            syncMassStepUi(); // Refresh display
        });
        container.querySelector('#l1-crate-lock').addEventListener('click', () => {
            const measuredKg = gramsToKg(panWeightsG.reduce((s, g) => s + g, 0)); // Player's total kg
            const trueKg = gramsToKg(crateGrams); // True random crate kg
            crateAccuracyPct = accuracyScore(measuredKg, trueKg); // Compute accuracy via physics.js
            crateLocked = true; // Lock crate answer
            const resEl = container.querySelector('#l1-crate-result'); // Result display box
            resEl.textContent = `Measured ${measuredKg.toFixed(2)} kg vs True ${trueKg.toFixed(2)} kg → ${crateAccuracyPct.toFixed(1)}% accuracy`;
            resEl.hidden = false; // Show crate feedback
            container.querySelector('#l1-crate-lock').disabled = true; // Disable re-locking
            container.querySelector('#l1-crate-reset').disabled = true; // Disable reset after lock
        });
        container.querySelector('#l1-quiz-form').addEventListener('submit', (e) => {
            e.preventDefault(); // Keep SPA state intact
            if (!crateLocked) {
                ctxRef.ui.showToast('Balance and click "Weigh Crate" before finishing!'); // Require crate first
                return; // Wait for crate measurement
            }
            if (quizSubmitted) {
                ctxRef.onComplete(getResult()); // Proceed to official Level 1 Result Card
                return; // Done
            }
            gradeStep4Quiz(container); // Grade 3 quiz questions and show worked solutions
        });
    }

    /** Grades the 3 personalized conversion questions within ±1% tolerance and renders worked solutions. */
    function gradeStep4Quiz(container) {
        const p = ctxRef.state.data.player; // Player profile
        const ans = [
            Number(container.querySelector('#l1-q1').value), // Player Q1 answer (inches)
            Number(container.querySelector('#l1-q2').value), // Player Q2 answer (cm)
            Number(container.querySelector('#l1-q3').value) // Player Q3 answer (N)
        ];
        const expected = [p.heightIn, inchesToCm(p.heightIn), weightForceN(p.massKg)]; // Exact targets
        const checks = expected.map((exp, idx) => isWithinTolerance(ans[idx], exp)); // Check ±1% tolerance
        const correctCount = checks.filter(Boolean).length; // Count correct answers (0..3)
        quizFeedback = { correctCount, checks, expected }; // Save feedback
        quizSubmitted = true; // Mark quiz graded
        const solEl = container.querySelector('#l1-quiz-solutions'); // Solutions container
        solEl.innerHTML = [
            `Q1: ${checks[0] ? '✓' : '✗'} ${p.heightPx} / ${PHYSICS.PX_PER_INCH} = <strong>${expected[0].toFixed(2)} in</strong>`,
            `Q2: ${checks[1] ? '✓' : '✗'} ${p.heightIn.toFixed(1)} × ${PHYSICS.CM_PER_INCH} = <strong>${expected[1].toFixed(2)} cm</strong>`,
            `Q3: ${checks[2] ? '✓' : '✗'} ${p.massKg.toFixed(2)} × ${PHYSICS.GRAVITY_MPS2} = <strong>${expected[2].toFixed(2)} N</strong>`
        ].map((line) => `<div class="l1-conversion-box"><span>${line}</span></div>`).join('');
        solEl.hidden = false; // Reveal worked solutions
        container.querySelector('#l1-quiz-submit').textContent = 'View Level 1 Results'; // Update CTA label
    }

    return { init, start, update, render, handleAction, getResult, destroy }; // Export standard interface
}
