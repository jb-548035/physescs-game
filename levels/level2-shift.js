/**
 * @fileoverview Level 2 ("Shift" — Vectors) first-person driving simulation.
 * Teaches multi-leg vector addition, components (rx, ry, vx, vy), distance vs.
 * displacement, average speed vs. average velocity, and 1D kinematics.
 */

import { CANVAS, LEVEL2, PALETTE, PHYSICS } from '../js/constants.js'; // Import Level 2 specs and palette
import {
    averageSpeed,
    averageVelocity,
    clamp,
    isWithinTolerance,
    kinematicPosition,
    kinematicSpeed,
    kmhToMps,
    mpsToKmh,
    sumVectors,
    totalRouteDistance,
    vectorAngleDeg,
    vectorMagnitude,
    velocityComponents
} from '../js/core/physics.js'; // Import pure vector and kinematics formulas

/** Interactive canvas bounding boxes for tapping P, D, 1, 2, 3 on the gear panel. */
const GEAR_HITBOXES = Object.freeze([
    { id: 'P', x: 782, y: 530, w: 60, h: 52, action: 'shiftPark' }, // Park button region
    { id: 'D', x: 852, y: 530, w: 60, h: 52, action: 'shiftDrive' }, // Drive button region
    { id: '1', x: 938, y: 530, w: 54, h: 52, action: 'selectGear1' }, // Gear 1 region
    { id: '2', x: 1002, y: 530, w: 54, h: 52, action: 'selectGear2' }, // Gear 2 region
    { id: '3', x: 1066, y: 530, w: 54, h: 52, action: 'selectGear3' } // Gear 3 region
]);

/**
 * Precomputes cumulative distance milestones and world (x, y) coordinates for the 4-leg route.
 * @returns {{legs: Array<Object>, totalDistanceM: number, totalDisplacement: Object}} Route geometry.
 */
function buildRouteGeometry() {
    let cumDistM = 0; // Cumulative path distance along route in meters
    let curX = 0; // Running East coordinate in meters
    let curY = 0; // Running North coordinate in meters
    const legVectors = []; // Vector components for sumVectors()
    const legs = LEVEL2.ROUTE_LEGS.map((leg, index) => {
        const angleRad = leg.angleDeg * PHYSICS.RAD_PER_DEG; // Heading angle in radians
        const comp = velocityComponents(leg.lengthM, angleRad); // Decompose leg displacement
        const startDistM = cumDistM; // Start distance along route
        const startX = curX; // Leg start East coordinate (m)
        const startY = curY; // Leg start North coordinate (m)
        cumDistM += leg.lengthM; // Advance cumulative path distance
        curX += comp.vx; // Advance East coordinate
        curY += comp.vy; // Advance North coordinate
        legVectors.push({ x: comp.vx, y: comp.vy }); // Record leg vector
        return {
            index, label: leg.label, lengthM: leg.lengthM, angleDeg: leg.angleDeg, angleRad,
            startDistM, endDistM: cumDistM, startX, startY, endX: curX, endY: curY // Leg bounds
        };
    });
    return {
        legs, // Enriched leg descriptors
        totalDistanceM: totalRouteDistance(LEVEL2.ROUTE_LEGS), // Sum of scalar leg lengths (2200 m)
        totalDisplacement: sumVectors(legVectors) // Net displacement vector R = (1300, 300) m
    };
}

/**
 * Draws a vector arrow from (x1, y1) to (x2, y2) with an arrowhead on the mini-map.
 * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
 * @param {number} x1 - Tail X in logical pixels.
 * @param {number} y1 - Tail Y in logical pixels.
 * @param {number} x2 - Head X in logical pixels.
 * @param {number} y2 - Head Y in logical pixels.
 * @param {string} color - Stroke and arrowhead fill color.
 * @param {number} [width=2.5] - Shaft line width in pixels.
 */
function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.5) {
    const dx = x2 - x1; // Horizontal arrow span
    const dy = y2 - y1; // Vertical arrow span
    if (Math.hypot(dx, dy) < 2) {
        return; // Skip negligible zero-length arrows
    }
    const angle = Math.atan2(dy, dx); // Arrow screen angle in radians
    const headLen = 9; // Arrowhead wing length in pixels
    ctx.strokeStyle = color; // Arrow shaft color
    ctx.fillStyle = color; // Arrowhead fill color
    ctx.lineWidth = width; // Shaft thickness
    ctx.beginPath(); // Start shaft
    ctx.moveTo(x1, y1); // Tail
    ctx.lineTo(x2, y2); // Tip
    ctx.stroke(); // Draw shaft
    ctx.beginPath(); // Start filled arrowhead triangle
    ctx.moveTo(x2, y2); // Tip
    ctx.lineTo(x2 - headLen * Math.cos(angle - 0.42), y2 - headLen * Math.sin(angle - 0.42)); // Left wing
    ctx.lineTo(x2 - headLen * Math.cos(angle + 0.42), y2 - headLen * Math.sin(angle + 0.42)); // Right wing
    ctx.closePath(); // Close triangle
    ctx.fill(); // Fill arrowhead
}

/**
 * Draws the perspective windshield road, scrolling lane dashes, roadside signs, and School B gate.
 * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
 * @param {Object} view - { distanceM, remainingM, steerAngle, turnWarning, assets, elapsedS }.
 */
