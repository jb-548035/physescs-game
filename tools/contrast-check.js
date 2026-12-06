/**
 * @fileoverview Node CLI script that parses CSS custom properties from style.css
 * and verifies WCAG 2.1 AA contrast ratios for every foreground/background UI pair.
 * Exits with code 1 if any text pair fails its required contrast threshold.
 */

import fs from 'node:fs'; // Import filesystem reader
import path from 'node:path'; // Import path join helper
import { fileURLToPath } from 'node:url'; // Import ESM URL helper

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url)); // Resolve tools/ directory
const STYLE_PATH = path.resolve(CURRENT_DIR, '..', 'style.css'); // Path to root style.css
const WCAG_NORMAL_MIN = 4.5; // Minimum WCAG AA contrast ratio for normal body text
const WCAG_LARGE_MIN = 3.0; // Minimum WCAG AA contrast ratio for large bold text (>= 19px bold)

/**
 * Extracts CSS custom property hex values from `:root` in style.css.
 * @param {string} cssText - Full contents of style.css.
 * @returns {Map<string, string>} Map of variable name -> resolved hex string.
 */
function parseCssVariables(cssText) {
    const rawVars = new Map(); // Raw CSS var name -> value (hex or var(...))
    const varRegex = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi; // Match CSS variable declarations
    let match = varRegex.exec(cssText); // Iterate regex matches
    while (match !== null) {
        rawVars.set(match[1], match[2].trim()); // Record variable name and raw value
        match = varRegex.exec(cssText); // Advance to next declaration
    }
    const resolved = new Map(); // Resolved variable name -> #RRGGBB hex string
    for (const [name, value] of rawVars.entries()) {
        // Resolve one-level var(--other) references back to hex values
        const refMatch = /^var\((--[a-z0-9-]+)\)$/i.exec(value); // Check var() indirection
        const finalValue = refMatch ? rawVars.get(refMatch[1]) : value; // Dereference target hex
        if (finalValue && /^#[0-9a-f]{6}$/i.test(finalValue)) {
            resolved.set(name, finalValue.toUpperCase()); // Store normalized uppercase hex
        }
    }
    return resolved; // Return resolved variable map
}

/**
 * Computes WCAG 2.1 relative luminance for a 6-digit hex color.
 * Formula: L = 0.2126*R + 0.7152*G + 0.0722*B after sRGB gamma linearization (dimensionless).
 * @param {string} hex - Six-digit hex string e.g. '#F0D8BF'.
 * @returns {number} Relative luminance in [0, 1].
 */
function relativeLuminance(hex) {
    const channels = [1, 3, 5].map((idx) => parseInt(hex.slice(idx, idx + 2), 16) / 255); // Normalized sRGB [0..1]
    const linear = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); // Linearize
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]; // Weighted luminance
}

/**
 * Computes WCAG 2.1 contrast ratio between two hex colors.
 * Formula: CR = (L_lighter + 0.05) / (L_darker + 0.05) (dimensionless ratio >= 1).
 * @param {string} fgHex - Foreground hex color.
 * @param {string} bgHex - Background hex color.
 * @returns {number} Contrast ratio from 1 to 21.
 */
function contrastRatio(fgHex, bgHex) {
    const l1 = relativeLuminance(fgHex); // Foreground luminance
    const l2 = relativeLuminance(bgHex); // Background luminance
    const lighter = Math.max(l1, l2); // Lighter luminance
    const darker = Math.min(l1, l2); // Darker luminance
    return (lighter + 0.05) / (darker + 0.05); // WCAG contrast ratio formula
}

/** Semantic UI pairs defined in style.css to audit automatically. */
const UI_PAIRS = [
    { label: 'Body text on page bg', fg: '--text-on-dark', bg: '--bg-page', isLargeText: false },
    { label: 'Gold title/keycap on dark', fg: '--title-on-dark', bg: '--bg-page', isLargeText: false },
    { label: 'Cream text on Brown card/HUD', fg: '--text-on-mid', bg: '--surface-mid', isLargeText: false },
    { label: 'Dark Brown text on Cream panel', fg: '--text-on-light', bg: '--surface-light', isLargeText: false },
    { label: 'Secondary button (Dark on Amber)', fg: '--btn-secondary-text', bg: '--btn-secondary-bg', isLargeText: false },
    { label: 'Primary button (Cream bold >=19px on Burnt Orange)', fg: '--btn-primary-text', bg: '--btn-primary-bg', isLargeText: true },
    { label: 'Keycap glyph (Gold on Dark Brown)', fg: '--keycap-text', bg: '--keycap-bg', isLargeText: false },
    { label: 'Form input (Dark Brown on White)', fg: '--color-dark-brown', bg: '--color-white', isLargeText: false },
    { label: '0.10 kg weight chip (Black on Burnt Orange)', fg: '--color-black', bg: '--color-burnt-orange', isLargeText: false }
];

// Read style.css and verify every defined foreground/background pair
const cssSource = fs.readFileSync(STYLE_PATH, 'utf8'); // Load stylesheet text
const vars = parseCssVariables(cssSource); // Extract resolved hex CSS variables
let allPassed = true; // Track overall pass/fail status

console.log('PHYSESCS WCAG Contrast Audit\n============================'); // Report header
for (const pair of UI_PAIRS) {
    const fgHex = vars.get(pair.fg); // Resolve foreground hex
    const bgHex = vars.get(pair.bg); // Resolve background hex
    if (!fgHex || !bgHex) {
        console.error(`FAIL [missing variable]: ${pair.label} (${pair.fg} on ${pair.bg})`); // Missing CSS token
        allPassed = false; // Mark failure
        continue; // Check next pair
    }
    const ratio = contrastRatio(fgHex, bgHex); // Compute exact contrast ratio
    const required = pair.isLargeText ? WCAG_LARGE_MIN : WCAG_NORMAL_MIN; // Select AA threshold
    const passed = ratio >= required; // Compare ratio against threshold
    if (!passed) {
        allPassed = false; // Mark failure if below threshold
    }
    const status = passed ? 'PASS' : 'FAIL'; // Human-readable status tag
    console.log(`${status} | ${ratio.toFixed(2)}:1 (min ${required.toFixed(1)}:1) | ${pair.label} [${fgHex} on ${bgHex}]`);
}

if (!allPassed) {
    console.error('\nContrast check failed. Fix failing color pairs in style.css.'); // Failure summary
    process.exit(1); // Non-zero exit code for CI/checks
}
console.log('\nAll contrast checks passed.'); // Success summary
