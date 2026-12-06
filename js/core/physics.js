/**
 * @fileoverview Pure physics calculation module for PHYSESCS.
 * All simulation and scoring formulas live here using SI units internally.
 * Level-specific formulas are added incrementally across Phases 1 to 5.
 */

import { PHYSICS } from '../constants.js';
/**
 * Checks whether a measured value lies within a relative tolerance of an expected value.
 * Formula: relative error = |measured - expected| / |expected| <= toleranceRatio (dimensionless).
 * @param {number} measured - Player or simulated value in matching units.
 * @param {number} expected - Exact analytical value in matching units.
 * @param {number} [toleranceRatio=PHYSICS.DEFAULT_TOLERANCE_RATIO] - Allowed fractional error (e.g. 0.01 for 1%).
 * @returns {boolean} True when measured value is within tolerance of expected.
 */
export function isWithinTolerance(measured, expected, toleranceRatio = PHYSICS.DEFAULT_TOLERANCE_RATIO) {
    // Reject non-finite numbers such as NaN or Infinity immediately
    if (!Number.isFinite(measured) || !Number.isFinite(expected) || !Number.isFinite(toleranceRatio)) {
        return false; // Invalid numeric inputs cannot pass tolerance verification
    }
    // Handle zero expected value by comparing absolute difference directly against tolerance
    if (expected === 0) {
        return Math.abs(measured) <= toleranceRatio; // Direct absolute tolerance check around zero
    }
    // Compute dimensionless relative error ratio: |measured - expected| / |expected|
    const relativeError = Math.abs(measured - expected) / Math.abs(expected);
    // Return true if the relative error does not exceed the allowed threshold
    return relativeError <= toleranceRatio;
}

/**
 * Computes gravitational weight force from mass in kilograms.
 * Formula: weight force equals mass times gravitational acceleration, W = m * g (N = kg * m/s^2).
 * @param {number} massKg - Object mass in kilograms (kg).
 * @param {number} [gravityMps2=PHYSICS.GRAVITY_MPS2] - Gravitational acceleration in m/s^2.
 * @returns {number} Weight force in newtons (N).
 */
export function weightForceN(massKg, gravityMps2 = PHYSICS.GRAVITY_MPS2) {
    // Multiply mass (kg) by gravitational acceleration (m/s^2) to obtain force in newtons (N)
    return massKg * gravityMps2;
}

/**
 * Clamps a numeric value between inclusive lower and upper bounds.
 * @param {number} value - Input number in arbitrary units.
 * @param {number} min - Minimum allowed bound in matching units.
 * @param {number} max - Maximum allowed bound in matching units.
 * @returns {number} Clamped value within [min, max].
 */
export function clamp(value, min, max) {
    // Return lower bound when value falls below minimum, upper bound above maximum, otherwise value
    return Math.min(max, Math.max(min, value));
}

/**
 * Converts logical pixel height into inches using the ruler scale factor.
 * Formula: length in inches equals pixels divided by scale factor, in = px / S_px (in = px / (px/in)).
 * @param {number} px - Height in logical canvas pixels (px).
 * @param {number} [pxPerInch=PHYSICS.PX_PER_INCH] - Ruler scale in logical pixels per inch (px/in).
 * @returns {number} Height in inches (in).
 */
export function pxToInches(px, pxPerInch = PHYSICS.PX_PER_INCH) {
    // Divide logical pixel count by pixels-per-inch scale to get inches
    return px / pxPerInch;
}

/**
 * Converts length in inches into logical canvas pixels.
 * Formula: pixels equals inches times scale factor, px = in * S_px (px = in * (px/in)).
 * @param {number} inches - Height in inches (in).
 * @param {number} [pxPerInch=PHYSICS.PX_PER_INCH] - Ruler scale in logical pixels per inch (px/in).
 * @returns {number} Height in logical canvas pixels (px).
 */
export function inchesToPx(inches, pxPerInch = PHYSICS.PX_PER_INCH) {
    // Multiply inches by pixels-per-inch scale to get logical pixels
    return inches * pxPerInch;
}

/**
 * Splits total inches into whole feet and remaining inches.
 * Formula: feet = floor(in / 12) and remaining inches = in mod 12 (1 ft = 12 in).
 * @param {number} totalInches - Total height in inches (in).
 * @returns {{feet: number, inches: number}} Whole feet (ft) and remaining inches (in).
 */
