/**
 * @fileoverview Central configuration, color palette, canvas dimensions,
 * physics constants (SI units), scoring rules, and level metadata for PHYSESCS.
 */

/** Official color palette hex codes restricted to the project design system. */
export const PALETTE = Object.freeze({
    GOLD: '#DFBB24', // Highlights, key caps, success accents, titles on dark surfaces
    AMBER: '#D4872F', // Secondary buttons, accents, progress fills
    BURNT_ORANGE: '#C35B26', // Primary action buttons, warnings, danger accents
    BROWN: '#6A463B', // Panels, cards, scene mid-tones
    DARK_BROWN: '#392726', // Backgrounds, text on light surfaces
    CREAM: '#F0D8BF', // Text on dark surfaces, light panels, dialogue boxes
    WHITE: '#FFFFFF', // Accessibility high-contrast fallback when required
    BLACK: '#000000' // Accessibility high-contrast fallback when required
});

/** Logical canvas resolution and aspect ratio constants. */
export const CANVAS = Object.freeze({
    LOGICAL_WIDTH_PX: 1280, // Logical width of the 16:9 game canvas in pixels
    LOGICAL_HEIGHT_PX: 720, // Logical height of the 16:9 game canvas in pixels
    MIN_TAP_TARGET_PX: 44 // Minimum accessible touch target dimension in CSS pixels
});

/** Fixed-timestep simulation and rendering loop parameters. */
export const LOOP = Object.freeze({
    FIXED_DT_S: 1 / 120, // Fixed physics integration timestep in seconds (120 Hz)
    MAX_FRAME_DT_S: 0.05, // Maximum frame delta time clamp in seconds to prevent spiral of death
    MS_PER_SECOND: 1000 // Milliseconds per second conversion factor (1000 ms/s)
});

/** Universal physical constants and unit conversion factors in SI units. */
export const PHYSICS = Object.freeze({
    GRAVITY_MPS2: 9.81, // Standard Earth gravitational acceleration in meters per second squared (m/s^2)
    PX_PER_INCH: 7, // Level 1 ruler scale factor in logical pixels per inch (px/in)
    INCHES_PER_FOOT: 12, // Imperial length conversion factor (12 in/ft)
    CM_PER_INCH: 2.54, // Metric conversion factor in centimeters per inch (2.54 cm/in)
    M_PER_INCH: 0.0254, // SI conversion factor in meters per inch (0.0254 m/in)
    GRAMS_PER_KG: 1000, // Mass conversion factor in grams per kilogram (1000 g/kg)
    KMH_PER_MPS: 3.6, // Speed conversion factor from m/s to km/h (3.6 (km/h)/(m/s))
    DEG_PER_RAD: 180 / Math.PI, // Angle conversion factor in degrees per radian
    RAD_PER_DEG: Math.PI / 180, // Angle conversion factor in radians per degree
    DEFAULT_TOLERANCE_RATIO: 0.01 // Default +/-1% relative numerical tolerance (dimensionless)
});

/** Global scoring bounds, retry penalties, and star rating thresholds. */
export const SCORING = Object.freeze({
    MIN_SCORE: 0, // Minimum possible score for any level (points)
    MAX_SCORE: 100, // Maximum possible score for any level (points)
    RETRY_PENALTY_POINTS: 5, // Points deducted per retry attempt (points/attempt)
    STAR_3_THRESHOLD: 90, // Minimum score required to earn 3 stars (points)
    STAR_2_THRESHOLD: 70, // Minimum score required to earn 2 stars (points)
    STAR_1_THRESHOLD: 50, // Minimum score required to earn 1 star and pass (points)
    TOTAL_LEVELS: 3 // Retained playable levels: 1, 2, and 3
});

/** UI timing, storage, and layout constants. */
export const UI_CONFIG = Object.freeze({
    STORAGE_KEY: 'physescs_game_state_v1', // Browser localStorage key for persisted progress
    TYPEWRITER_CHARS_PER_SEC: 48, // Dialogue typewriter reveal rate in characters per second
    TOAST_DURATION_MS: 3200, // Default notification toast duration in milliseconds
    COARSE_POINTER_QUERY: '(pointer: coarse)', // Media query matching touch-primary screens
    REDUCED_MOTION_QUERY: '(prefers-reduced-motion: reduce)' // Media query matching reduced motion preference
});