function drawWindshieldScene(ctx, view) {
    const horizonY = 230; // Horizon line Y coordinate in logical pixels
    const roadBottomY = 468; // Top edge of the dashboard console
    const vanishX = 640 + view.steerAngle * 140; // Shift horizon slightly into upcoming turn
    // Draw dusk sky and terrain backdrop
    ctx.fillStyle = PALETTE.DARK_BROWN; // Deep sky backdrop
    ctx.fillRect(0, 0, CANVAS.LOGICAL_WIDTH_PX, horizonY); // Upper sky band
    ctx.fillStyle = PALETTE.BROWN; // Warm earth terrain below horizon
    ctx.fillRect(0, horizonY, CANVAS.LOGICAL_WIDTH_PX, roadBottomY - horizonY); // Ground band
    // Draw perspective asphalt road polygon
    ctx.fillStyle = '#2A1C1B'; // Subtle darker road surface inside palette family
    ctx.beginPath(); // Start trapezoid road
    ctx.moveTo(vanishX - 42, horizonY); // Top-left horizon edge
    ctx.lineTo(vanishX + 42, horizonY); // Top-right horizon edge
    ctx.lineTo(1080, roadBottomY); // Bottom-right foreground edge
    ctx.lineTo(200, roadBottomY); // Bottom-left foreground edge
    ctx.closePath(); // Close road surface
    ctx.fill(); // Fill asphalt
    // Draw gold road shoulder lines
    ctx.strokeStyle = PALETTE.GOLD; // Shoulder edge color
    ctx.lineWidth = 4; // Line thickness
    ctx.beginPath(); // Start road borders
    ctx.moveTo(vanishX - 42, horizonY); ctx.lineTo(200, roadBottomY); // Left shoulder
    ctx.moveTo(vanishX + 42, horizonY); ctx.lineTo(1080, roadBottomY); // Right shoulder
    ctx.stroke(); // Draw shoulders
    // Draw scrolling perspective lane dashes
    drawScrollingRoadProps(ctx, horizonY, roadBottomY, vanishX, view);
    // Draw upcoming School (B) destination arch when within 220 m
    if (view.remainingM <= 220) {
        const t = clamp(1 - view.remainingM / 220, 0.08, 1); // Perspective growth [0.08..1]
        const gateY = horizonY + t * (roadBottomY - horizonY - 36); // Vertical position
        const gateW = 60 + t * 340; // Width grows with proximity
        const gx = vanishX + (640 - vanishX) * t; // Interpolated horizontal center
        ctx.strokeStyle = PALETTE.GOLD; // School arch color
        ctx.lineWidth = 4; // Arch thickness
        ctx.strokeRect(gx - gateW * 0.5, gateY - gateW * 0.32, gateW, gateW * 0.32); // School arch
        ctx.fillStyle = PALETTE.DARK_BROWN; // Banner fill
        ctx.fillRect(gx - gateW * 0.36, gateY - gateW * 0.32 - 24, gateW * 0.72, 24); // Sign plate
        ctx.fillStyle = PALETTE.GOLD; // Gold text on Dark Brown (7.55:1)
        ctx.font = '700 14px system-ui, sans-serif'; // Banner font
        ctx.textAlign = 'center'; // Center text
        ctx.fillText(`SCHOOL (B): ${Math.max(0, view.remainingM).toFixed(1)} m`, gx, gateY - gateW * 0.32 - 7);
    }
    // Flash turn-speed warning banner when approaching a waypoint or speeding in a turn
    if (view.turnWarning) {
        ctx.fillStyle = PALETTE.BURNT_ORANGE; // High-visibility warning banner
        ctx.fillRect(360, 72, 560, 42); // Centered warning box
        ctx.fillStyle = PALETTE.CREAM; // Large bold Cream warning text
        ctx.font = '700 20px system-ui, sans-serif'; // >= 19px bold for WCAG AA Large
        ctx.textAlign = 'center'; // Center text
        ctx.fillText(view.turnWarning, 640, 100); // Render turn alert
    }
}

/**
 * Draws perspective lane dashes and scrolling roadside roadSign placeholders.
 * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
 * @param {number} horizonY - Horizon Y coordinate.
 * @param {number} bottomY - Dashboard top Y coordinate.
 * @param {number} vanishX - Perspective vanishing point X.
 * @param {Object} view - { distanceM, assets, elapsedS }.
 */
function drawScrollingRoadProps(ctx, horizonY, bottomY, vanishX, view) {
    const cycleM = 40; // Repeating dash spacing in meters
    const phase = (view.distanceM % cycleM) / cycleM; // Normalized scroll phase [0..1)
    ctx.fillStyle = PALETTE.CREAM; // Center lane dash color
    for (let i = 0; i < 6; i += 1) {
        const t = (i + phase) / 6; // Normalized depth [0..1]
        const p = t * t; // Perspective foreshortening curve
        const y = horizonY + p * (bottomY - horizonY); // Screen Y
        const cx = vanishX + (640 - vanishX) * p; // Centerline X
        const dw = 3 + p * 8; // Dash width
        const dh = 4 + p * 26; // Dash height
        ctx.fillRect(cx - dw * 0.5, y, dw, dh); // Draw lane dash
    }
    // Scroll two roadside placeholders every 140 m
    const signCycle = 140; // Distance between roadside markers in meters
    const sPhase = (view.distanceM % signCycle) / signCycle; // Normalized sign depth [0..1)
    const sp = sPhase * sPhase; // Perspective scale factor
    if (sp > 0.06) {
        const sy = horizonY + sp * (bottomY - horizonY - 20); // Vertical screen coordinate
        const sx = vanishX + (640 - vanishX) * sp + (75 + sp * 410); // Right roadside X offset
        view.assets.drawAsset(ctx, 'roadSign', sx, sy, view.elapsedS, {
            w: 22 + sp * 68, h: 14 + sp * 42, showLabel: sp > 0.45 // Show label when close
        });
    }
}

/**
 * Draws the vector mini-map in the top-right corner with path trail, r, rx, ry, |r|, theta, and v.
 * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
 * @param {Object} mapData - { route, carX, carY, trailPoints, velComp, speedMps }.
 */