export function inchesToFeetInches(totalInches) {
    // Compute whole feet by flooring total inches divided by 12 inches per foot
    const feet = Math.floor(totalInches / PHYSICS.INCHES_PER_FOOT);
    // Compute remaining inches modulo 12, rounded cleanly to 1 decimal place
    const remInches = Math.round((totalInches - feet * PHYSICS.INCHES_PER_FOOT) * 10) / 10;
    // Handle boundary rounding case where 12.0 remainder rolls into an extra foot
    if (remInches >= PHYSICS.INCHES_PER_FOOT) {
        return { feet: feet + 1, inches: 0 }; // Carry 12 in into next whole foot
    }
    return { feet, inches: remInches }; // Return decomposed feet and inches
}

/**
 * Converts inches into centimeters.
 * Formula: length in centimeters equals inches times 2.54, L_cm = L_in * 2.54 (cm = in * cm/in).
 * @param {number} inches - Length in inches (in).
 * @returns {number} Length in centimeters (cm).
 */
export function inchesToCm(inches) {
    // Multiply inches by exact SI factor 2.54 cm/in
    return inches * PHYSICS.CM_PER_INCH;
}

/**
 * Converts inches into SI meters.
 * Formula: length in meters equals inches times 0.0254, L_m = L_in * 0.0254 (m = in * m/in).
 * @param {number} inches - Length in inches (in).
 * @returns {number} Length in meters (m).
 */
export function inchesToMeters(inches) {
    // Multiply inches by exact SI factor 0.0254 m/in
    return inches * PHYSICS.M_PER_INCH;
}

/**
 * Converts integer grams into kilograms without binary floating-point drift.
 * Formula: mass in kilograms equals integer grams divided by 1000, m_kg = m_g / 1000 (kg = g / (g/kg)).
 * @param {number} grams - Total mass summed in integer grams (g).
 * @returns {number} Mass in kilograms (kg).
 */
export function gramsToKg(grams) {
    // Round to nearest integer gram first, then divide by 1000 g/kg
    return Math.round(grams) / PHYSICS.GRAMS_PER_KG;
}

/**
 * Computes Body Mass Index (BMI) in SI units.
 * Formula: BMI equals mass divided by height squared, BMI = m / h^2 (kg/m^2).
 * @param {number} massKg - Body mass in kilograms (kg).
 * @param {number} heightM - Body height in meters (m).
 * @returns {number} Body Mass Index in kg/m^2 (returns 0 if heightM <= 0).
 */
export function bmi(massKg, heightM) {
    // Guard against division by zero or invalid non-positive height
    if (heightM <= 0) {
        return 0; // Safe fallback when height is invalid
    }
    // Divide mass (kg) by square of height (m^2)
    return massKg / (heightM * heightM);
}

/**
 * Classifies a numeric BMI value into standard clinical weight categories.
 * @param {number} bmiValue - Body Mass Index in kg/m^2.
 * @returns {'Underweight'|'Normal weight'|'Overweight'|'Obese'} Descriptive BMI category.
 */
export function bmiCategory(bmiValue) {
    if (bmiValue < 18.5) {
        return 'Underweight'; // Below 18.5 kg/m^2
    }
    if (bmiValue < 25) {
        return 'Normal weight'; // 18.5 to < 25 kg/m^2
    }
    if (bmiValue < 30) {
        return 'Overweight'; // 25 to < 30 kg/m^2
    }
    return 'Obese'; // 30 kg/m^2 and above
}

/**
 * Computes percentage error between a measured value and a known reference value.
 * Formula: percent error equals 100 times |measured - truth| divided by |truth|, E_% = 100 * |x - x_0| / |x_0| (%).
 * @param {number} measured - Player's measured value in matching units.
 * @param {number} truth - True reference value in matching units.
 * @returns {number} Non-negative percentage error (%).
 */
export function percentError(measured, truth) {
    // Avoid division by zero when truth is zero
    if (truth === 0) {
        return measured === 0 ? 0 : 100; // 0% if exact match, 100% otherwise
    }
    // Compute 100 * |measured - truth| / |truth|
    return 100 * (Math.abs(measured - truth) / Math.abs(truth));
}

/**
 * Computes a clamped 0-100 accuracy percentage from a measurement and true value.
 * Formula: accuracy = clamp(100 - 100 * |measured - truth| / |truth|, 0, 100) (%).
 * @param {number} measured - Measured quantity in matching units.
 * @param {number} truth - True quantity in matching units.
 * @returns {number} Accuracy score in [0, 100] (%).
 */