/** Gallery layout constants for the placeholder debug viewer (?debug=placeholders). */
export const GALLERY_CONFIG = Object.freeze({
    COLUMNS: 5, // Number of columns in the placeholder gallery grid (5 cols x 3 rows = 15 slots)
    CELL_WIDTH_PX: 240, // Horizontal spacing per gallery card in logical pixels
    CELL_HEIGHT_PX: 195, // Vertical spacing per gallery card in logical pixels
    MARGIN_X_PX: 160, // Center X of the first column in logical pixels
    MARGIN_Y_PX: 150, // Center Y of the first row in logical pixels
    TITLE_Y_PX: 42 // Vertical baseline of the gallery banner text in logical pixels
});

/** Animation frequencies and amplitudes for the animated placeholder renderer. */
export const PLACEHOLDER_ANIM = Object.freeze({
    BOB_AMPLITUDE_PX: 6, // Vertical sine bob displacement in logical pixels
    BOB_FREQ_RAD_S: 3.2, // Vertical bob angular frequency in radians per second (rad/s)
    SPIN_FREQ_RAD_S: 1.6, // Rotation angular speed in radians per second (rad/s)
    PULSE_AMPLITUDE: 0.08, // Fractional scale oscillation amplitude (dimensionless)
    PULSE_FREQ_RAD_S: 3.8, // Pulse angular frequency in radians per second (rad/s)
    WALK_FREQ_RAD_S: 7.5, // Limb swing angular frequency in radians per second (rad/s)
    WALK_SWING_RAD: 0.45, // Maximum leg and arm swing angle in radians (rad)
    FLICKER_FREQ_RAD_S: 14.0, // Torch flame flicker angular frequency in radians per second (rad/s)
    FLICKER_SCALE_AMP: 0.14, // Torch flame height oscillation amplitude (dimensionless)
    WOBBLE_FREQ_RAD_S: 2.8, // Balance pole wobble frequency in radians per second (rad/s)
    WOBBLE_ANGLE_RAD: 0.16, // Maximum wobble angle in radians (rad)
    SHAKE_FREQ_RAD_S: 38.0, // Impact shake oscillation frequency in radians per second (rad/s)
    SHAKE_AMPLITUDE_PX: 4.5, // Impact shake horizontal displacement in logical pixels
    LABEL_FONT_PX: 13, // Placeholder text label font size in logical pixels
    CORNER_RADIUS_PX: 10 // Default rounded rectangle corner radius in logical pixels
});

/** Configuration, validation bounds, and scoring weights for Level 1 (Enter — Measurement). */
export const LEVEL1 = Object.freeze({
    NAME_REGEX: /^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/, // Letters with optional single space/hyphen/apostrophe between words
    NAME_MIN_LEN: 2, // Minimum valid character length for citizen name
    NAME_MAX_LEN: 30, // Maximum valid character length for citizen name
    AGE_MIN: 13, // Minimum valid citizen age in years
    AGE_MAX: 90, // Maximum valid citizen age in years
    HEIGHT_MIN_IN: 36, // Minimum calibrated height in inches (3 ft 0 in)
    HEIGHT_MAX_IN: 90, // Maximum calibrated height in inches (7 ft 6 in)
    HEIGHT_DEFAULT_IN: 60, // Default calibrated height in inches (5 ft 0 in = 420 px)
    RULER_MAX_FT: 7, // Top tick on the vertical ruler in feet (7 ft = 84 in = 588 px)
    RULER_GROUND_Y_PX: 668, // Ground baseline Y coordinate on the 720-px logical canvas
    RULER_X_PX: 790, // Vertical ruler X coordinate on the 1280-px logical canvas
    HERO_X_PX: 480, // Character standing center X coordinate on the logical canvas
    HEAD_HANDLE_RADIUS_PX: 18, // Interactive drag handle radius at top of head in logical pixels
    MASS_MIN_KG: 20, // Minimum valid self-calibrated mass in kilograms (kg)
    MASS_MAX_KG: 200, // Maximum valid self-calibrated mass in kilograms (kg)
    MAX_PAN_WEIGHTS: 15, // Maximum number of weights allowed simultaneously on the scale pan
    WEIGHT_DENOMINATIONS_G: Object.freeze([20000, 10000, 5000, 1000, 100, 50, 10]), // Available weights in integer grams (g)
    CRATE_MIN_CG: 50, // Minimum random mystery crate mass in centigrams (50 cg = 0.50 kg)
    CRATE_MAX_CG: 3500, // Maximum random mystery crate mass in centigrams (3500 cg = 35.00 kg)
    SCALE_NEEDLE_MAX_KG: 200, // Full-scale reading of the analog balance needle in kilograms (kg)
    SCALE_SPRING_RATE: 10, // Spring smoothing rate for needle animation in reciprocal seconds (1/s)
    SCORE_CRATE_MAX: 40, // Maximum score points awarded for mystery crate accuracy (points)
    SCORE_QUIZ_MAX: 40, // Maximum score points awarded across the 3 conversion questions (points)
    SCORE_EFFICIENCY_MAX: 20, // Maximum score points awarded for low resets/attempts (points)
    EFFICIENCY_PENALTY_PER_RESET: 2, // Points subtracted from efficiency per reset action (points)
    QUIZ_QUESTION_COUNT: 3 // Number of personalized conversion questions in Step 4
});