function drawVectorMiniMap(ctx, mapData) {
    const box = { x: 910, y: 18, w: 350, h: 270 }; // Mini-map panel bounds
    ctx.fillStyle = 'rgba(57, 39, 38, 0.94)'; // Dark Brown panel fill
    ctx.strokeStyle = PALETTE.GOLD; // Gold frame
    ctx.lineWidth = 2; // Frame width
    ctx.fillRect(box.x, box.y, box.w, box.h); // Fill mini-map backdrop
    ctx.strokeRect(box.x, box.y, box.w, box.h); // Frame border
    // Map world meters x in [-100..1450], y in [-100..700] cleanly to panel coordinates
    const mapPt = (wx, wy) => ({
        x: box.x + 28 + ((wx + 100) / 1550) * (box.w - 56), // World East -> screen X
        y: box.y + 190 - ((wy + 100) / 800) * 160 // World North -> screen Y (upwards)
    });
    // Draw planned multi-leg dashed route from A to B
    ctx.save(); // Save dashed line state
    ctx.setLineDash([5, 4]); // Dashed route guide
    ctx.strokeStyle = PALETTE.BROWN; // Subtle guide path
    ctx.lineWidth = 2; // Guide width
    ctx.beginPath(); // Start route polyline
    const pA = mapPt(0, 0); // Start A (HOME)
    ctx.moveTo(pA.x, pA.y); // Anchor at Home A
    mapData.route.legs.forEach((leg) => {
        const pt = mapPt(leg.endX, leg.endY); // Leg endpoint
        ctx.lineTo(pt.x, pt.y); // Connect route leg
    });
    ctx.stroke(); // Draw planned route
    ctx.restore(); // Restore solid lines
    // Draw driven distance trail in Amber
    if (mapData.trailPoints.length > 1) {
        ctx.strokeStyle = PALETTE.AMBER; // Distance trail color
        ctx.lineWidth = 3; // Trail thickness
        ctx.beginPath(); // Start trail
        mapData.trailPoints.forEach((pt, idx) => {
            const sp = mapPt(pt.x, pt.y); // Map world trail point
            if (idx === 0) { ctx.moveTo(sp.x, sp.y); } else { ctx.lineTo(sp.x, sp.y); } // Connect trail
        });
        ctx.stroke(); // Draw path trail
    }
    const pCar = mapPt(mapData.carX, mapData.carY); // Current car point
    const pCorner = mapPt(mapData.carX, 0); // Right-triangle corner (rx, 0)
    const pB = mapPt(mapData.route.totalDisplacement.x, mapData.route.totalDisplacement.y); // School B
    // Draw x- and y-component arrows (rx, ry) and resultant position vector r from A to car
    drawArrow(ctx, pA.x, pA.y, pCorner.x, pCorner.y, PALETTE.CREAM, 2); // rx component arrow
    drawArrow(ctx, pCorner.x, pCorner.y, pCar.x, pCar.y, PALETTE.CREAM, 2); // ry component arrow
    drawArrow(ctx, pA.x, pA.y, pCar.x, pCar.y, PALETTE.GOLD, 3); // Resultant displacement arrow r
    // Draw A and B markers
    ctx.fillStyle = PALETTE.GOLD; // Marker text color
    ctx.font = '700 12px system-ui, sans-serif'; // Marker font
    ctx.textAlign = 'center'; // Center label
    ctx.fillText('A', pA.x - 10, pA.y + 4); // Home A label
    ctx.fillText('B', pB.x + 10, pB.y + 4); // School B label
    // Draw live vector numeric readouts in lower section of mini-map
    const rMag = vectorMagnitude(mapData.carX, mapData.carY); // |r| in meters
    const rDeg = vectorAngleDeg(mapData.carX, mapData.carY); // theta in degrees
    ctx.textAlign = 'left'; // Left-align numeric lines
    ctx.fillStyle = PALETTE.CREAM; // High-contrast Cream text on Dark Brown
    ctx.fillText(`r = (${mapData.carX.toFixed(0)}, ${mapData.carY.toFixed(0)}) m | |r| = ${rMag.toFixed(1)} m`, box.x + 12, box.y + 216);
    ctx.fillText(`θ = ${rDeg.toFixed(1)}° | v = (${mapData.velComp.vx.toFixed(1)}, ${mapData.velComp.vy.toFixed(1)}) m/s`, box.x + 12, box.y + 236);
    ctx.fillStyle = PALETTE.GOLD; // Highlight velocity speed
    ctx.fillText(`|v| = ${mapData.speedMps.toFixed(1)} m/s (${mpsToKmh(mapData.speedMps).toFixed(1)} km/h)`, box.x + 12, box.y + 256);
}

/**
 * Draws the bottom windshield dashboard: rotating steering wheel with hands, speedometer, odometer, and gears.
 * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
 * @param {Object} dash - { steerAngle, speedMps, distanceM, remainingM, gearMode, speedGear }.
 */
function drawDashboard(ctx, dash) {
    // Draw main dashboard console
    ctx.fillStyle = PALETTE.BROWN; // Dashboard surface
    ctx.strokeStyle = PALETTE.GOLD; // Top trim border
    ctx.lineWidth = 3; // Trim thickness
    ctx.fillRect(0, 468, CANVAS.LOGICAL_WIDTH_PX, 252); // Dashboard panel
    ctx.strokeRect(0, 468, CANVAS.LOGICAL_WIDTH_PX, 252); // Dashboard frame
    // Draw steering wheel with animated player hands at left-center
    drawSteeringWheelWithHands(ctx, 310, 600, dash.steerAngle);
    // Draw analog + digital Speedometer in center
    drawSpeedometer(ctx, 610, 588, mpsToKmh(dash.speedMps), dash.distanceM, dash.remainingM);
    // Draw interactive P/D & 1/2/3 Gear Panel on right
    drawGearConsole(ctx, dash.gearMode, dash.speedGear);
}

/**
 * Draws the steering wheel and two gripping hands rotated by steerAngle.
 * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
 * @param {number} cx - Wheel center X.
 * @param {number} cy - Wheel center Y.
 * @param {number} steerAngle - Steering rotation angle in radians.
 */
