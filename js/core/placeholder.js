/**
 * @fileoverview Animated placeholder renderer for PHYSESCS.
 * Draws fallback vector shapes with labels and time-driven animations when
 * final PNG/WebP artwork is not yet supplied in resources/assets.js.
 */

import { PALETTE, PLACEHOLDER_ANIM } from '../constants.js'; // Import palette colors and animation constants

/**
 * Computes frame transform offsets (dx, dy, angle, scale) for a named animation.
 * @param {string} anim - Animation identifier (idle-bob, spin, pulse, walk-cycle, flicker, wobble, shake).
 * @param {number} timeS - Elapsed simulation time in seconds (s).
 * @param {Object} [options={}] - Optional overrides such as reducedMotion or custom angle.
 * @returns {{dx: number, dy: number, angle: number, scale: number, limbAngle: number, flameScale: number}} Transform state.
 */
export function computeAnimationState(anim, timeS, options = {}) {
    // Initialize neutral transform state when no animation or reduced motion is active
    const state = { dx: 0, dy: 0, angle: options.angle || 0, scale: 1, limbAngle: 0, flameScale: 1 };
    // Respect accessibility reduced-motion preference by skipping oscillating transforms
    if (options.reducedMotion || !anim || anim === 'none') {
        return state; // Return static neutral transform state
    }
    // Apply vertical sine wave bobbing for idle-bob
    if (anim === 'idle-bob') {
        state.dy = Math.sin(timeS * PLACEHOLDER_ANIM.BOB_FREQ_RAD_S) * PLACEHOLDER_ANIM.BOB_AMPLITUDE_PX; // Vertical offset in px
    } else if (anim === 'spin') {
        // Rotate continuously around center at constant angular speed
        state.angle += timeS * PLACEHOLDER_ANIM.SPIN_FREQ_RAD_S; // Continuous rotation angle in radians
    } else if (anim === 'pulse') {
        // Oscillate uniform scale smoothly around 1.0
        state.scale = 1 + Math.sin(timeS * PLACEHOLDER_ANIM.PULSE_FREQ_RAD_S) * PLACEHOLDER_ANIM.PULSE_AMPLITUDE; // Uniform scale factor
    } else if (anim === 'walk-cycle') {
        // Swing limbs symmetrically and add slight vertical step bounce
        state.limbAngle = Math.sin(timeS * PLACEHOLDER_ANIM.WALK_FREQ_RAD_S) * PLACEHOLDER_ANIM.WALK_SWING_RAD; // Limb angle in rad
        state.dy = -Math.abs(Math.cos(timeS * PLACEHOLDER_ANIM.WALK_FREQ_RAD_S)) * (PLACEHOLDER_ANIM.BOB_AMPLITUDE_PX * 0.5); // Step bounce
    } else if (anim === 'flicker') {
        // Vary flame height quickly using dual sine harmonics
        state.flameScale = 1 + Math.sin(timeS * PLACEHOLDER_ANIM.FLICKER_FREQ_RAD_S) * PLACEHOLDER_ANIM.FLICKER_SCALE_AMP; // Flame scale
    } else if (anim === 'wobble') {
        // Rock back and forth smoothly like a tightrope balance pole
        state.angle += Math.sin(timeS * PLACEHOLDER_ANIM.WOBBLE_FREQ_RAD_S) * PLACEHOLDER_ANIM.WOBBLE_ANGLE_RAD; // Tilt angle in rad
    } else if (anim === 'shake') {
        // Apply rapid horizontal vibration to indicate impact or collision
        state.dx = Math.sin(timeS * PLACEHOLDER_ANIM.SHAKE_FREQ_RAD_S) * PLACEHOLDER_ANIM.SHAKE_AMPLITUDE_PX; // Horizontal shake px
    }
    // Return computed frame transform values
    return state;
}

/**
 * Draws a centered rounded rectangle path on the canvas context.
 * @param {CanvasRenderingContext2D} ctx - Active 2D rendering context.
 * @param {number} x - Left coordinate relative to center.
 * @param {number} y - Top coordinate relative to center.
 * @param {number} w - Rectangle width in pixels.
 * @param {number} h - Rectangle height in pixels.
 * @param {number} r - Corner radius in pixels.
 */