/** Configuration, gear specs, route vector legs, and scoring weights for Level 2 (Shift — Vectors). */
export const LEVEL2 = Object.freeze({
    GEAR_TOP_SPEED_KMH: Object.freeze({ 1: 20, 2: 40, 3: 60 }), // Maximum speed per gear in km/h
    GEAR_ACCEL_MPS2: Object.freeze({ 1: 2.0, 2: 1.5, 3: 1.0 }), // Forward acceleration per gear in m/s^2
    BRAKE_DECEL_MPS2: 6.0, // Braking deceleration in meters per second squared (m/s^2)
    COAST_DRAG_DECEL_MPS2: 1.2, // Natural rolling/aerodynamic drag deceleration when coasting (m/s^2)
    ENGINE_BRAKE_DECEL_MPS2: 2.8, // Gentle deceleration when downshifting below current speed (m/s^2)
    TURN_SPEED_LIMIT_KMH: 20, // Safe cornering speed limit near waypoints in km/h
    TURN_ZONE_WINDOW_M: 45, // Distance before waypoint where turn speed limit is enforced (m)
    STOP_SPEED_EPSILON_MPS: 0.25, // Speed threshold below which vehicle snaps to stationary 0 m/s
    STOP_ZONE_RADIUS_M: 10, // Maximum distance from School (B) to successfully park (m)
    OVERSHOOT_FAIL_M: 25, // Distance past School (B) that triggers an overshoot fail (m)
    HARSH_BRAKE_SPEED_MPS: 8.5, // Speed threshold near finish where slamming brakes counts as harsh
    IDEAL_TIME_S: 175, // Reference ideal route completion time in seconds (s)
    MIN_TIME_SCORE_FLOOR_S: 320, // Time at which time bonus reaches 0 points in seconds (s)
    TURN_PENALTY_PER_SEC: 4, // Turn-compliance points deducted per second spent speeding in turn zones
    HARSH_BRAKE_PENALTY: 5, // Smooth-braking points deducted per harsh braking event near stop
    QUIZ_QUESTION_COUNT: 2, // Number of post-run vector quiz questions
    SCORE_ARRIVAL_MAX: 30, // Maximum points for stopping precision at School B (points)
    SCORE_TURN_MAX: 25, // Maximum points for obeying the 20 km/h turn-speed limit (points)
    SCORE_TIME_MAX: 15, // Maximum points for completion time vs ideal time (points)
    SCORE_QUIZ_MAX: 10, // Maximum points for the 2-question post-run vector quiz (points)
    SCORE_BRAKE_MAX: 20, // Maximum points for smooth braking (points)
    ROUTE_LEGS: Object.freeze([
        { label: 'Leg 1: East', lengthM: 800, angleDeg: 0 }, // 800 m East (0 deg)
        { label: 'Leg 2: North', lengthM: 600, angleDeg: 90 }, // 600 m North (90 deg)
        { label: 'Leg 3: East', lengthM: 500, angleDeg: 0 }, // 500 m East (0 deg)
        { label: 'Leg 4: South', lengthM: 300, angleDeg: -90 } // 300 m South (-90 deg)
    ])
});