export function accuracyScore(measured, truth) {
    // Subtract percent error from 100% and clamp within [0, 100]
    return clamp(100 - percentError(measured, truth), 0, 100);
}

/**
 * Converts speed from kilometers per hour (km/h) to SI meters per second (m/s).
 * Formula: speed in m/s equals speed in km/h divided by 3.6, v_mps = v_kmh / 3.6 (m/s).
 * @param {number} kmh - Speed in kilometers per hour (km/h).
 * @returns {number} Speed in meters per second (m/s).
 */
export function kmhToMps(kmh) {
    // Divide km/h by 3.6 (since 1000 m / 3600 s = 1 / 3.6)
    return kmh / PHYSICS.KMH_PER_MPS;
}

/**
 * Converts speed from SI meters per second (m/s) to kilometers per hour (km/h).
 * Formula: speed in km/h equals speed in m/s times 3.6, v_kmh = v_mps * 3.6 (km/h).
 * @param {number} mps - Speed in meters per second (m/s).
 * @returns {number} Speed in kilometers per hour (km/h).
 */
export function mpsToKmh(mps) {
    // Multiply m/s by 3.6 to display speed in km/h
    return mps * PHYSICS.KMH_PER_MPS;
}

/**
 * Decomposes a speed magnitude and heading angle into Cartesian velocity components.
 * Formula: vx = v * cos(phi), vy = v * sin(phi) (m/s).
 * @param {number} speedMps - Speed magnitude in meters per second (m/s).
 * @param {number} angleRad - Heading angle in radians measured counter-clockwise from +x (East).
 * @returns {{vx: number, vy: number}} Velocity vector components in m/s.
 */
export function velocityComponents(speedMps, angleRad) {
    // Project speed onto East (+x) and North (+y) axes using cosine and sine
    return {
        vx: speedMps * Math.cos(angleRad), // Eastward velocity component (m/s)
        vy: speedMps * Math.sin(angleRad) // Northward velocity component (m/s)
    };
}

/**
 * Sums an array of 2D Cartesian vectors component-wise.
 * Formula: Rx = sum(vx_i), Ry = sum(vy_i) (matching input units, e.g. m).
 * @param {Array<{x: number, y: number}>} vectors - List of 2D vectors { x, y }.
 * @returns {{x: number, y: number}} Resultant vector sum { x, y }.
 */
export function sumVectors(vectors) {
    let sumX = 0; // Accumulated x-component
    let sumY = 0; // Accumulated y-component
    for (const vec of vectors) {
        sumX += vec.x; // Add vector x-component
        sumY += vec.y; // Add vector y-component
    }
    return { x: sumX, y: sumY }; // Return resultant vector
}

/**
 * Computes the Euclidean magnitude of a 2D vector.
 * Formula: |r| = sqrt(rx^2 + ry^2) (matching input units, e.g. m or m/s).
 * @param {number} x - Horizontal component (rx or vx).
 * @param {number} y - Vertical component (ry or vy).
 * @returns {number} Non-negative vector magnitude.
 */
export function vectorMagnitude(x, y) {
    // Compute Pythagorean magnitude sqrt(x^2 + y^2)
    return Math.hypot(x, y);
}

/**
 * Computes the direction angle of a 2D vector in degrees counter-clockwise from +x (East).
 * Formula: theta = atan2(ry, rx) * (180 / pi) (degrees).
 * @param {number} x - Horizontal component (rx).
 * @param {number} y - Vertical component (ry).
 * @returns {number} Angle in degrees (-180..180].
 */
export function vectorAngleDeg(x, y) {
    // Compute 4-quadrant arctangent in radians and convert to degrees
    return Math.atan2(y, x) * PHYSICS.DEG_PER_RAD;
}

/**
 * Integrates 1D speed under constant acceleration over timestep dt.
 * Formula: final speed equals initial speed plus acceleration times time, v = v0 + a * t (m/s).
 * @param {number} v0Mps - Initial speed in meters per second (m/s).
 * @param {number} accelMps2 - Acceleration in meters per second squared (m/s^2).
 * @param {number} dtS - Elapsed time interval in seconds (s).
 * @returns {number} Updated speed in m/s.
 */
export function kinematicSpeed(v0Mps, accelMps2, dtS) {
    // Compute v = v0 + a * t
    return v0Mps + accelMps2 * dtS;
}