function traceRoundRect(ctx, x, y, w, h, r) {
    // Clamp radius to half the shortest rectangle side
    const radius = Math.min(r, w * 0.5, h * 0.5);
    // Start tracing closed rounded rectangle path
    ctx.beginPath(); // Begin sub-path
    ctx.moveTo(x + radius, y); // Top-left corner start
    ctx.lineTo(x + w - radius, y); // Top edge
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius); // Top-right curve
    ctx.lineTo(x + w, y + h - radius); // Right edge
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h); // Bottom-right curve
    ctx.lineTo(x + radius, y + h); // Bottom edge
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius); // Bottom-left curve
    ctx.lineTo(x, y + radius); // Left edge
    ctx.quadraticCurveTo(x, y, x + radius, y); // Top-left curve
    ctx.closePath(); // Close path cleanly
}

/**
 * Draws a centered readable label below or inside a placeholder shape.
 * @param {CanvasRenderingContext2D} ctx - Active 2D rendering context.
 * @param {string} label - Visible caption text for the placeholder.
 * @param {number} yOffset - Vertical baseline offset from shape center in pixels.
 */
function drawLabel(ctx, label, yOffset) {
    // Skip label drawing if no text was provided
    if (!label) {
        return; // Nothing to render
    }
    // Configure crisp centered label font
    ctx.font = `700 ${PLACEHOLDER_ANIM.LABEL_FONT_PX}px system-ui, sans-serif`; // Bold sans-serif font
    ctx.textAlign = 'center'; // Center horizontally around local origin
    ctx.textBaseline = 'middle'; // Center vertically around baseline
    const textWidth = ctx.measureText(label).width; // Measure text width for dark pill backdrop
    const padX = 8; // Horizontal pill padding in pixels
    const pillH = 20; // Pill background height in pixels
    // Draw dark brown pill behind label so text always meets high contrast
    ctx.fillStyle = PALETTE.DARK_BROWN; // High-contrast dark surface
    traceRoundRect(ctx, -(textWidth * 0.5 + padX), yOffset - pillH * 0.5, textWidth + padX * 2, pillH, 6); // Pill shape
    ctx.fill(); // Fill pill backdrop
    ctx.fillStyle = PALETTE.CREAM; // Cream text on Dark Brown (>10:1 contrast)
    ctx.fillText(label, 0, yOffset); // Render placeholder label text
}

/**
 * Draws basic rectangular, rounded-rectangular, circular, or capsule shapes.
 * @param {CanvasRenderingContext2D} ctx - Active 2D rendering context.
 * @param {string} shape - One of 'rect', 'roundRect', 'circle', or 'capsule'.
 * @param {number} w - Target width in pixels.
 * @param {number} h - Target height in pixels.
 * @param {string} color - Primary fill hex color.
 */
function drawBasicShape(ctx, shape, w, h, color) {
    // Set fill and outline stroke styles
    ctx.fillStyle = color; // Primary placeholder fill
    ctx.strokeStyle = PALETTE.CREAM; // Crisp Cream outline
    ctx.lineWidth = 2; // Consistent 2 px border
    if (shape === 'rect') {
        // Draw crisp axis-aligned rectangle centered at origin
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h); // Fill rectangle
        ctx.strokeRect(-w * 0.5, -h * 0.5, w, h); // Stroke border
    } else if (shape === 'roundRect') {
        // Draw rounded rectangle centered at origin
        traceRoundRect(ctx, -w * 0.5, -h * 0.5, w, h, PLACEHOLDER_ANIM.CORNER_RADIUS_PX); // Trace path
        ctx.fill(); // Fill rounded rectangle
        ctx.stroke(); // Stroke rounded border
    } else if (shape === 'circle') {
        // Draw circle using half the minimum dimension as radius
        const r = Math.min(w, h) * 0.5; // Circle radius in pixels
        ctx.beginPath(); // Start circle path
        ctx.arc(0, 0, r, 0, Math.PI * 2); // Full 360-degree arc
        ctx.fill(); // Fill circle
        ctx.stroke(); // Stroke circle border
    } else {
        // Draw capsule using full semicircle radius on the shorter axis
        const r = Math.min(w, h) * 0.5; // Semicircle end-cap radius
        traceRoundRect(ctx, -w * 0.5, -h * 0.5, w, h, r); // Trace capsule path
        ctx.fill(); // Fill capsule
        ctx.stroke(); // Stroke capsule border
    }
}

