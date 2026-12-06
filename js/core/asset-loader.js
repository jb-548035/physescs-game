/**
 * @fileoverview Asset loader with automatic fallback to animated placeholders.
 * Reads ASSET_MANIFEST from resources/assets.js and draws loaded images or placeholders.
 */

import { ASSET_MANIFEST } from '../../resources/assets.js'; // Import central asset manifest
import { drawPlaceholder } from './placeholder.js'; // Import animated placeholder renderer

/**
 * Loads image assets declared in the manifest and renders either the loaded image
 * or its animated placeholder specification.
 */
export class AssetLoader {
    /**
     * Initializes an empty image cache and manifest reference.
     */
    constructor() {
        this.manifest = ASSET_MANIFEST; // Store read-only manifest reference
        this.images = new Map(); // Cache loaded HTMLImageElement instances by assetId
        this.failedIds = new Set(); // Track assets whose image failed to load
    }

    /**
     * Preloads all manifest entries that have a non-null `src` path.
     * Missing or failing images fail silently to placeholder rendering without throwing.
     * @returns {Promise<void>} Resolves once all declared images settle.
     */
    async preloadAll() {
        // Build list of async load promises for entries with non-null image paths
        const tasks = Object.entries(this.manifest).map(([id, entry]) => this.loadAsset(id, entry));
        // Wait for every entry to resolve or fall back cleanly
        await Promise.all(tasks);
    }

    /**
     * Attempts to load a single image entry into the cache.
     * @param {string} id - Manifest asset identifier.
     * @param {Object} entry - Manifest entry containing `src`.
     * @returns {Promise<void>} Resolves when loaded or recorded as fallback.
     */
    loadAsset(id, entry) {
        // Immediately resolve if no external image file is assigned yet
        if (!entry || !entry.src) {
            return Promise.resolve(); // Placeholder will be used automatically
        }
        // Wrap HTMLImageElement loading in a non-rejecting Promise
        return new Promise((resolve) => {
            const img = new Image(); // Create browser image loader element
            img.onload = () => {
                // Store successfully decoded image in cache
                this.images.set(id, img);
                resolve(); // Complete load task
            };
            img.onerror = () => {
                // Record failure so drawAsset uses placeholder cleanly
                this.failedIds.add(id);
                resolve(); // Do not reject so game boot never halts on missing art
            };
            img.src = entry.src; // Begin fetching image URL
        });
    }

    /**
     * Draws an asset centered at (cx, cy), falling back to its animated placeholder.
     * @param {CanvasRenderingContext2D} ctx - Active 2D rendering context.
     * @param {string} assetId - Key from ASSET_MANIFEST.
     * @param {number} cx - Center x-coordinate in logical pixels.
     * @param {number} cy - Center y-coordinate in logical pixels.
     * @param {number} timeS - Elapsed animation clock in seconds.
     * @param {Object} [options={}] - Optional overrides (w, h, angle, reducedMotion, showLabel, variant).
     */
    drawAsset(ctx, assetId, cx, cy, timeS, options = {}) {
        const entry = this.manifest[assetId]; // Look up manifest entry
        // Guard against unknown asset IDs by drawing a labeled fallback box
        if (!entry) {
            drawPlaceholder(ctx, { shape: 'rect', label: assetId, anim: 'pulse', w: 64, h: 64 }, cx, cy, timeS, options); // Fallback
            return; // Exit early
        }
        const img = this.images.get(assetId); // Check if decoded image exists
        const w = options.w || entry.w; // Resolve draw width
        const h = options.h || entry.h; // Resolve draw height
        // Draw real sprite image if loaded and not failed
        if (img && !this.failedIds.has(assetId)) {
            ctx.save(); // Isolate transform state
            ctx.translate(cx, cy); // Move origin to target center
            if (options.angle) {
                ctx.rotate(options.angle); // Apply optional sprite rotation
            }
            ctx.drawImage(img, -w * 0.5, -h * 0.5, w, h); // Draw centered image
            ctx.restore(); // Restore transform state
            return; // Done rendering real sprite
        }
        // Fall back to animated placeholder defined in manifest
        const spec = { ...entry.placeholder, w, h }; // Merge target dimensions into placeholder spec
        drawPlaceholder(ctx, spec, cx, cy, timeS, options); // Render animated placeholder
    }
}