/**
 * Integrates 1D position under constant acceleration over timestep dt.
 * Formula: position equals x0 + v0 * t + 0.5 * a * t^2 (m).
 * @param {number} x0M - Initial position in meters (m).
 * @param {number} v0Mps - Initial speed in meters per second (m/s).
 * @param {number} accelMps2 - Acceleration in meters per second squared (m/s^2).
 * @param {number} dtS - Elapsed time interval in seconds (s).
 * @returns {number} Updated position in meters (m).
 */
export function kinematicPosition(x0M, v0Mps, accelMps2, dtS) {
    // Compute x = x0 + v0*t + 0.5*a*t^2
    return x0M + v0Mps * dtS + 0.5 * accelMps2 * dtS * dtS;
}

/**
 * Sums scalar leg lengths to obtain total path distance traveled.
 * Formula: distance equals sum of leg magnitudes, d = sum(|leg_i|) (m).
 * @param {Array<{lengthM: number}>} legs - Route leg descriptors with lengthM in meters.
 * @returns {number} Total path distance in meters (m).
 */
export function totalRouteDistance(legs) {
    let totalM = 0; // Running scalar distance in meters
    for (const leg of legs) {
        totalM += Math.abs(leg.lengthM); // Add positive leg length
    }
    return totalM; // Return total scalar path length
}

/**
 * Computes average scalar speed over a journey.
 * Formula: average speed equals distance divided by time, v_avg = d / t (m/s).
 * @param {number} distanceM - Total scalar distance traveled in meters (m).
 * @param {number} timeS - Total elapsed time in seconds (s).
 * @returns {number} Average speed in m/s (0 if timeS <= 0).
 */
export function averageSpeed(distanceM, timeS) {
    // Guard against division by zero when elapsed time is non-positive
    if (timeS <= 0) {
        return 0; // Safe zero fallback
    }
    return distanceM / timeS; // Divide distance (m) by time (s)
}

/**
 * Computes average velocity vector (magnitude, direction, components) from net displacement and time.
 * Formula: average velocity vector v_avg = R / t, |v_avg| = |R| / t (m/s).
 * @param {number} dispX - Net horizontal displacement Rx in meters (m).
 * @param {number} dispY - Net vertical displacement Ry in meters (m).
 * @param {number} timeS - Total elapsed time in seconds (s).
 * @returns {{vx: number, vy: number, magnitude: number, angleDeg: number}} Average velocity vector in m/s and deg.
 */
export function averageVelocity(dispX, dispY, timeS) {
    if (timeS <= 0) {
        return { vx: 0, vy: 0, magnitude: 0, angleDeg: 0 }; // Safe zero vector fallback
    }
    const vx = dispX / timeS; // Average East velocity component (m/s)
    const vy = dispY / timeS; // Average North velocity component (m/s)
    return {
        vx, // Average x velocity (m/s)
        vy, // Average y velocity (m/s)
        magnitude: vectorMagnitude(vx, vy), // Average velocity magnitude (m/s)
        angleDeg: vectorAngleDeg(dispX, dispY) // Net displacement heading in degrees
    };
}

/**
 * Computes centripetal acceleration for circular motion.
 * Formula: a_c = v^2 / r (m/s^2 = (m/s)^2 / m).
 * @param {number} speedMps - Tangential speed in meters per second (m/s).
 * @param {number} radiusM - Orbit radius in meters (m).
 * @returns {number} Centripetal acceleration in m/s^2 (0 if radiusM <= 0).
 */
export function centripetalAccel(speedMps, radiusM) {
    // Guard against division by zero for invalid radii
    if (radiusM <= 0) { return 0; }
    // Square the speed (m^2/s^2) and divide by radius (m) to obtain m/s^2
    return (speedMps * speedMps) / radiusM;
}

/**
 * Computes centripetal force required to keep a mass in circular motion.
 * Formula: F_c = m * v^2 / r (N = kg * (m/s)^2 / m).
 * @param {number} massKg - Orbiting mass in kilograms (kg).
 * @param {number} speedMps - Tangential speed in meters per second (m/s).
 * @param {number} radiusM - Orbit radius in meters (m).
 * @returns {number} Centripetal force in newtons (N).
 */
export function centripetalForce(massKg, speedMps, radiusM) {
    // F_c = m * a_c, reusing centripetalAccel for a single source of truth
    return massKg * centripetalAccel(speedMps, radiusM);
}