/**
 * Draws an articulated humanoid placeholder with optional male/female styling and limb swing.
 * @param {CanvasRenderingContext2D} ctx - Active 2D rendering context.
 * @param {number} w - Bounding width in pixels.
 * @param {number} h - Bounding height in pixels.
 * @param {string} color - Clothing fill color.
 * @param {Object} animState - Computed animation state including limbAngle.
 * @param {Object} options - Variant options (e.g. variant: 'male' | 'female').
 */
function drawHumanoid(ctx, w, h, color, animState, options) {
    // Compute proportional body measurements relative to target height h
    const headR = Math.min(w * 0.24, h * 0.12); // Head radius
    const topY = -h * 0.5; // Exact top of head used for Level 1 height indicator
    const neckY = topY + headR * 2 + 2; // Neck joint y-coordinate
    const hipY = h * 0.14; // Hip joint y-coordinate
    const swing = animState.limbAngle || 0; // Walk-cycle swing angle in radians
    // Draw head circle touching topY exactly so measurement indicator aligns with top of head
    ctx.fillStyle = PALETTE.CREAM; // High-visibility head fill
    ctx.strokeStyle = PALETTE.DARK_BROWN; // Dark outline
    ctx.lineWidth = 2; // 2 px stroke
    ctx.beginPath(); // Start head arc
    ctx.arc(0, topY + headR, headR, 0, Math.PI * 2); // Draw head
    ctx.fill(); // Fill head
    ctx.stroke(); // Stroke head
    // Draw torso shape (trapezoid dress/tunic for female variant, rectangle for male)
    ctx.fillStyle = color; // Outfit color
    ctx.beginPath(); // Start torso polygon
    const shoulderW = options.variant === 'female' ? w * 0.28 : w * 0.34; // Shoulder half-width
    const hipW = options.variant === 'female' ? w * 0.42 : w * 0.28; // Hip half-width
    ctx.moveTo(-shoulderW, neckY); // Left shoulder
    ctx.lineTo(shoulderW, neckY); // Right shoulder
    ctx.lineTo(hipW, hipY); // Right hip
    ctx.lineTo(-hipW, hipY); // Left hip
    ctx.closePath(); // Close torso
    ctx.fill(); // Fill torso
    ctx.stroke(); // Stroke torso
    // Draw swinging arms and legs anchored at shoulders and hips
    ctx.strokeStyle = PALETTE.CREAM; // Limb stroke color
    ctx.lineWidth = 5; // Limb thickness in pixels
    ctx.lineCap = 'round'; // Rounded limb joints
    const legLen = h * 0.34; // Leg length in pixels
    const armLen = h * 0.28; // Arm length in pixels
    // Left and right legs swing oppositely
    drawLimb(ctx, -w * 0.14, hipY, swing, legLen); // Left leg
    drawLimb(ctx, w * 0.14, hipY, -swing, legLen); // Right leg
    // Left and right arms swing opposite to same-side legs
    drawLimb(ctx, -shoulderW, neckY + 4, -swing * 0.8, armLen); // Left arm
    drawLimb(ctx, shoulderW, neckY + 4, swing * 0.8, armLen); // Right arm
}

/**
 * Draws a single articulated limb segment rotated around its joint.
 * @param {CanvasRenderingContext2D} ctx - Active 2D rendering context.
 * @param {number} jx - Joint x-coordinate.
 * @param {number} jy - Joint y-coordinate.
 * @param {number} angle - Swing angle from vertical in radians.
 * @param {number} length - Segment length in pixels.
 */
