/**
 * @fileoverview Responsive 1280x720 Canvas 2D renderer with letterboxed scaling,
 * devicePixelRatio handling, and drawing helpers for PHYSESCS.
 */

import { CANVAS, PALETTE } from '../constants.js'; // Import logical canvas size and palette

/**
 * Manages a 1280x720 logical canvas inside a responsive container with DPR scaling.
 */
export class Renderer {
    /**
     * Binds to an HTMLCanvasElement and attaches resize and orientation listeners.
     * @param {HTMLCanvasElement} canvas - Target game canvas element.
     */
    constructor(canvas) {
        this.canvas = canvas; // Store canvas DOM element reference
        this.ctx = canvas.getContext('2d'); // Acquire 2D rendering context
        this.dpr = 1; // Current devicePixelRatio multiplier
        this.scale = 1; // CSS scale factor from logical pixels to screen pixels
        this.offsetX = 0; // Horizontal letterbox offset in logical space (0 when exact)
        this.offsetY = 0; // Vertical letterbox offset in logical space (0 when exact)
        this.onResizeBound = () => this.resize(); // Stable callback reference for event cleanup
        window.addEventListener('resize', this.onResizeBound); // Recompute canvas size on window resize
        window.addEventListener('orientationchange', this.onResizeBound); // Recompute on mobile rotation
        this.resize(); // Perform initial sizing pass immediately
    }

    /**
     * Recomputes letterboxed 16:9 CSS dimensions and backing store pixel resolution.
     */
    resize() {
        const parent = this.canvas.parentElement; // Measure available container space
        const availW = parent ? parent.clientWidth : window.innerWidth; // Container width in CSS px
        const availH = parent ? parent.clientHeight : window.innerHeight; // Container height in CSS px
        const safeW = Math.max(1, availW); // Guard against zero-width hidden containers
        const safeH = Math.max(1, availH); // Guard against zero-height hidden containers
        const targetAspect = CANVAS.LOGICAL_WIDTH_PX / CANVAS.LOGICAL_HEIGHT_PX; // 16:9 aspect ratio
        const containerAspect = safeW / safeH; // Actual container aspect ratio
        // Fit 16:9 canvas cleanly inside container (letterboxed on wider/taller screens)
        const cssW = containerAspect > targetAspect ? safeH * targetAspect : safeW; // Fitted CSS width
        const cssH = containerAspect > targetAspect ? safeH : safeW / targetAspect; // Fitted CSS height
        this.dpr = Math.min(window.devicePixelRatio || 1, 2); // Cap DPR at 2x for mobile GPU efficiency
        this.scale = cssW / CANVAS.LOGICAL_WIDTH_PX; // Track logical-to-CSS pixel ratio
        this.canvas.style.width = `${Math.floor(cssW)}px`; // Apply exact CSS display width
        this.canvas.style.height = `${Math.floor(cssH)}px`; // Apply exact CSS display height
        this.canvas.width = Math.round(CANVAS.LOGICAL_WIDTH_PX * this.dpr); // Set backing pixel width
        this.canvas.height = Math.round(CANVAS.LOGICAL_HEIGHT_PX * this.dpr); // Set backing pixel height
    }

    /**
     * Converts client pointer coordinates (e.g. PointerEvent.clientX/Y) into 1280x720 logical coordinates.
     * @param {number} clientX - Viewport X coordinate in CSS pixels.
     * @param {number} clientY - Viewport Y coordinate in CSS pixels.
     * @returns {{x: number, y: number}} Logical canvas coordinates within [0..1280, 0..720].
     */
    clientToLogical(clientX, clientY) {
        const rect = this.canvas.getBoundingClientRect(); // Query live screen bounds of canvas
        const normX = rect.width > 0 ? (clientX - rect.left) / rect.width : 0; // Normalized horizontal [0,1]
        const normY = rect.height > 0 ? (clientY - rect.top) / rect.height : 0; // Normalized vertical [0,1]
        // Scale normalized coordinates into logical 1280x720 space
        return {
            x: normX * CANVAS.LOGICAL_WIDTH_PX, // Logical x in [0, 1280]
            y: normY * CANVAS.LOGICAL_HEIGHT_PX // Logical y in [0, 720]
        };
    }

    /**
     * Clears the logical frame and applies DPR transform so callers draw in 1280x720 coordinates.
     * @param {string} [bgColor=PALETTE.DARK_BROWN] - Background fill color.
     */
    beginFrame(bgColor = PALETTE.DARK_BROWN) {
        // Reset transform matrix and scale by DPR so 1 unit equals 1 logical pixel
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this.ctx.fillStyle = bgColor; // Select scene background color
        this.ctx.fillRect(0, 0, CANVAS.LOGICAL_WIDTH_PX, CANVAS.LOGICAL_HEIGHT_PX); // Fill entire 1280x720 frame
    }

    /**
     * Draws centered text cleanly on the logical canvas.
     * @param {string} text - Text string to render.
     * @param {number} x - Logical x-coordinate.
     * @param {number} y - Logical y-coordinate.
     * @param {Object} [opts={}] - Optional { color, font, align, baseline }.
     */
    drawText(text, x, y, opts = {}) {
        this.ctx.save(); // Isolate font and alignment state
        this.ctx.fillStyle = opts.color || PALETTE.CREAM; // Default high-contrast Cream text
        this.ctx.font = opts.font || '600 18px system-ui, sans-serif'; // Default crisp UI font
        this.ctx.textAlign = opts.align || 'left'; // Default left alignment
        this.ctx.textBaseline = opts.baseline || 'alphabetic'; // Default alphabetic baseline
        this.ctx.fillText(text, x, y); // Draw text onto canvas
        this.ctx.restore(); // Restore previous context state
    }

    /**
     * Removes window listeners when the renderer is disposed.
     */
    destroy() {
        window.removeEventListener('resize', this.onResizeBound); // Detach resize listener
        window.removeEventListener('orientationchange', this.onResizeBound); // Detach orientation listener
    }
}