/**
 * Computes Newtonian gravitational force between two point masses.
 * Formula: F_g = G * M1 * M2 / d^2 (N = (m^3/(kg*s^2)) * kg * kg / m^2).
 * @param {number} mass1Kg - First body mass in kilograms (kg).
 * @param {number} mass2Kg - Second body mass in kilograms (kg).
 * @param {number} distanceM - Center-to-center separation in meters (m).
 * @param {number} [gConst=LEVEL3_PHYSICS.G_GRAV_CONST] - Gravitational constant (m^3/(kg*s^2)).
 * @returns {number} Gravitational force magnitude in newtons (N).
 */
export function gravForce(mass1Kg, mass2Kg, distanceM, gConst = LEVEL3_PHYSICS.G_GRAV_CONST) {
    // Guard against zero/negative separation to avoid singularities in level logic
    if (distanceM <= 0) { return 0; }
    // Compute F = G * M1 * M2 / d^2
    return (gConst * mass1Kg * mass2Kg) / (distanceM * distanceM);
}

/**
 * Computes the tangential speed required for a stable circular orbit.
 * Formula: v_circ = sqrt(G * M / r) (m/s = sqrt((m^3/(kg*s^2)) * kg / m)).
 * @param {number} centralMassKg - Mass of the central body in kilograms (kg).
 * @param {number} radiusM - Orbit radius in meters (m).
 * @param {number} [gConst=LEVEL3_PHYSICS.G_GRAV_CONST] - Gravitational constant.
 * @returns {number} Circular-orbit speed in m/s (0 if radiusM <= 0).
 */
export function circularOrbitSpeed(centralMassKg, radiusM, gConst = LEVEL3_PHYSICS.G_GRAV_CONST) {
    // Guard against division by zero for invalid radii
    if (radiusM <= 0) { return 0; }
    // v = sqrt(G * M / r)
    return Math.sqrt((gConst * centralMassKg) / radiusM);
}

/**
 * Computes the orbital period of a circular orbit from radius and speed.
 * Formula: T = 2 * pi * r / v (s = m / (m/s)).
 * @param {number} radiusM - Orbit radius in meters (m).
 * @param {number} speedMps - Tangential speed in meters per second (m/s).
 * @returns {number} Orbital period in seconds (s) (0 if speedMps <= 0).
 */
export function orbitalPeriod(radiusM, speedMps) {
    // Guard against division by zero for stationary bodies
    if (speedMps <= 0) { return 0; }
    // T = 2 * pi * r / v
    return (2 * Math.PI * radiusM) / speedMps;
}

/**
 * Computes angular speed of circular motion from linear speed and radius.
 * Formula: omega = v / r (rad/s = (m/s) / m).
 * @param {number} speedMps - Tangential speed in meters per second (m/s).
 * @param {number} radiusM - Orbit radius in meters (m).
 * @returns {number} Angular speed in radians per second (rad/s) (0 if radiusM <= 0).
 */
export function angularSpeed(speedMps, radiusM) {
    // Guard against division by zero for invalid radii
    if (radiusM <= 0) { return 0; }
    // omega = v / r
    return speedMps / radiusM;
}

/**
 * Computes angular speed of a planet orbiting a star via Kepler's third law.
 * Formula: omega = sqrt(G * M_star / r^3) (rad/s).
 * @param {number} centralMassKg - Mass of the central star in kilograms (kg).
 * @param {number} orbitRadiusM - Orbital radius around the star in meters (m).
 * @param {number} [gConst=LEVEL3_PHYSICS.G_GRAV_CONST] - Gravitational constant.
 * @returns {number} Planet angular speed in rad/s (0 if orbitRadiusM <= 0).
 */
export function planetAngularSpeed(centralMassKg, orbitRadiusM, gConst = LEVEL3_PHYSICS.G_GRAV_CONST) {
    // Guard against division by zero for invalid radii
    if (orbitRadiusM <= 0) { return 0; }
    // omega = sqrt(G * M / r^3)
    return Math.sqrt((gConst * centralMassKg) / Math.pow(orbitRadiusM, 3));
}

/**
 * Computes the ratio F_c / F_g used by the balance gauge (1.0 = stable circle).
 * Formula: ratio = F_c / F_g (dimensionless).
 * @param {number} forceCentripetalN - Required centripetal force in newtons (N).
 * @param {number} forceGravityN - Actual gravitational force in newtons (N).
 * @returns {number} Ratio F_c/F_g (returns Infinity if F_g <= 0).
 */

export function orbitBalanceRatio(forceCentripetalN, forceGravityN) {
    // Guard against division by zero when gravity is negligible
    if (forceGravityN <= 0) { return forceCentripetalN > 0 ? Infinity : 1; }
    // ratio = F_c / F_g; ratio = 1 means balanced orbit
    return forceCentripetalN / forceGravityN;
}