function drawLimb(ctx, jx, jy, angle, length) {
    // Draw line from joint to rotated end point
    ctx.beginPath(); // Start limb stroke
    ctx.moveTo(jx, jy); // Joint origin
    ctx.lineTo(jx + Math.sin(angle) * length, jy + Math.cos(angle) * length); // End point
    ctx.stroke(); // Render limb
}

/**
 * Draws a first-person car dashboard and rotating steering wheel placeholder.
 * @param {CanvasRenderingContext2D} ctx - Active 2D rendering context.
 * @param {number} w - Dashboard width in pixels.
 * @param {number} h - Dashboard height in pixels.
 * @param {string} color - Primary dashboard color.
 * @param {number} steerAngle - Steering wheel rotation angle in radians.
 */
function drawCarDashboard(ctx, w, h, color, steerAngle) {
    // Draw dashboard console shell
    ctx.fillStyle = color; // Dashboard panel color
    ctx.strokeStyle = PALETTE.GOLD; // Gold instrument trim
    ctx.lineWidth = 2; // Trim width
    traceRoundRect(ctx, -w * 0.5, -h * 0.5, w, h, 14); // Console outline
    ctx.fill(); // Fill console
    ctx.stroke(); // Stroke console
    // Draw rotating steering wheel on left/center side of dashboard
    ctx.save(); // Save context before wheel rotation
    ctx.translate(-w * 0.14, 0); // Position steering column
    ctx.rotate(steerAngle); // Rotate steering wheel
    const wheelR = Math.min(w, h) * 0.34; // Steering wheel radius
    ctx.strokeStyle = PALETTE.CREAM; // Steering rim color
    ctx.lineWidth = 6; // Rim thickness
    ctx.beginPath(); // Begin outer rim
    ctx.arc(0, 0, wheelR, 0, Math.PI * 2); // Wheel circle
    ctx.stroke(); // Draw outer rim
    ctx.beginPath(); // Begin wheel spokes
    ctx.moveTo(-wheelR, 0); // Left spoke
    ctx.lineTo(wheelR, 0); // Right spoke
    ctx.moveTo(0, 0); // Center hub
    ctx.lineTo(0, wheelR); // Bottom spoke
    ctx.stroke(); // Draw spokes
    ctx.restore(); // Restore unrotated transform
}

/**
 * Draws a planet circle with shading band and optional orbital ring.
 * @param {CanvasRenderingContext2D} ctx - Active 2D rendering context.
 * @param {number} w - Bounding width in pixels.
 * @param {number} h - Bounding height in pixels.
 * @param {string} color - Planet body color.
 * @param {boolean} hasRing - Whether to render a tilted planetary ring.
 */
function drawPlanet(ctx, w, h, color, hasRing) {
    // Compute planet sphere radius leaving room for ring if enabled
    const r = Math.min(w, h) * (hasRing ? 0.32 : 0.45);
    // Draw planet body
    ctx.fillStyle = color; // Planet base fill
    ctx.strokeStyle = PALETTE.CREAM; // Atmospheric rim
    ctx.lineWidth = 2; // Rim width
    ctx.beginPath(); // Start sphere path
    ctx.arc(0, 0, r, 0, Math.PI * 2); // Full planet disc
    ctx.fill(); // Fill planet
    ctx.stroke(); // Stroke rim
    // Draw diagonal equatorial band for visual rotation feedback
    ctx.strokeStyle = PALETTE.DARK_BROWN; // Surface band color
    ctx.lineWidth = 3; // Band width
    ctx.beginPath(); // Start band
    ctx.arc(0, 0, r * 0.65, -0.4, Math.PI + 0.4); // Curved surface stripe
    ctx.stroke(); // Draw surface stripe
    // Draw elliptical ring around planet when requested
    if (hasRing) {
        ctx.strokeStyle = PALETTE.GOLD; // Gold planetary ring
        ctx.lineWidth = 3; // Ring thickness
        ctx.beginPath(); // Start ring path
        ctx.ellipse(0, 0, r * 1.6, r * 0.42, -0.25, 0, Math.PI * 2); // Tilted ring ellipse
        ctx.stroke(); // Render ring
    }
}

