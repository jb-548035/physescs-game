import test from 'node:test';
import assert from 'node:assert/strict';
import {
    accuracyScore, averageSpeed, averageVelocity, bmi, bmiCategory, clamp,
    gramsToKg, inchesToCm, inchesToFeetInches, inchesToMeters, inchesToPx,
    isWithinTolerance, kinematicPosition, kinematicSpeed, kmhToMps, mpsToKmh,
    pxToInches, sumVectors, totalRouteDistance, vectorAngleDeg, vectorMagnitude,
    weightForceN, momentOfInertia, pendulumAlpha, ropeSag, ropeAngles,
    ropeTensions, midspanTension
} from '../js/core/physics.js';

test('Level 1 conversions, BMI, and weight force', () => {
    assert.equal(pxToInches(420), 60);
    assert.equal(inchesToPx(67), 469);
    assert.deepEqual(inchesToFeetInches(67), { feet: 5, inches: 7 });
    assert.equal(gramsToKg(25150), 25.15);
    assert.ok(Math.abs(inchesToCm(60) - 152.4) < 1e-9);
    assert.ok(Math.abs(inchesToMeters(60) - 1.524) < 1e-9);
    assert.ok(Math.abs(bmi(60, 1.524) - 25.83338) < 1e-4);
    assert.equal(bmiCategory(22), 'Normal weight');
    assert.equal(weightForceN(60), 588.6);
    assert.ok(Math.abs(accuracyScore(24.5, 25) - 98) < 1e-9);
});

test('shared clamp and relative tolerance helpers', () => {
    assert.equal(clamp(-5, 0, 100), 0);
    assert.equal(clamp(150, 0, 100), 100);
    assert.equal(isWithinTolerance(100.5, 100), true);
    assert.equal(isWithinTolerance(102, 100), false);
});

test('Level 2 route vectors and conversions', () => {
    assert.ok(Math.abs(kmhToMps(36) - 10) < 1e-9);
    assert.ok(Math.abs(mpsToKmh(10) - 36) < 1e-9);
    const legs = [
        { lengthM: 800, x: 800, y: 0 },
        { lengthM: 600, x: 0, y: 600 },
        { lengthM: 500, x: 500, y: 0 },
        { lengthM: 300, x: 0, y: -300 }
    ];
    assert.equal(totalRouteDistance(legs), 2200);
    assert.deepEqual(sumVectors(legs), { x: 1300, y: 300 });
    assert.ok(Math.abs(vectorMagnitude(1300, 300) - 1334.1664) < 1e-3);
    assert.ok(Math.abs(vectorAngleDeg(1300, 300) - 12.9946) < 1e-3);
});

test('Level 2 kinematics and averages', () => {
    assert.equal(kinematicSpeed(4, 2, 3), 10);
    assert.equal(kinematicPosition(10, 4, 2, 3), 31);
    assert.equal(averageSpeed(2200, 200), 11);
    const avg = averageVelocity(1300, 300, 200);
    assert.ok(Math.abs(avg.magnitude - 6.6708) < 1e-3);
});

test('Level 3 moment of inertia and pendulum', () => {
    assert.equal(momentOfInertia(70, 1, 12, 6), 106);
    assert.equal(pendulumAlpha(0, 0, 70, 1, 12, 6, 0, 2.5), 0);
});

test('Level 3 rope geometry and tensions', () => {
    const L = 30;
    const s = ropeSag(L / 2, L, 32);
    assert.ok(Math.abs(s - Math.sqrt(31)) < 1e-9);
    const phi = Math.PI / 6;
    const symmetric = ropeTensions(800, phi, phi);
    assert.ok(Math.abs(symmetric.T1 - 800) < 1e-9);
    assert.ok(Math.abs(symmetric.T2 - 800) < 1e-9);
    assert.ok(Math.abs(midspanTension(800, phi) - 800) < 1e-9);
    const asymmetric = ropeAngles(10, 2, L);
    assert.ok(asymmetric.phi1Rad > 0 && asymmetric.phi2Rad > 0);
});