function drawSteeringWheelWithHands(ctx, cx, cy, steerAngle) {
    ctx.save(); // Isolate wheel rotation
    ctx.translate(cx, cy); // Move to steering hub
    ctx.rotate(steerAngle); // Rotate wheel and hands together
    const r = 96; // Steering wheel outer radius
    ctx.strokeStyle = PALETTE.DARK_BROWN; // Dark steering rim
    ctx.lineWidth = 18; // Thick ergonomic wheel rim
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); // Wheel rim
    ctx.strokeStyle = PALETTE.GOLD; // Inner spoke trim
    ctx.lineWidth = 8; // Spoke thickness
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, 0); ctx.lineTo(0, r); ctx.stroke(); // Spokes
    ctx.fillStyle = PALETTE.DARK_BROWN; // Center horn pad
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); // Hub pad
    // Draw left & right hands gripping 9 and 3 o'clock positions
    ctx.fillStyle = PALETTE.CREAM; // Hand fill
    ctx.strokeStyle = PALETTE.DARK_BROWN; // Hand outline
    ctx.lineWidth = 2; // Outline width
    [-r, r].forEach((hx) => {
        ctx.beginPath(); // Start hand oval
        ctx.ellipse(hx, 0, 16, 22, 0, 0, Math.PI * 2); // Gripping hand shape
        ctx.fill(); // Fill hand
        ctx.stroke(); // Stroke hand
    });
    ctx.restore(); // Restore transform
}

/**
 * Draws the speedometer gauge (km/h) and odometer (distance m) readout.
 * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
 * @param {number} cx - Gauge center X.
 * @param {number} cy - Gauge center Y.
 * @param {number} speedKmh - Current speed in km/h.
 * @param {number} distanceM - Total driven distance in meters.
 * @param {number} remainingM - Remaining distance to School B in meters.
 */
function drawSpeedometer(ctx, cx, cy, speedKmh, distanceM, remainingM) {
    ctx.fillStyle = PALETTE.DARK_BROWN; // Gauge dial background
    ctx.strokeStyle = PALETTE.AMBER; // Gauge rim
    ctx.lineWidth = 3; // Rim width
    ctx.beginPath(); ctx.arc(cx, cy, 86, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); // Speedometer dial
    const frac = clamp(speedKmh / 65, 0, 1); // Scale 0..65 km/h across gauge sweep
    const needleRad = -Math.PI * 0.8 + frac * Math.PI * 1.6; // Sweep angle
    ctx.strokeStyle = PALETTE.BURNT_ORANGE; // Needle color
    ctx.lineWidth = 4; // Needle width
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(needleRad) * 66, cy + Math.sin(needleRad) * 66); ctx.stroke();
    ctx.fillStyle = PALETTE.GOLD; // Digital speed readout
    ctx.font = '700 22px system-ui, sans-serif'; // Speed font
    ctx.textAlign = 'center'; // Center text
    ctx.fillText(`${speedKmh.toFixed(1)} km/h`, cx, cy + 44); // Speed readout
    // Odometer readout box beneath speed
    ctx.fillStyle = PALETTE.DARK_BROWN; // Odometer pill
    ctx.fillRect(cx - 115, 682, 230, 28); // Odometer box
    ctx.fillStyle = PALETTE.CREAM; // Odometer text
    ctx.font = '700 14px system-ui, sans-serif'; // Odometer font
    ctx.fillText(`ODO: ${distanceM.toFixed(0)} m | To B: ${Math.max(0, remainingM).toFixed(0)} m`, cx, 701);
}

/**
 * Draws the interactive P/D and 1/2/3 gear console boxes on the dashboard.
 * @param {CanvasRenderingContext2D} ctx - Active 2D canvas context.
 * @param {'P'|'D'} gearMode - Active transmission mode.
 * @param {1|2|3} speedGear - Active speed gear (1..3).
 */
function drawGearConsole(ctx, gearMode, speedGear) {
    ctx.fillStyle = PALETTE.DARK_BROWN; // Gear console housing
    ctx.strokeStyle = PALETTE.GOLD; // Console trim
    ctx.lineWidth = 2; // Trim width
    ctx.fillRect(764, 492, 376, 174); // Console box
    ctx.strokeRect(764, 492, 376, 174); // Console border
    ctx.fillStyle = PALETTE.CREAM; // Header text
    ctx.font = '700 14px system-ui, sans-serif'; // Header font
    ctx.textAlign = 'left'; // Left align
    ctx.fillText('GEAR PANEL (D/P, 1/2/3 or tap/swipe)', 782, 516); // Gear instructions
    GEAR_HITBOXES.forEach((box) => {
        const isActive = box.id === gearMode || box.id === String(speedGear); // Check active selection
        ctx.fillStyle = isActive ? PALETTE.GOLD : PALETTE.BROWN; // Gold highlight when active
        ctx.strokeStyle = PALETTE.CREAM; // Crisp button edge
        ctx.fillRect(box.x, box.y, box.w, box.h); // Gear button fill
        ctx.strokeRect(box.x, box.y, box.w, box.h); // Gear button border
        ctx.fillStyle = isActive ? PALETTE.DARK_BROWN : PALETTE.CREAM; // High-contrast text
        ctx.font = '700 20px system-ui, sans-serif'; // Key label font
        ctx.textAlign = 'center'; // Center label
        ctx.textBaseline = 'middle'; // Vertical center
        ctx.fillText(box.id, box.x + box.w * 0.5, box.y + box.h * 0.5); // Render P/D/1/2/3
    });
    const capKmh = LEVEL2.GEAR_TOP_SPEED_KMH[speedGear]; // Active gear speed limit
    ctx.fillStyle = PALETTE.AMBER; // Info text color
    ctx.font = '600 14px system-ui, sans-serif'; // Caption font
    ctx.textAlign = 'left'; // Left align
    ctx.textBaseline = 'alphabetic'; // Reset baseline
    ctx.fillText(`Gear ${speedGear} cap: ${capKmh} km/h | F: Throttle | J: Brake`, 782, 622); // Control hint
    ctx.fillStyle = PALETTE.CREAM; // Status hint
    ctx.fillText('Corner speed limit: 20 km/h | Park (P) within 10 m of B', 782, 646); // Goal hint
}