/**
 * Draws specialized props: crate box, rocky boulder, flickering torch, pillar, or cannon.
 * @param {CanvasRenderingContext2D} ctx - Active 2D rendering context.
 * @param {string} shape - Prop shape name ('box', 'boulder', 'torch', 'pillar', 'cannon').
 * @param {number} w - Target width in pixels.
 * @param {number} h - Target height in pixels.
 * @param {string} color - Primary prop fill color.
 * @param {Object} animState - Animation state containing flameScale.
 */
function drawPropShape(ctx, shape, w, h, color, animState) {
    // Branch cleanly across prop types
    if (shape === 'box') {
        // Draw crate with diagonal reinforcement brace
        drawBasicShape(ctx, 'rect', w, h, color); // Crate outer body
        ctx.strokeStyle = PALETTE.DARK_BROWN; // Diagonal wood slat color
        ctx.beginPath(); // Start X-brace
        ctx.moveTo(-w * 0.5, -h * 0.5); // Top-left
        ctx.lineTo(w * 0.5, h * 0.5); // Bottom-right
        ctx.moveTo(w * 0.5, -h * 0.5); // Top-right
        ctx.lineTo(-w * 0.5, h * 0.5); // Bottom-left
        ctx.stroke(); // Draw crate brace
    } else if (shape === 'boulder') {
        // Draw faceted octagonal boulder polygon
        const r = Math.min(w, h) * 0.48; // Boulder radius
        const sides = 7; // Asymmetric heptagon facets
        ctx.fillStyle = color; // Stone color
        ctx.strokeStyle = PALETTE.CREAM; // Rim highlight
        ctx.lineWidth = 2; // Stroke thickness
        ctx.beginPath(); // Start stone polygon
        for (let i = 0; i < sides; i += 1) {
            // Vary vertex radius slightly per corner for natural rock look
            const a = (i / sides) * Math.PI * 2; // Vertex angle
            const vr = r * (i % 2 === 0 ? 1.0 : 0.84); // Alternating facet radius
            const px = Math.cos(a) * vr; // Vertex x
            const py = Math.sin(a) * vr; // Vertex y
            if (i === 0) { ctx.moveTo(px, py); } else { ctx.lineTo(px, py); } // Connect facet
        }
        ctx.closePath(); // Close rock polygon
        ctx.fill(); // Fill stone
        ctx.stroke(); // Stroke stone
    } else if (shape === 'torch') {
        // Draw wooden handle and animated flickering flame
        ctx.fillStyle = PALETTE.BROWN; // Torch handle color
        ctx.fillRect(-w * 0.14, 0, w * 0.28, h * 0.48); // Handle shaft
        const fh = h * 0.45 * (animState.flameScale || 1); // Flickering flame height
        ctx.fillStyle = PALETTE.BURNT_ORANGE; // Outer flame color
        ctx.beginPath(); // Start outer flame teardrop
        ctx.moveTo(0, -fh); // Flame tip
        ctx.quadraticCurveTo(w * 0.34, -fh * 0.2, 0, 2); // Right flame curve
        ctx.quadraticCurveTo(-w * 0.34, -fh * 0.2, 0, -fh); // Left flame curve
        ctx.fill(); // Fill outer flame
        ctx.fillStyle = PALETTE.GOLD; // Inner bright flame core
        ctx.beginPath(); // Start inner flame
        ctx.arc(0, -fh * 0.28, w * 0.14, 0, Math.PI * 2); // Inner glow core
        ctx.fill(); // Fill inner core
    } else if (shape === 'pillar') {
        // Draw classical column with capital and plinth base
        ctx.fillStyle = color; // Stone shaft color
        ctx.strokeStyle = PALETTE.DARK_BROWN; // Fluting outline
        ctx.lineWidth = 2; // Outline thickness
        ctx.fillRect(-w * 0.32, -h * 0.38, w * 0.64, h * 0.76); // Main shaft
        ctx.strokeRect(-w * 0.32, -h * 0.38, w * 0.64, h * 0.76); // Shaft border
        ctx.fillRect(-w * 0.48, -h * 0.48, w * 0.96, h * 0.12); // Top capital
        ctx.fillRect(-w * 0.48, h * 0.36, w * 0.96, h * 0.12); // Bottom base
    } else {
        // Draw cannon barrel mounted on a wheeled carriage
        ctx.fillStyle = color; // Barrel metal color
        ctx.strokeStyle = PALETTE.GOLD; // Brass band accent
        ctx.lineWidth = 2; // Accent stroke
        traceRoundRect(ctx, -w * 0.42, -h * 0.34, w * 0.84, h * 0.4, 8); // Barrel cylinder
        ctx.fill(); // Fill barrel
        ctx.stroke(); // Stroke barrel
        ctx.fillStyle = PALETTE.DARK_BROWN; // Carriage wheel fill
        ctx.beginPath(); // Start wheel arc
        ctx.arc(-w * 0.12, h * 0.2, Math.min(w, h) * 0.24, 0, Math.PI * 2); // Cannon wheel
        ctx.fill(); // Fill wheel
        ctx.stroke(); // Stroke wheel rim
    }
}