/**
* Computes the moment of inertia of a walker+pole system about the rope contact point.
* Formula: I = m_w * l^2 + (1/12) * m_p * L^2 (kg*m^2).
*   m_w = walker mass, l = center-of-mass height above rope,
*   m_p = pole mass, L = pole length (rod about center perpendicular to length).
* @param {number} walkerMassKg - Walker mass in kilograms (kg).
* @param {number} cogHeightM - Walker center-of-mass height above rope in meters (m).
* @param {number} poleMassKg - Balance pole mass in kilograms (kg).
* @param {number} poleLengthM - Balance pole length in meters (m).
* @returns {number} Moment of inertia about the rope point in kg*m^2.
*/
export function momentOfInertia(walkerMassKg, cogHeightM, poleMassKg, poleLengthM) {
    // Walker treated as point mass at height l: contribution = m_w * l^2
    const walkerTerm = walkerMassKg * cogHeightM * cogHeightM;
    // Pole treated as a thin rod rotated about its center: contribution = (1/12) * m_p * L^2
    const poleTerm = (poleMassKg * poleLengthM * poleLengthM) / 12;
    // Sum both contributions to obtain total moment of inertia (kg*m^2)
    return walkerTerm + poleTerm;
}

/**
* Computes the angular acceleration of the tightrope walker (inverted pendulum).
* Formula: alpha = (m*g*l*sin(theta) + tau_player - c*omega) / I (rad/s^2).
*   The gravity term destabilizes (positive feedback), tau_player corrects,
*   and -c*omega provides viscous angular damping.
* @param {number} tiltRad - Current tilt angle theta in radians (rad).
* @param {number} omegaRadS - Current angular velocity omega in rad/s.
* @param {number} totalMassKg - Total walker+pole mass in kilograms (kg).
* @param {number} cogHeightM - Center-of-mass height above rope in meters (m).
* @param {number} poleMassKg - Balance pole mass in kilograms (kg).
* @param {number} poleLengthM - Balance pole length in meters (m).
* @param {number} playerTorqueNm - Player corrective torque in newton-meters (N*m).
* @param {number} dampingNs - Angular damping coefficient c in N*m*s/rad.
* @param {number} [gravityMps2=9.81] - Gravitational acceleration in m/s^2.
* @param {number} [disturbanceNm=0] - External disturbance torque in N*m.
* @returns {number} Angular acceleration alpha in rad/s^2.
*/
export function pendulumAlpha(
    tiltRad, omegaRadS, totalMassKg, cogHeightM, poleMassKg, poleLengthM,
    playerTorqueNm, dampingNs, gravityMps2 = 9.81, disturbanceNm = 0
) {
    // Compute moment of inertia about the rope contact point (kg*m^2)
    const inertia = momentOfInertia(totalMassKg, cogHeightM, poleMassKg, poleLengthM);
    // Guard against degenerate inertia (would produce infinite alpha)
    if (inertia <= 0) { return 0; }
    // Gravity destabilizing torque = m_total * g * l * sin(theta)
    const gravityTorque = totalMassKg * gravityMps2 * cogHeightM * Math.sin(tiltRad);
    // Viscous damping torque opposes current angular velocity
    const dampingTorque = -dampingNs * omegaRadS;
    // Sum all torques and divide by moment of inertia to obtain angular acceleration
    return (gravityTorque + playerTorqueNm + disturbanceNm + dampingTorque) / inertia;
}

