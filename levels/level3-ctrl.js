/**
 * @fileoverview Level 3 ("Ctrl" — Tension Forces): "Tightrope Crossing".
 * Walker balances on a sagging rope with a pole (inverted pendulum).
 * Rope tensions T1, T2 are computed from the sag geometry solved numerically
 * from the fixed rope length. Player mass flows in from Level 1 profile.
 * All physics lives in js/core/physics.js; this file only orchestrates state.
 */

import { CANVAS, PALETTE, LEVEL3_PHYSICS, LEVEL3_SCORING } from '../js/constants.js'; // Import Level 3 constants
import {
    weightForceN, ropeSag, ropeAngles, ropeTensions, midspanTension,
    pendulumAlpha, momentOfInertia, clamp
} from '../js/core/physics.js'; // Import pure physics helpers

/**
 * Creates the Level 3 controller adhering to the standard PHYSESCS level interface.
 * @returns {Object} { init, start, update, render, handleAction, getResult, destroy }
 */
export function createLevel3() {
    let ctxRef = null;              // Shared engine context from main.js
    let elapsedS = 0;               // Elapsed level clock (s)
    let active = false;             // Whether gameplay updates are active

    // --- Scene state ---
    let tiltRad = 0;                // Walker tilt angle theta (rad)
    let tiltVelRadS = 0;            // Angular velocity omega (rad/s)
    let walkerXM = 0.5;             // Walker position from left anchor (m)
    let walking = false;            // Whether forward (walk) is being held
    let leanDir = 0;                // -1 = left, +1 = right, 0 = none
    let phase = 'WALK';             // 'WALK' | 'COMPLETE' | 'FAIL_TILT' | 'FAIL_ROPE'
    let peakTensionN = 0;           // Peak of max(T1, T2) seen (N)
    let tiltAbsSum = 0;             // Sum of |theta| samples (rad)
    let tiltSamples = 0;            // Number of samples for average
    let walkerMassKg = 60;          // Walker mass (kg) — from Level 1 profile
    let lastTension1N = 0;          // Latest left rope tension (N)
    let lastTension2N = 0;          // Latest right rope tension (N)
    let lastSagM = 0;               // Latest sag depth (m)
    let lastPhi1Rad = 0;            // Latest left rope angle (rad)
    let lastPhi2Rad = 0;            // Latest right rope angle (rad)
    let quizResult = null;          // Mini-quiz payload

    /**
     * Initializes level state with the shared engine context.
     * @param {Object} context - { assets, renderer, state, ui, onComplete }
     */
    function init(context) {
        ctxRef = context;
        elapsedS = 0;
        active = false;
        tiltRad = 0;
        tiltVelRadS = 0;
        walkerXM = 0.5;         // Start just inside left anchor
        walking = false;
        leanDir = 0;
        phase = 'WALK';
        peakTensionN = 0;
        tiltAbsSum = 0;
        tiltSamples = 0;
        quizResult = null;
        // Use player mass from Level 1; fall back to default if not yet calibrated
        walkerMassKg = (ctxRef.state && ctxRef.state.data && ctxRef.state.data.player)
            ? ctxRef.state.data.player.massKg
            : 60;
    }

    /**
     * Begins active level simulation and updates the HUD.
     */
    function start() {
        active = true;
        updateHud();
    }

    /**
     * Advances level simulation by fixed timestep dt (s).
     * @param {number} dt - Fixed timestep in seconds (1/120 s).
     */
    function update(dt) {
        if (!active || phase !== 'WALK') { return; }
        elapsedS += dt;

        // 1) Total mass of walker + pole (kg)
        const totalMassKg = walkerMassKg + LEVEL3_PHYSICS.POLE_MASS_KG;
        // 2) Weight W = m_total * g (N)
        const weightN = weightForceN(totalMassKg, LEVEL3_PHYSICS.GRAVITY_MPS2);
        // 3) Solve rope sag s numerically from fixed rope length (m)
        lastSagM = ropeSag(walkerXM, LEVEL3_PHYSICS.ROPE_SPAN_M, LEVEL3_PHYSICS.ROPE_LENGTH_M,
            LEVEL3_PHYSICS.ROPE_SOLVER_ITERATIONS);
        // 4) Rope segment angles phi1 (left) and phi2 (right) from sag geometry (rad)
        const angles = ropeAngles(walkerXM, lastSagM, LEVEL3_PHYSICS.ROPE_SPAN_M);
        lastPhi1Rad = angles.phi1Rad;
        lastPhi2Rad = angles.phi2Rad;
        // 5) Rope tensions from vertical equilibrium (N)
        const tensions = ropeTensions(weightN, lastPhi1Rad, lastPhi2Rad);
        lastTension1N = tensions.T1;
        lastTension2N = tensions.T2;
        // 6) Track peak tension for scoring and snap check
        const maxTension = Math.max(lastTension1N, lastTension2N);
        if (maxTension > peakTensionN) { peakTensionN = maxTension; }
        // 7) Fail immediately if rope tension exceeds snap limit
        if (peakTensionN > LEVEL3_PHYSICS.ROPE_MAX_TENSION_N) {
            phase = 'FAIL_ROPE';
            ctxRef.ui.showToast('Rope snapped! Peak tension exceeded limit.');
            return;
        }

        // 8) Random disturbance torque (N*m); larger when walking
        const disturbanceAmp = LEVEL3_PHYSICS.DISTURBANCE_BASE_NM
            + (walking ? LEVEL3_PHYSICS.DISTURBANCE_WALK_SCALE : 0);
        const disturbance = (Math.random() - 0.5) * 2 * disturbanceAmp;

        // 9) Player corrective torque from leanDir (positive = left = CCW)
        const playerTorque = leanDir === 0 ? 0 : -leanDir * LEVEL3_PHYSICS.PLAYER_TORQUE_NM;

        // 10) Angular acceleration alpha = (m*g*l*sin(theta) + tau_player + dist - c*omega) / I
        const alpha = pendulumAlpha(
            tiltRad, tiltVelRadS, totalMassKg, LEVEL3_PHYSICS.WALKER_COG_HEIGHT_M,
            LEVEL3_PHYSICS.POLE_MASS_KG, LEVEL3_PHYSICS.POLE_LENGTH_M,
            playerTorque, LEVEL3_PHYSICS.DAMPING_NS,
            LEVEL3_PHYSICS.GRAVITY_MPS2, disturbance
        );
        // 11) Semi-implicit Euler integration for the tilt pendulum
        tiltVelRadS += alpha * dt;
        tiltRad += tiltVelRadS * dt;

        // 12) Track |theta| for stability scoring
        tiltAbsSum += Math.abs(tiltRad);
        tiltSamples += 1;

        // 13) Fail if tilt exceeds 40 deg either way
        if (Math.abs(tiltRad) >= LEVEL3_PHYSICS.FAIL_TILT_RAD) {
            phase = 'FAIL_TILT';
            active = false;
            // Show retry dialogue
            ctxRef.onComplete({
                rawScore: 0,
                formulas: [`You reached ${walkerXM.toFixed(1)} m before falling.`],
                summary: 'You lost your balance and fell into the gorge! You must keep the tilt between -40° and 40°.'
            });
            return;
        }
        // 14) Walk forward when forward action is held
        if (walking) {
            walkerXM = Math.min(LEVEL3_PHYSICS.ROPE_SPAN_M, walkerXM + LEVEL3_PHYSICS.WALKER_SPEED_MPS * dt);
        }

        // 15) Complete when walker reaches success fraction of span
        if (walkerXM >= LEVEL3_PHYSICS.ROPE_SPAN_M * LEVEL3_PHYSICS.SUCCESS_X_FRACTION) {
            phase = 'COMPLETE';
            active = false;
            buildQuiz();
            ctxRef.onComplete(getResult());
        }

        updateHud();
    }

    /**
     * Renders the Level 3 scene onto the 1280x720 logical canvas.
     * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
     */
    function render(ctx) {
        drawGorgeBackground(ctx);
        drawAnchors(ctx);
        drawRope(ctx);
        drawWalkerAndPole(ctx);
        drawTiltMeter(ctx);
        drawTensionBars(ctx);
    }

    /**
     * Draws the gorge background band and floor.
     * @param {CanvasRenderingContext2D} ctx - Active 2D context.
     */
    function drawGorgeBackground(ctx) {
        // Sky band (top half — dark brown)
        ctx.fillStyle = PALETTE.DARK_BROWN;
        ctx.fillRect(0, 0, CANVAS.LOGICAL_WIDTH_PX, LEVEL3_PHYSICS.SCENE_GROUND_Y_PX);
        // Gorge floor below anchor line (mid brown)
        ctx.fillStyle = PALETTE.BROWN;
        ctx.fillRect(0, LEVEL3_PHYSICS.SCENE_GROUND_Y_PX,
            CANVAS.LOGICAL_WIDTH_PX, CANVAS.LOGICAL_HEIGHT_PX - LEVEL3_PHYSICS.SCENE_GROUND_Y_PX);
        // Title banner
        ctxRef.renderer.drawText('LEVEL 3: CTRL — TENSION FORCES', CANVAS.LOGICAL_WIDTH_PX * 0.5, 48, {
            color: PALETTE.GOLD, font: '700 28px system-ui, sans-serif', align: 'center'
        });
    }

    /**
     * Draws the two anchor posts at the rope ends.
     * @param {CanvasRenderingContext2D} ctx - Active 2D context.
     */
    function drawAnchors(ctx) {
        ctxRef.assets.drawAsset(ctx, 'anchorPost', LEVEL3_PHYSICS.SCENE_LEFT_ANCHOR_X_PX,
            LEVEL3_PHYSICS.SCENE_GROUND_Y_PX - 40, elapsedS, { w: 32, h: 100, showLabel: false });
        ctxRef.assets.drawAsset(ctx, 'anchorPost', LEVEL3_PHYSICS.SCENE_RIGHT_ANCHOR_X_PX,
            LEVEL3_PHYSICS.SCENE_GROUND_Y_PX - 40, elapsedS, { w: 32, h: 100, showLabel: false });
    }

    /**
     * Converts a walker position in meters to the canvas X coordinate.
     * @param {number} xM - Walker position from left anchor in meters (m).
     * @returns {number} Canvas X coordinate in logical pixels.
     */
    function walkerXToCanvas(xM) {
        const spanPx = LEVEL3_PHYSICS.SCENE_RIGHT_ANCHOR_X_PX - LEVEL3_PHYSICS.SCENE_LEFT_ANCHOR_X_PX;
        return LEVEL3_PHYSICS.SCENE_LEFT_ANCHOR_X_PX + (xM / LEVEL3_PHYSICS.ROPE_SPAN_M) * spanPx;
    }

    /**
     * Converts sag depth in meters to a canvas Y offset from the anchor baseline.
     * @param {number} sagM - Sag depth in meters (m).
     * @returns {number} Canvas Y offset in logical pixels (positive = down).
     */
    function sagToCanvasY(sagM) {
        return LEVEL3_PHYSICS.SCENE_GROUND_Y_PX + sagM * 20;
    }

    /**
     * Draws the two rope segments from left anchor -> walker -> right anchor.
     * @param {CanvasRenderingContext2D} ctx - Active 2D context.
     */
    function drawRope(ctx) {
        const walkerX = walkerXToCanvas(walkerXM);
        const walkerY = sagToCanvasY(lastSagM);
        // Outer glow stroke
        ctx.strokeStyle = PALETTE.CREAM;
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(LEVEL3_PHYSICS.SCENE_LEFT_ANCHOR_X_PX, LEVEL3_PHYSICS.SCENE_GROUND_Y_PX);
        ctx.lineTo(walkerX, walkerY);
        ctx.lineTo(LEVEL3_PHYSICS.SCENE_RIGHT_ANCHOR_X_PX, LEVEL3_PHYSICS.SCENE_GROUND_Y_PX);
        ctx.stroke();
        // Main crisp rope
        ctx.globalAlpha = 1.0;
        ctx.strokeStyle = PALETTE.CREAM;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(LEVEL3_PHYSICS.SCENE_LEFT_ANCHOR_X_PX, LEVEL3_PHYSICS.SCENE_GROUND_Y_PX);
        ctx.lineTo(walkerX, walkerY);
        ctx.lineTo(LEVEL3_PHYSICS.SCENE_RIGHT_ANCHOR_X_PX, LEVEL3_PHYSICS.SCENE_GROUND_Y_PX);
        ctx.stroke();
    }

    /**
     * Draws the walker humanoid and pole, rotated by tilt angle theta.
     * @param {CanvasRenderingContext2D} ctx - Active 2D context.
     */
    function drawWalkerAndPole(ctx) {
        const walkerX = walkerXToCanvas(walkerXM);
        const walkerY = sagToCanvasY(lastSagM);
        // Save context, translate to walker foot, rotate, then draw
        ctx.save();
        ctx.translate(walkerX, walkerY);
        ctx.rotate(tiltRad);
        // Draw walker humanoid offset so feet are at origin
        ctxRef.assets.drawAsset(ctx, 'walkerTightrope', 0, -66, elapsedS, { w: 74, h: 132, showLabel: false });
        // Draw balance pole at chest height
        ctxRef.assets.drawAsset(ctx, 'balancePole', 0, -88, elapsedS, { w: 160, h: 16, showLabel: false });
        ctx.restore();
    }

    /**
     * Draws the HUD tilt meter bar at bottom-left.
     * @param {CanvasRenderingContext2D} ctx - Active 2D context.
     */
    function drawTiltMeter(ctx) {
        const x = 40;
        const y = CANVAS.LOGICAL_HEIGHT_PX - 60;
        const w = 280;
        const h = 16;
        // Background track
        ctx.fillStyle = PALETTE.DARK_BROWN;
        ctx.fillRect(x, y, w, h);
        // Fill from center based on tilt direction and magnitude
        const frac = Math.min(1, Math.abs(tiltRad) / LEVEL3_PHYSICS.TILT_METER_RANGE_RAD);
        const fillW = frac * (w / 2);
        ctx.fillStyle = frac < 0.5 ? PALETTE.GOLD : (frac < 0.8 ? PALETTE.AMBER : PALETTE.BURNT_ORANGE);
        if (tiltRad < 0) {
            ctx.fillRect(x + w / 2 - fillW, y, fillW, h);
        } else {
            ctx.fillRect(x + w / 2, y, fillW, h);
        }
        // Center tick
        ctx.strokeStyle = PALETTE.CREAM;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y - 4);
        ctx.lineTo(x + w / 2, y + h + 4);
        ctx.stroke();
        // Labels
        const deg = (tiltRad * 180 / Math.PI).toFixed(1);
        ctxRef.renderer.drawText(`Tilt: ${deg}°`, x, y - 8, {
            color: PALETTE.CREAM, font: '600 14px system-ui, sans-serif'
        });
        ctxRef.renderer.drawText('◄ LEFT  |  RIGHT ►', x + w / 2, y + h + 18, {
            color: PALETTE.CREAM, font: '500 12px system-ui, sans-serif', align: 'center'
        });
    }

    /**
     * Draws the HUD rope tension bars at bottom-right.
     * @param {CanvasRenderingContext2D} ctx - Active 2D context.
     */
    function drawTensionBars(ctx) {
        const x = CANVAS.LOGICAL_WIDTH_PX - 320;
        const y = CANVAS.LOGICAL_HEIGHT_PX - 90;
        const w = 280;
        const barH = 12;
        const maxT = LEVEL3_PHYSICS.ROPE_MAX_TENSION_N;
        // T1 bar (left segment)
        drawTensionBar(ctx, x, y, w, barH, lastTension1N, maxT, 'T1');
        // T2 bar (right segment)
        drawTensionBar(ctx, x, y + 26, w, barH, lastTension2N, maxT, 'T2');
    }

    /**
     * Draws a single labeled tension bar.
     * @param {CanvasRenderingContext2D} ctx - Active 2D context.
     * @param {number} x - Left X of bar.
     * @param {number} y - Top Y of bar.
     * @param {number} w - Bar width in pixels.
     * @param {number} h - Bar height in pixels.
     * @param {number} valueN - Current tension in newtons.
     * @param {number} maxN - Maximum tension in newtons.
     * @param {string} label - Bar label.
     */
    function drawTensionBar(ctx, x, y, w, h, valueN, maxN, label) {
        ctx.fillStyle = PALETTE.DARK_BROWN;
        ctx.fillRect(x, y, w, h);
        const frac = clamp(valueN / maxN, 0, 1);
        ctx.fillStyle = frac < 0.7 ? PALETTE.GOLD : (frac < 0.9 ? PALETTE.AMBER : PALETTE.BURNT_ORANGE);
        ctx.fillRect(x, y, w * frac, h);
        ctxRef.renderer.drawText(
            `${label}: ${valueN.toFixed(0)} N / ${maxN} N`,
            x + w, y - 4, { color: PALETTE.CREAM, font: '600 12px system-ui, sans-serif', align: 'right' }
        );
    }

    /**
     * Handles an abstract input action from the InputManager.
     * @param {Object} action - { type, active, value }
     */
    function handleAction(action) {
        if (!active) { return; }
        if (action.type === 'forward') {
            walking = action.active;
        } else if (action.type === 'balanceLeft') {
            leanDir = action.active ? -1 : 0;
        } else if (action.type === 'balanceRight') {
            leanDir = action.active ? 1 : 0;
        }
    }

    /**
     * Builds the mini-quiz payload for Phase 6 to wire to the DOM modal.
     */
    function buildQuiz() {
        const totalMassKg = walkerMassKg + LEVEL3_PHYSICS.POLE_MASS_KG;
        const weightN = weightForceN(totalMassKg, LEVEL3_PHYSICS.GRAVITY_MPS2);
        const midAngle = Math.atan2(
            ropeSag(LEVEL3_PHYSICS.ROPE_SPAN_M / 2,
                LEVEL3_PHYSICS.ROPE_SPAN_M, LEVEL3_PHYSICS.ROPE_LENGTH_M),
            LEVEL3_PHYSICS.ROPE_SPAN_M / 2
        );
        const correctAnswer = Math.round(midspanTension(weightN, midAngle));
        quizResult = {
            question: `At mid-span (phi ≈ ${(midAngle * 180 / Math.PI).toFixed(1)}°, W = ${weightN.toFixed(0)} N), what is the rope tension T = W / (2·sinφ)?`,
            options: [
                Math.round(correctAnswer * 0.75),
                Math.round(correctAnswer),
                Math.round(correctAnswer * 1.25),
                Math.round(correctAnswer * 1.5)
            ],
            correctAnswer,
            playerAnswer: correctAnswer,   // Phase 4 auto-satisfies; Phase 6 wires the modal
            correct: true
        };
    }

    /**
     * Refreshes the HUD readouts with live physics values.
     */
    function updateHud() {
        const tiltDeg = (tiltRad * 180 / Math.PI).toFixed(1);
        const readout = `Tilt: ${tiltDeg}° | φ1: ${(lastPhi1Rad * 180 / Math.PI).toFixed(1)}° | φ2: ${(lastPhi2Rad * 180 / Math.PI).toFixed(1)}° | sag: ${lastSagM.toFixed(2)} m | T1: ${lastTension1N.toFixed(0)} N | T2: ${lastTension2N.toFixed(0)} N | Phase: ${phase}`;
        ctxRef.ui.updateHud({ timeS: elapsedS, readouts: readout });
    }

    /**
     * Returns the level outcome with plugged-in formulas.
     * @returns {Object} { rawScore, passed, formulas, summary, quiz }
     */
    function getResult() {
        // Distance fraction (0-1)
        const distanceFraction = clamp(
            walkerXM / (LEVEL3_PHYSICS.ROPE_SPAN_M * LEVEL3_PHYSICS.SUCCESS_X_FRACTION), 0, 1
        );
        // Stability fraction (0-1): average |theta| in [0, 1] mapped so 0 rad = 1.0 and FAIL_TILT = 0
        const avgTilt = tiltSamples > 0 ? tiltAbsSum / tiltSamples : 0;
        const stabilityFraction = clamp(1 - avgTilt / LEVEL3_PHYSICS.FAIL_TILT_RAD, 0, 1);
        // Tension margin fraction (0-1): 1 at zero peak, 0 at limit
        const tensionFraction = clamp(1 - peakTensionN / LEVEL3_PHYSICS.ROPE_MAX_TENSION_N, 0, 1);
        // Time fraction (0-1)
        const timeFraction = clamp(
            LEVEL3_SCORING.IDEAL_TIME_S / Math.max(elapsedS, 1), 0, 1
        );

        const rawScore = Math.round(
            distanceFraction * LEVEL3_SCORING.DISTANCE_POINTS +
            stabilityFraction * LEVEL3_SCORING.STABILITY_POINTS +
            tensionFraction * LEVEL3_SCORING.TENSION_POINTS +
            timeFraction * LEVEL3_SCORING.TIME_POINTS
        );

        // Build human-readable formulas with the player's own numbers
        const totalMassKg = walkerMassKg + LEVEL3_PHYSICS.POLE_MASS_KG;
        const weightN = weightForceN(totalMassKg, LEVEL3_PHYSICS.GRAVITY_MPS2);
        const formulas = [
            `W = (m_player + m_pole)·g = (${walkerMassKg.toFixed(1)} + ${LEVEL3_PHYSICS.POLE_MASS_KG})·${LEVEL3_PHYSICS.GRAVITY_MPS2} = ${weightN.toFixed(1)} N`,
            `φ1 = atan(s/x) = ${(lastPhi1Rad * 180 / Math.PI).toFixed(2)}°, φ2 = atan(s/(L−x)) = ${(lastPhi2Rad * 180 / Math.PI).toFixed(2)}°`,
            `T1 = W·cosφ2 / sin(φ1+φ2) = ${weightN.toFixed(1)}·cos(${(lastPhi2Rad * 180 / Math.PI).toFixed(2)}°) / sin(${((lastPhi1Rad + lastPhi2Rad) * 180 / Math.PI).toFixed(2)}°) = ${lastTension1N.toFixed(0)} N`,
            `T2 = W·cosφ1 / sin(φ1+φ2) = ${weightN.toFixed(1)}·cos(${(lastPhi1Rad * 180 / Math.PI).toFixed(2)}°) / sin(${((lastPhi1Rad + lastPhi2Rad) * 180 / Math.PI).toFixed(2)}°) = ${lastTension2N.toFixed(0)} N`,
            `sag s solved from √(x²+s²) + √((L−x)²+s²) = L_rope = ${LEVEL3_PHYSICS.ROPE_LENGTH_M} m → s = ${lastSagM.toFixed(2)} m`,
            `Peak tension: ${peakTensionN.toFixed(0)} N (limit ${LEVEL3_PHYSICS.ROPE_MAX_TENSION_N} N)`,
            `Avg |θ|: ${(avgTilt * 180 / Math.PI).toFixed(2)}° | Time: ${elapsedS.toFixed(1)} s`
        ];

        return {
            rawScore,
            passed: phase === 'COMPLETE' && rawScore >= 50,
            formulas,
            summary: `Crossed ${(walkerXM / LEVEL3_PHYSICS.ROPE_SPAN_M * 100).toFixed(0)}% | Avg tilt ${(avgTilt * 180 / Math.PI).toFixed(1)}° | Peak tension ${peakTensionN.toFixed(0)} N | Phase: ${phase}`,
            quiz: quizResult
        };
    }

    /**
     * Cleans up level resources on exit.
     */
    function destroy() {
        active = false;
    }

    return { init, start, update, render, handleAction, getResult, destroy };
}