/**
 * Renders any supported placeholder shape with animation and label at (cx, cy).
 * @param {CanvasRenderingContext2D} ctx - Active 2D rendering context.
 * @param {Object} spec - Placeholder spec { shape, color, label, anim, w, h, hasRing, variant }.
 * @param {number} cx - Center x-coordinate in logical pixels.
 * @param {number} cy - Center y-coordinate in logical pixels.
 * @param {number} timeS - Elapsed animation clock in seconds.
 * @param {Object} [options={}] - Runtime overrides (angle, reducedMotion, showLabel, variant).
 */
export function drawPlaceholder(ctx, spec, cx, cy, timeS, options = {}) {
    // Resolve dimensions and color with safe fallbacks
    const w = options.w || spec.w || 64; // Target width in pixels
    const h = options.h || spec.h || 64; // Target height in pixels
    const color = options.color || spec.color || PALETTE.AMBER; // Fill color
    const animState = computeAnimationState(options.anim || spec.anim, timeS, options); // Frame transform
    // Isolate transform state for this placeholder
    ctx.save(); // Push canvas state
    ctx.translate(cx + animState.dx, cy + animState.dy); // Move to animated center
    ctx.rotate(animState.angle); // Apply spin/wobble rotation
    ctx.scale(animState.scale, animState.scale); // Apply pulse scale
    // Dispatch shape drawing by spec.shape
    const shape = spec.shape || 'rect'; // Default to rectangle if omitted
    if (shape === 'rect' || shape === 'roundRect' || shape === 'circle' || shape === 'capsule') {
        drawBasicShape(ctx, shape, w, h, color); // Render basic geometric shape
    } else if (shape === 'humanoid') {
        drawHumanoid(ctx, w, h, color, animState, { variant: options.variant || spec.variant }); // Render humanoid
    } else if (shape === 'car-dashboard') {
        drawCarDashboard(ctx, w, h, color, options.steerAngle || animState.angle); // Render dashboard
    } else if (shape === 'planet') {
        drawPlanet(ctx, w, h, color, Boolean(spec.hasRing || options.hasRing)); // Render planet
    } else {
        drawPropShape(ctx, shape, w, h, color, animState); // Render prop shape
    }
    ctx.restore(); // Restore unrotated transform before drawing upright label
    // Draw horizontal text label upright below the shape unless explicitly suppressed
    if (options.showLabel !== false) {
        ctx.save(); // Push state for label translation
        ctx.translate(cx + animState.dx, cy + animState.dy); // Align horizontally with shape
        drawLabel(ctx, options.label || spec.label, h * 0.5 + 16); // Render readable label
        ctx.restore(); // Restore state
    }
}