/**
* Solves for the rope sag s at walker position x from the fixed rope length.
* Constraint: sqrt(x^2 + s^2) + sqrt((L-x)^2 + s^2) = L_rope (m).
* Uses bisection on s in [0, L_rope]; the left-hand side is monotonically
* increasing in s, guaranteeing a unique root for L_rope > L.
* @param {number} xM - Walker position from left anchor in meters (m).
* @param {number} spanM - Horizontal anchor-to-anchor span L in meters (m).
* @param {number} ropeLengthM - Total rope length L_rope in meters (m).
* @param {number} [iterations=60] - Bisection iteration count (dimensionless).
* @returns {number} Sag depth s in meters (m); 0 when ropeLengthM <= spanM.
*/
export function ropeSag(xM, spanM, ropeLengthM, iterations = 60) {
    // Degenerate case: slack-free rope has zero sag
    if (ropeLengthM <= spanM) { return 0; }
    // Clamp walker position to [0, spanM] to keep the equation well-posed
    const x = Math.max(0, Math.min(spanM, xM));
    // Distance from walker to left anchor is x, to right anchor is spanM - x
    const dxLeft = x;
    const dxRight = spanM - x;
    // Left-hand side function of sag s: total path length from anchor to anchor via walker
    const lhs = (s) => Math.sqrt(dxLeft * dxLeft + s * s) + Math.sqrt(dxRight * dxRight + s * s);
    // Bisection bounds: sag cannot be negative and cannot exceed total rope length
    let lo = 0;
    let hi = ropeLengthM;
    // Bisect: LHS is monotonic increasing in s, so converge on ropeLengthM
    for (let i = 0; i < iterations; i += 1) {
        const mid = (lo + hi) / 2;
        if (lhs(mid) < ropeLengthM) { lo = mid; } else { hi = mid; }
    }
    // Return midpoint as the converged sag in meters
    return (lo + hi) / 2;
}

/**
* Computes the two rope segment angles relative to horizontal from sag geometry.
* Formula: phi1 = atan(s / x), phi2 = atan(s / (L - x)) (rad).
* @param {number} xM - Walker position from left anchor in meters (m).
* @param {number} sagM - Sag depth s in meters (m).
* @param {number} spanM - Anchor-to-anchor span L in meters (m).
* @returns {{phi1Rad: number, phi2Rad: number}} Left and right rope angles in radians.
*/
export function ropeAngles(xM, sagM, spanM) {
    // Guard against walker at anchor by nudging x away from zero
    const xSafe = Math.max(1e-9, Math.min(spanM - 1e-9, xM));
    // Left angle phi1 = atan(s / x); right angle phi2 = atan(s / (L - x))
    return {
        phi1Rad: Math.atan2(sagM, xSafe),
        phi2Rad: Math.atan2(sagM, spanM - xSafe)
    };
}

/**
* Computes the two rope tensions from a walker's weight and segment angles.
* Formula: T1 = W * cos(phi2) / sin(phi1 + phi2) (N)
*          T2 = W * cos(phi1) / sin(phi1 + phi2) (N).
* @param {number} weightN - Total walker weight W in newtons (N).
* @param {number} phi1Rad - Left rope segment angle in radians (rad).
* @param {number} phi2Rad - Right rope segment angle in radians (rad).
* @returns {{T1: number, T2: number}} Left and right rope tensions in newtons.
*/
export function ropeTensions(weightN, phi1Rad, phi2Rad) {
    // Denominator sin(phi1 + phi2) is zero when both segments are horizontal (no sag)
    const denom = Math.sin(phi1Rad + phi2Rad);
    // Guard against degenerate denominator (no sag => infinite tension); return zeros safely
    if (Math.abs(denom) < 1e-9) { return { T1: 0, T2: 0 }; }
    // Compute T1 and T2 from equilibrium of vertical forces at the walker
    return {
        T1: (weightN * Math.cos(phi2Rad)) / denom,
        T2: (weightN * Math.cos(phi1Rad)) / denom
    };
}

/**
* Computes the rope tension at mid-span where the geometry is symmetric.
* Formula: T = W / (2 * sin(phi)) (N), with phi the segment angle.
* @param {number} weightN - Total walker weight W in newtons (N).
* @param {number} phiRad - Segment angle from horizontal in radians (rad).
* @returns {number} Symmetric mid-span tension in newtons (N); 0 when sin(phi) ~ 0.
*/
export function midspanTension(weightN, phiRad) {
    // Compute sin(phi) once for reuse and for the degenerate-case guard
    const sinPhi = Math.sin(phiRad);
    // Degenerate case: horizontal rope has infinite tension; return 0 to avoid NaN/Infinity
    if (Math.abs(sinPhi) < 1e-9) { return 0; }
    // Mid-span formula T = W / (2 * sin(phi))
    return weightN / (2 * sinPhi);
}


/**
 * Computes the work done by a constant force over a displacement.
 * Formula: W = F * d * cos(theta) (J = N * m * dimensionless).
 * @param {number} forceN - Force magnitude in newtons (N).
 * @param {number} distanceM - Displacement magnitude in meters (m).
 * @param {number} [angleRad=0] - Angle between force and displacement in radians (rad); 0 means parallel.
 * @returns {number} Work done in joules (J).
 */