/**
 * Creates the Level 2 ("Shift" — Vectors) controller implementing the standard interface.
 * @returns {Object} Level interface { init, start, update, render, handleAction, getResult, destroy }.
 */
export function createLevel2() {
    let ctxRef = null; // Shared engine context
    let route = buildRouteGeometry(); // Precomputed 4-leg vector route
    let elapsedS = 0; // Active driving clock in seconds
    let active = false; // Whether driving physics updates run
    let gearMode = 'P'; // Transmission starts in Park ('P' | 'D')
    let speedGear = 1; // Selected speed gear (1 | 2 | 3)
    let speedMps = 0; // Forward speed in m/s
    let distanceM = 0; // Scalar distance traveled along route in meters
    let throttleHeld = false; // Throttle state (F or right touch hold)
    let brakeHeld = false; // Brake state (J or left touch hold)
    let steerAngle = 0; // Animated steering wheel rotation angle in radians
    let trailPoints = [{ x: 0, y: 0 }]; // Recorded path trail coordinates (m)
    let speedingInTurnS = 0; // Accumulated seconds spent > 20 km/h in turn zones
    let harshBrakeCount = 0; // Harsh brake slams right near finish
    let harshBrakeCooldownS = 0; // Cooldown between harsh-brake detections
    let turnWarning = ''; // Current corner warning text
    let lessonSubmitted = false; // Whether end-of-run quiz completed
    let quizCorrectCount = 0; // Correct answers on post-run 2-question quiz
    let gearSwipeStart = null; // Pointer origin when touching inside the gear console
    let finishMode = 'none'; // 'none' | 'lesson' | 'overshot'

    /** Initializes Level 2 driving state and canvas gear-console pointer handlers. */
    function init(context) {
        ctxRef = context; // Save shared context
        route = buildRouteGeometry(); // Rebuild route geometry
        elapsedS = 0; // Reset drive clock
        active = false; // Wait for start()
        gearMode = 'P'; // Start safely in Park
        speedGear = 1; // Start in Gear 1
        speedMps = 0; // Start stationary
        distanceM = 0; // Start at Home A (0 m)
        throttleHeld = false; // Reset throttle
        brakeHeld = false; // Reset brake
        steerAngle = 0; // Straight steering wheel
        trailPoints = [{ x: 0, y: 0 }]; // Anchor trail at Home A
        speedingInTurnS = 0; // Reset turn penalty timer
        harshBrakeCount = 0; // Reset harsh brake tally
        harshBrakeCooldownS = 0; // Reset cooldown
        turnWarning = ''; // Clear warning
        lessonSubmitted = false; // Reset quiz flag
        quizCorrectCount = 0; // Reset quiz score
        finishMode = 'none'; // Active driving mode
        ctxRef.renderer.canvas.addEventListener('pointerdown', onGearPointerDown); // Gear touch handler
        window.addEventListener('pointerup', onGearPointerUp); // Gear swipe release
    }

    /** Begins active Level 2 driving updates. */
    function start() {
        active = true; // Enable physics steps
        updateHud(); // Initialize HUD text
    }

    /** Steps car kinematics, waypoint turns, turn-speed checks, and finish conditions by dt. */
    function update(dt) {
        if (!active || finishMode !== 'none') { return; } // Pause physics during dialogue or end lesson
        elapsedS += dt; // Advance driving clock
        harshBrakeCooldownS = Math.max(0, harshBrakeCooldownS - dt); // Tick down harsh-brake cooldown
        stepKinematics(dt); // Update speedMps and distanceM via physics.js
        const pose = computePoseAtDistance(distanceM); // Resolve current leg, (x, y), and turn warning
        updateTrail(pose.x, pose.y); // Append trail vertex if moved >= 15 m
        if (pose.inTurnZone && mpsToKmh(speedMps) > LEVEL2.TURN_SPEED_LIMIT_KMH) {
            speedingInTurnS += dt; // Penalize corner speeding
        }
        const remainingM = route.totalDistanceM - distanceM; // Distance left to School B
        if (remainingM < -LEVEL2.OVERSHOOT_FAIL_M) {
            triggerOvershootFail(); // Fail if driven > 25 m past School B
            return; // Stop further ticks
        }
        updateHud(); // Refresh live HUD readouts
    }

    /** Integrates longitudinal speed and distance using pure kinematics functions. */
    function stepKinematics(dt) {
        if (gearMode === 'P') {
            speedMps = 0; // Car cannot move in Park
            return; // Exit early
        }
        const capMps = kmhToMps(LEVEL2.GEAR_TOP_SPEED_KMH[speedGear]); // Selected gear top speed in m/s
        let accel = -LEVEL2.COAST_DRAG_DECEL_MPS2; // Default coast drag deceleration
        if (brakeHeld) {
            accel = -LEVEL2.BRAKE_DECEL_MPS2; // Active braking deceleration (6 m/s^2)
            if (route.totalDistanceM - distanceM < 60 && speedMps > LEVEL2.HARSH_BRAKE_SPEED_MPS && harshBrakeCooldownS <= 0) {
                harshBrakeCount += 1; // Record abrupt late brake slam
                harshBrakeCooldownS = 1.5; // Prevent multiple counts for one brake press
            }
        } else if (throttleHeld) {
            if (speedMps < capMps) {
                // Accelerate toward gear cap
                accel = LEVEL2.GEAR_ACCEL_MPS2[speedGear];
            } else {
                // Hold steady at the exact top speed of the gear
                accel = 0;
                speedMps = capMps;
            }
        }
        let nextSpeed = kinematicSpeed(speedMps, accel, dt); // Compute v = v0 + a*t
        if (throttleHeld && speedMps <= capMps) {
            nextSpeed = Math.min(nextSpeed, capMps); // Never exceed selected gear top speed
        } else if (throttleHeld && speedMps > capMps && nextSpeed < capMps) {
            nextSpeed = capMps; // Settle smoothly onto lower gear cap after downshift
        }
        nextSpeed = Math.max(0, nextSpeed); // Prevent reversing from braking
        let deltaM = kinematicPosition(0, speedMps, accel, dt); // Compute dx = v0*t + 0.5*a*t^2
        if (nextSpeed === 0 && speedMps > 0 && accel < 0) {
            const tStop = Math.min(dt, speedMps / Math.abs(accel)); // Exact stopping time within dt
            deltaM = kinematicPosition(0, speedMps, accel, tStop); // Exact distance before stopping
        }
        if (nextSpeed === 0 && !throttleHeld) {
            deltaM = 0; // Ensure stopped vehicle does not creep
        }
        distanceM += Math.max(0, deltaM); // Advance odometer
        speedMps = nextSpeed <= LEVEL2.STOP_SPEED_EPSILON_MPS && !throttleHeld ? 0 : nextSpeed; // Snap near-zero
    }

    /** Computes current (x, y) coordinates, heading, steering wheel angle, and turn zone warnings. */
    function computePoseAtDistance(distM) {
        const clampedD = clamp(distM, 0, route.totalDistanceM); // Clamp along planned path
        const activeLeg = route.legs.find((l) => clampedD <= l.endDistM) || route.legs[route.legs.length - 1];
        const intoLegM = clampedD - activeLeg.startDistM; // Distance traveled on current leg
        const comp = velocityComponents(intoLegM, activeLeg.angleRad); // Current leg offset
        const x = activeLeg.startX + comp.vx; // World East coordinate (m)
        const y = activeLeg.startY + comp.vy; // World North coordinate (m)
        const distToEndOfLeg = activeLeg.endDistM - clampedD; // Remaining meters in leg
        const hasNextTurn = activeLeg.index < route.legs.length - 1; // Legs 0..2 turn into next leg
        const inTurnZone = hasNextTurn && distToEndOfLeg <= LEVEL2.TURN_ZONE_WINDOW_M; // Approaching corner
        let targetSteer = 0; // Neutral wheel angle
        if (inTurnZone) {
            const nextLeg = route.legs[activeLeg.index + 1]; // Upcoming leg
            targetSteer = nextLeg.angleDeg > activeLeg.angleDeg ? -0.55 : 0.55; // Smooth turn anticipation
        }
        steerAngle += (targetSteer - steerAngle) * 0.12; // Ease steering wheel rotation smoothly
        turnWarning = inTurnZone && mpsToKmh(speedMps) > LEVEL2.TURN_SPEED_LIMIT_KMH
            ? `TURN AHEAD — Slow below ${LEVEL2.TURN_SPEED_LIMIT_KMH} km/h!` : '';
        return { x, y, angleRad: activeLeg.angleRad, inTurnZone }; // Return pose bundle
    }

    /** Appends (x, y) to the mini-map trail when separated from previous point by >= 15 m. */
    function updateTrail(x, y) {
        const last = trailPoints[trailPoints.length - 1]; // Latest recorded trail coordinate
        if (vectorMagnitude(x - last.x, y - last.y) >= 15) {
            trailPoints.push({ x, y }); // Record path sample
        }
    }

    /** Renders the windshield POV, roadside props, School gate, dashboard, and vector mini-map. */
    function render(ctx) {
        const pose = computePoseAtDistance(distanceM); // Current world pose
        const velComp = velocityComponents(speedMps, pose.angleRad); // Live velocity components (vx, vy)
        const remainingM = route.totalDistanceM - distanceM; // Distance remaining to School B
        drawWindshieldScene(ctx, {
            distanceM, remainingM, steerAngle, turnWarning, assets: ctxRef.assets, elapsedS // POV scene
        });
        drawVectorMiniMap(ctx, {
            route, carX: pose.x, carY: pose.y, trailPoints, velComp, speedMps // Vector mini-map
        });
        drawDashboard(ctx, {
            steerAngle, speedMps, distanceM, remainingM, gearMode, speedGear // Dashboard gauges & gears
        });
    }

    /** Handles abstract actions from InputManager (D, P, 1-3, F, J, touch swipes/holds). */
    function handleAction(action) {
        if (finishMode !== 'none') { return; } // Ignore driving keys while lesson card is open
        if (action.type === 'shiftDrive' && action.active) {
            gearMode = 'D'; // Shift into Drive
        } else if (action.type === 'shiftPark' && action.active) {
            gearMode = 'P'; // Shift into Park
            throttleHeld = false; // Release throttle in Park
            checkArrivalPark(); // Check if parked within 10 m of School B
        } else if (action.type === 'selectGear1' && action.active) {
            speedGear = 1; // Select Gear 1 (20 km/h)
        } else if (action.type === 'selectGear2' && action.active) {
            speedGear = 2; // Select Gear 2 (40 km/h)
        } else if (action.type === 'selectGear3' && action.active) {
            speedGear = 3; // Select Gear 3 (60 km/h)
        } else if (action.type === 'gearUp' && action.active) {
            speedGear = clamp(speedGear + 1, 1, 3); // Shift up one gear
        } else if (action.type === 'gearDown' && action.active) {
            speedGear = clamp(speedGear - 1, 1, 3); // Shift down one gear
        } else if (action.type === 'throttle') {
            throttleHeld = action.active; // Hold/release throttle
        } else if (action.type === 'brake') {
            brakeHeld = action.active; // Hold/release brake
        }
        updateHud(); // Reflect gear changes immediately
    }

    /** Checks if shifting to Park succeeded at School B (within 10 m and stationary). */
    function checkArrivalPark() {
        const remainingM = Math.abs(route.totalDistanceM - distanceM); // Error from School B
        if (speedMps > LEVEL2.STOP_SPEED_EPSILON_MPS) {
            ctxRef.ui.showToast('Brake to a complete stop before shifting to Park!'); // Must be stopped
            return; // Wait for full stop
        }
        if (remainingM <= LEVEL2.STOP_ZONE_RADIUS_M) {
            finishMode = 'lesson'; // Open comparison table + 2-question quiz
            active = false; // Freeze simulation clock
            renderComparisonLesson(); // Display DOM lesson overlay
        } else {
            ctxRef.ui.showToast(`Parked ${remainingM.toFixed(0)} m from School B — drive within 10 m!`);
        }
    }

    /** Handles overshooting more than 25 m past School B by presenting Retry result. */
    function triggerOvershootFail() {
        finishMode = 'overshot'; // Mark failed run
        active = false; // Freeze clock
        ctxRef.onComplete({
            rawScore: 20, // Below 50 triggers Retry on Result Card
            formulas: [
                `Distance Driven: ${distanceM.toFixed(1)} m (Route length: ${route.totalDistanceM} m)`
            ],
            summary: 'You overshot School (B) by more than 25 m! Brake earlier before the 10 m stop zone.'
        });
    }

    /** Intercepts pointerdown on the canvas gear console for direct tap/swipe gear shifting. */
    function onGearPointerDown(event) {
        const pt = ctxRef.renderer.clientToLogical(event.clientX, event.clientY); // Convert to logical coords
        if (pt.x >= 764 && pt.x <= 1140 && pt.y >= 492 && pt.y <= 666) {
            gearSwipeStart = { x: pt.x, y: pt.y }; // Record start inside gear console
            throttleHeld = false; // Prevent accidental throttle while tapping gear panel
            brakeHeld = false; // Prevent accidental brake while tapping gear panel
        }
    }

    /** Processes tap on the canvas gear console buttons (swipes are handled by InputManager). */
    function onGearPointerUp(event) {
        if (!gearSwipeStart) { return; } // Ignore releases outside gear console
        const pt = ctxRef.renderer.clientToLogical(event.clientX, event.clientY); // End logical point
        const dx = pt.x - gearSwipeStart.x; // Horizontal swipe delta
        const dy = pt.y - gearSwipeStart.y; // Vertical swipe delta
        gearSwipeStart = null; // Clear drag tracking
        if (Math.hypot(dx, dy) > 22) {
            return; // Swipes are dispatched once by InputManager
        }
        const hit = GEAR_HITBOXES.find((b) => pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h);
        if (hit) {
            handleAction({ type: hit.action, active: true }); // Trigger tapped gear button
        }
    }

    /** Updates top HUD bar with gear, speed, distance, and remaining meters. */
    function updateHud() {
        const remainingM = Math.max(0, route.totalDistanceM - distanceM); // Distance left to B
        ctxRef.ui.updateHud({
            timeS: elapsedS,
            readouts: `Gear: ${gearMode}${gearMode === 'D' ? speedGear : ''} | ${mpsToKmh(speedMps).toFixed(1)} km/h | To B: ${remainingM.toFixed(0)} m`
        });
    }

    /** Renders the end-of-run Distance vs. Displacement table, explanation, and 2-question quiz. */
    function renderComparisonLesson() {
        const distM = route.totalDistanceM; // Total route distance (2200 m)
        const r = route.totalDisplacement; // Net displacement (1300, 300) m
        const rMag = vectorMagnitude(r.x, r.y); // |R| ≈ 1334.2 m
        const rDeg = vectorAngleDeg(r.x, r.y); // theta ≈ 13.0 deg N of E
        const avgSpd = averageSpeed(distM, elapsedS); // Distance / time (m/s)
        const avgVel = averageVelocity(r.x, r.y, elapsedS); // Displacement / time (m/s)
        ctxRef.domLayer.innerHTML = `
            <div class="l2-lesson-overlay">
                <div class="l2-lesson-card panel-cream">
                    <h2>Arrived at School (B)! Distance vs. Displacement</h2>
                    <table class="l2-table">
                        <thead><tr><th>Quantity</th><th>Formula</th><th>Your Run</th></tr></thead>
                        <tbody>
                            <tr><td>Distance</td><td>Σ |leg|</td><td>${distM.toFixed(0)} m</td></tr>
                            <tr><td>Displacement</td><td>R = Σ vectors → √(Rx² + Ry²)</td><td>(${r.x}, ${r.y}) m → ${rMag.toFixed(1)} m at ${rDeg.toFixed(1)}° N of E</td></tr>
                            <tr><td>Average Speed</td><td>distance / time</td><td>${avgSpd.toFixed(2)} m/s (${mpsToKmh(avgSpd).toFixed(1)} km/h)</td></tr>
                            <tr><td>Average Velocity</td><td>displacement / time</td><td>${avgVel.magnitude.toFixed(2)} m/s at ${avgVel.angleDeg.toFixed(1)}° N of E</td></tr>
                        </tbody>
                    </table>
                    <p><strong>Why do they differ?</strong> Distance adds every meter driven along turns, whereas displacement measures only the straight-line vector from HOME (A) to SCHOOL (B). Because displacement is shorter than total distance, average velocity magnitude is smaller than average speed.</p>
                    <form id="l2-quiz-form" class="l1-field" novalidate>
                        <label for="l2-q1">1) Net displacement magnitude |R| in meters (√(1300² + 300²)):</label>
                        <input id="l2-q1" type="number" step="0.1" required aria-label="Displacement magnitude in meters">
                        <label for="l2-q2">2) Your average speed in m/s (${distM} m ÷ ${elapsedS.toFixed(1)} s):</label>
                        <input id="l2-q2" type="number" step="0.01" required aria-label="Average speed in meters per second">
                        <div id="l2-quiz-sol" hidden class="l1-conversion-box"></div>
                        <button id="l2-quiz-btn" type="submit" class="btn btn-primary">Check Quiz &amp; Finish</button>
                    </form>
                </div>
            </div>`;
        bindLessonForm(rMag, avgSpd); // Attach quiz grading handler
    }

    /** Grades the 2-question run quiz (±1% tolerance) and transitions to the Result Card. */
    function bindLessonForm(expectedMag, expectedAvgSpeed) {
        const form = document.getElementById('l2-quiz-form'); // Quiz form element
        form.addEventListener('submit', (e) => {
            e.preventDefault(); // Prevent page reload
            if (lessonSubmitted) {
                ctxRef.onComplete(getResult()); // Advance to official Level 2 Result Card
                return; // Done
            }
            const a1 = Number(document.getElementById('l2-q1').value); // Player displacement answer
            const a2 = Number(document.getElementById('l2-q2').value); // Player avg speed answer
            const ok1 = isWithinTolerance(a1, expectedMag); // Check ±1% tolerance
            const ok2 = isWithinTolerance(a2, expectedAvgSpeed); // Check ±1% tolerance
            quizCorrectCount = (ok1 ? 1 : 0) + (ok2 ? 1 : 0); // Count correct answers (0..2)
            lessonSubmitted = true; // Mark graded
            const sol = document.getElementById('l2-quiz-sol'); // Solution banner
            sol.textContent = `Q1: ${ok1 ? '✓' : '✗'} ${expectedMag.toFixed(1)} m | Q2: ${ok2 ? '✓' : '✗'} ${expectedAvgSpeed.toFixed(2)} m/s`;
            sol.hidden = false; // Show worked solutions
            document.getElementById('l2-quiz-btn').textContent = 'View Level 2 Results'; // Update CTA label
        });
    }

    /** Computes Level 2 score breakdown and plugged-in physics formulas. */
    function getResult() {
        if (finishMode === 'overshot') {
            return { rawScore: 20, formulas: [], summary: 'Overshot School (B).' }; // Overshoot failure result
        }

        // --- FIXED SCORING MATH ---
        // Arrival precision: 30 pts max. Full points if parked within 10m, scaling down to 0 at 20m.
        const errM = Math.abs(route.totalDistanceM - distanceM);
        const arrivalPts = LEVEL2.SCORE_ARRIVAL_MAX * clamp(1 - (errM / (LEVEL2.STOP_ZONE_RADIUS_M * 2)), 0, 1);

        // Turn compliance: 25 pts max. Deduct for speeding, but don't subtract if they drove clean.
        const turnPts = Math.max(0, LEVEL2.SCORE_TURN_MAX - speedingInTurnS * LEVEL2.TURN_PENALTY_PER_SEC);

        // Time: 15 pts max. 100% points if under 175s. Scales down to 0 at 320s.
        const timeFrac = clamp((LEVEL2.MIN_TIME_SCORE_FLOOR_S - elapsedS) / (LEVEL2.MIN_TIME_SCORE_FLOOR_S - LEVEL2.IDEAL_TIME_S), 0, 1);
        const timePts = LEVEL2.SCORE_TIME_MAX * timeFrac;

        // Quiz: 10 pts max.
        const quizPts = (quizCorrectCount / LEVEL2.QUIZ_QUESTION_COUNT) * LEVEL2.SCORE_QUIZ_MAX;

        // Brake: 20 pts max.
        const brakePts = Math.max(0, LEVEL2.SCORE_BRAKE_MAX - harshBrakeCount * LEVEL2.HARSH_BRAKE_PENALTY);

        const rawScore = Math.round(arrivalPts + turnPts + timePts + quizPts + brakePts); // Total out of 100

        const r = route.totalDisplacement; // Net displacement (1300, 300) m
        const rMag = vectorMagnitude(r.x, r.y); // Displacement magnitude (m)
        const rDeg = vectorAngleDeg(r.x, r.y); // Displacement angle (deg)
        const avgSpd = averageSpeed(route.totalDistanceM, elapsedS); // Average scalar speed (m/s)
        const avgVel = averageVelocity(r.x, r.y, elapsedS); // Average velocity vector

        return {
            rawScore, // Raw score before retry penalty
            formulas: [
                `Total Distance: 800 + 600 + 500 + 300 = ${route.totalDistanceM} m`,
                `Displacement R = (${r.x}, ${r.y}) m → |R| = √(1300² + 300²) = ${rMag.toFixed(1)} m at ${rDeg.toFixed(1)}° N of E`,
                `Average Speed: ${route.totalDistanceM} m ÷ ${elapsedS.toFixed(1)} s = ${avgSpd.toFixed(2)} m/s`,
                `Average Velocity: ${rMag.toFixed(1)} m ÷ ${elapsedS.toFixed(1)} s = ${avgVel.magnitude.toFixed(2)} m/s at ${avgVel.angleDeg.toFixed(1)}°`,
                `Arrival Precision: ${errM.toFixed(1)} m from B | Turn Speeding: ${speedingInTurnS.toFixed(1)} s`
            ],
            summary: `Parked ${errM.toFixed(1)} m from School (B) in ${elapsedS.toFixed(1)} s.`
        };
    }

    /** Cleans up Level 2 pointer listeners and DOM overlay. */
    function destroy() {
        active = false; // Halt physics updates
        if (ctxRef && ctxRef.renderer && ctxRef.renderer.canvas) {
            ctxRef.renderer.canvas.removeEventListener('pointerdown', onGearPointerDown); // Detach listener
        }
        window.removeEventListener('pointerup', onGearPointerUp); // Detach window pointerup
        if (ctxRef && ctxRef.domLayer) {
            ctxRef.domLayer.innerHTML = ''; // Clear comparison overlay
        }
    }

    return { init, start, update, render, handleAction, getResult, destroy }; // Export standard interface
}