/** Level 3 ("Ctrl" — Tension Forces): tightrope balance constants. */
export const LEVEL3_PHYSICS = Object.freeze({
    GRAVITY_MPS2: 9.81,
    POLE_MASS_KG: 12,
    POLE_LENGTH_M: 6.0,
    WALKER_COG_HEIGHT_M: 1.0,
    WALKER_SPEED_MPS: 1.2,
    ROPE_SPAN_M: 30.0,
    ROPE_LENGTH_M: 32.0,
    ROPE_MAX_TENSION_N: 3000,
    ROPE_SOLVER_ITERATIONS: 60,
    PLAYER_TORQUE_NM: 310,
    DAMPING_NS: 2.5,
    DISTURBANCE_BASE_NM: 2.0,
    DISTURBANCE_WALK_SCALE: 1.8,
    FAIL_TILT_RAD: 40 * Math.PI / 180,
    SUCCESS_X_FRACTION: 0.95,
    SCENE_GROUND_Y_PX: 600,
    SCENE_LEFT_ANCHOR_X_PX: 100,
    SCENE_RIGHT_ANCHOR_X_PX: 1180,
    TILT_METER_RANGE_RAD: Math.PI / 4
});

/** Level 3 scoring splits (sum to 100). */
export const LEVEL3_SCORING = Object.freeze({
    DISTANCE_POINTS: 40,
    STABILITY_POINTS: 25,
    TENSION_POINTS: 20,
    TIME_POINTS: 15,
    IDEAL_TIME_S: 30,
    QUIZ_WEIGHT_IN_STABILITY: 0.3
});

/** Canonical metadata and dialogue copy for the retained levels. */
export const LEVEL_META = Object.freeze([
    {
        id: 1,
        keyLabel: 'Enter',
        topic: 'Measurement',
        title: 'Level 1: Enter — Citizen Calibration',
        requiresLandscape: false,
        dialogue: {
            story: 'Welcome to PHYSESCS! Before exploring the world, step onto the calibration pad to register your profile, height, and mass.',
            concept: 'Measurement turns physical properties into numbers with units: convert pixels to inches and feet, sum integer grams into kilograms, and compute weight W = m·g and BMI.',
            controlsDesktop: 'Use the form inputs, drag or click the ruler buttons, and drag weights onto the scale pan with your mouse.',
            controlsTouch: 'Tap form fields, drag the head handle or tap +/- buttons for height, and drag or tap weights onto the scale pan.'
        }
    },
    {
        id: 2,
        keyLabel: 'Shift',
        topic: 'Vectors',
        title: 'Level 2: Shift — Home to School',
        requiresLandscape: true,
        dialogue: {
            story: 'Shift into Drive and steer your car from HOME (A) to SCHOOL (B) along a multi-leg city route without speeding around corners.',
            concept: 'Distance sums every leg length you travel, while displacement R = Σ vectors points straight from start to finish with components Rx, Ry and heading θ = atan2(Ry, Rx).',
            controlsDesktop: 'Press D for Drive, P for Park, 1/2/3 to select gears, hold F to throttle, and hold J to brake.',
            controlsTouch: 'Swipe right on the gear display for Drive (left for Park), tap or swipe gears 1-3, hold right half to throttle, left half to brake.'
        }
    },
    {
        id: 3,
        keyLabel: 'Ctrl',
        topic: 'Tension Forces',
        title: 'Level 3: Ctrl — Tightrope Crossing',
        requiresLandscape: true,
        dialogue: {
            story: 'Carry a long balance pole across a deep gorge. Keep your tilt controlled so the rope sag and cable tensions stay safe.',
            concept: 'Your weight W = m·g creates rope sag s and asymmetric tensions T1 = W·cos(φ2)/sin(φ1+φ2) and T2 = W·cos(φ1)/sin(φ1+φ2).',
            controlsDesktop: 'Hold Up arrow to walk forward, and press F (lean left) or J (lean right) to counter sway.',
            controlsTouch: 'Hold the upper-middle zone to walk forward, and tap left/right zones or tilt your device to balance.'
        }
    }
]);