export function workJ(forceN, distanceM, angleRad = 0) {
    // Work = force * distance * cosine of the angle between them (J)
    return forceN * distanceM * Math.cos(angleRad);
}

/**
 * Computes the average power over a time interval.
 * Formula: P = W / t (W = J / s).
 * @param {number} workJ - Work done in joules (J).
 * @param {number} timeS - Elapsed time in seconds (s).
 * @returns {number} Average power in watts (W); 0 if timeS <= 0.
 */
export function powerW(workJ, timeS) {
    // Guard against division by zero for non-positive durations
    if (timeS <= 0) { return 0; }
    // Power = work / time (W)
    return workJ / timeS;
}

/**
 * Computes gravitational potential energy of a mass at a height.
 * Formula: PE = m * g * h (J = kg * m/s^2 * m).
 * @param {number} massKg - Mass in kilograms (kg).
 * @param {number} heightM - Height above reference in meters (m).
 * @param {number} [gravityMps2=9.81] - Gravitational acceleration in m/s^2.
 * @returns {number} Potential energy in joules (J).
 */
export function potentialEnergyJ(massKg, heightM, gravityMps2 = 9.81) {
    // Potential energy = mass * gravity * height (J)
    return massKg * gravityMps2 * heightM;
}

/**
 * Computes kinetic energy of a moving mass.
 * Formula: KE = 0.5 * m * v^2 (J = kg * (m/s)^2).
 * @param {number} massKg - Mass in kilograms (kg).
 * @param {number} speedMps - Speed in meters per second (m/s).
 * @returns {number} Kinetic energy in joules (J).
 */
export function kineticEnergyJ(massKg, speedMps) {
    // Kinetic energy = one half of mass times speed squared (J)
    return 0.5 * massKg * speedMps * speedMps;
}

/**
 * Computes kinetic friction force on a horizontal surface.
 * Formula: f_k = mu_k * m * g (N = dimensionless * kg * m/s^2).
 * @param {number} massKg - Mass in kilograms (kg).
 * @param {number} muK - Coefficient of kinetic friction (dimensionless).
 * @param {number} [gravityMps2=9.81] - Gravitational acceleration in m/s^2.
 * @returns {number} Kinetic friction force in newtons (N).
 */
export function frictionForceN(massKg, muK, gravityMps2 = 9.81) {
    // Friction force magnitude = mu_k * normal force (N)
    return muK * massKg * gravityMps2;
}

/**
 * Computes acceleration from a net horizontal force on a mass.
 * Formula: a = (F_push - f_friction) / m (m/s^2).
 * @param {number} pushForceN - Applied push force in newtons (N).
 * @param {number} frictionForceN - Opposing friction force in newtons (N).
 * @param {number} massKg - Mass in kilograms (kg).
 * @returns {number} Acceleration in m/s^2; 0 if massKg <= 0.
 */
export function netAccel(pushForceN, frictionForceN, massKg) {
    // Guard against division by zero for invalid mass
    if (massKg <= 0) { return 0; }
    // Newton's second law: a = net force / mass (m/s^2)
    return (pushForceN - frictionForceN) / massKg;
}

/**
 * Computes final speed of a mass accelerated from rest by a given net work.
 * Formula: v = sqrt(2 * W_net / m) (m/s = sqrt(J / kg)).
 * @param {number} netWorkJ - Net work done on the mass in joules (J).
 * @param {number} massKg - Mass in kilograms (kg).
 * @returns {number} Final speed in m/s; 0 if massKg <= 0 or netWorkJ <= 0.
 */
export function speedFromWork(netWorkJ, massKg) {
    // Guard against invalid inputs (negative work or zero mass)
    if (massKg <= 0 || netWorkJ <= 0) { return 0; }
    // v = sqrt(2 * W_net / m) from the work-energy theorem (m/s)
    return Math.sqrt((2 * netWorkJ) / massKg);
}

/**
 * Computes the fuse delay time from rope length and burn rate.
 * Formula: t = L_rope / r_burn (s = m / (m/s)).
 * @param {number} ropeLengthM - Length of the fuse rope in meters (m).
 * @param {number} burnRateMps - Fuse burn rate in meters per second (m/s).
 * @returns {number} Delay in seconds (s); 0 if burnRateMps <= 0.
 */
export function fuseDelayS(ropeLengthM, burnRateMps) {
    // Guard against division by zero for non-positive burn rate
    if (burnRateMps <= 0) { return 0; }
    // Time = length divided by burn rate (s)
    return ropeLengthM / burnRateMps;
}
