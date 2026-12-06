/**
 * @fileoverview Unified InputManager translating keyboard, Pointer Events, and
 * DeviceOrientation tilt into abstract game actions for PHYSESCS.
 */

import { UI_CONFIG } from '../constants.js'; // Import coarse pointer media query constant

/** Swipe distance threshold in CSS pixels required to trigger a directional swipe action. */
const SWIPE_THRESHOLD_PX = 28; // Minimum drag displacement in CSS pixels to qualify as a swipe
/** Device gamma tilt deadzone in degrees before balanceLeft/balanceRight activates. */
const TILT_DEADZONE_DEG = 5; // Tilt angle deadzone in degrees

/**
 * Maps physical keyboard events, canvas pointer gestures, and optional device tilt
 * to abstract level-agnostic actions.
 */
export class InputManager {
    /**
     * Initializes input listeners on the window and optional game canvas element.
     * @param {HTMLCanvasElement|null} canvas - Interactive game canvas element.
     * @param {(action: Object) => void} onAction - Callback invoked with { type, active, value }.
     */
    constructor(canvas, onAction) {
        this.canvas = canvas; // Store canvas target for Pointer Events
        this.onAction = onAction; // Action dispatch callback
        this.activeActions = new Set(); // Track currently held abstract actions
        this.pointerStarts = new Map(); // Track active pointers by pointerId for gesture detection
        this.tiltEnabled = false; // Whether DeviceOrientation listener is active
        this.bindHandlers(); // Pre-bind DOM listeners
        this.attach(); // Register DOM event listeners
    }

    /**
     * Checks whether the primary input device is a coarse touch pointer.
     * @returns {boolean} True on touch-primary devices (phones/tablets).
     */
    static isTouchDevice() {
        // Query CSS media feature for coarse pointer (touch screens)
        return Boolean(window.matchMedia && window.matchMedia(UI_CONFIG.COARSE_POINTER_QUERY).matches);
    }

    /**
     * Pre-binds event handler methods so listeners can be cleanly removed in destroy().
     */
    bindHandlers() {
        this.onKeyDownBound = (e) => this.handleKey(e, true); // Key press handler
        this.onKeyUpBound = (e) => this.handleKey(e, false); // Key release handler
        this.onPointerDownBound = (e) => this.handlePointerDown(e); // Pointer down handler
        this.onPointerMoveBound = (e) => this.handlePointerMove(e); // Pointer move handler
        this.onPointerUpBound = (e) => this.handlePointerUp(e); // Pointer up/cancel handler
        this.onTiltBound = (e) => this.handleOrientation(e); // DeviceOrientation handler
    }

    /**
     * Attaches keyboard and pointer event listeners.
     */
    attach() {
        window.addEventListener('keydown', this.onKeyDownBound); // Global keyboard down
        window.addEventListener('keyup', this.onKeyUpBound); // Global keyboard up
        if (this.canvas) {
            this.canvas.addEventListener('pointerdown', this.onPointerDownBound); // Pointer touch/mouse start
            this.canvas.addEventListener('pointermove', this.onPointerMoveBound); // Pointer drag/swipe
            this.canvas.addEventListener('pointerup', this.onPointerUpBound); // Pointer release
            this.canvas.addEventListener('pointercancel', this.onPointerUpBound); // Pointer cancel fallback
        }
    }

    /**
     * Requests iOS 13+ DeviceOrientation permission on user gesture and enables tilt sensing.
     * Falls back silently to tap zones if denied or unsupported.
     * @returns {Promise<boolean>} True if tilt events are enabled.
     */
    async enableTiltControls() {
        // Exit early if already enabled or browser lacks DeviceOrientationEvent
        if (this.tiltEnabled || typeof window.DeviceOrientationEvent === 'undefined') {
            return this.tiltEnabled; // Return current tilt status
        }
        try {
            // Request explicit permission on iOS Safari when requestPermission exists
            if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
                const status = await window.DeviceOrientationEvent.requestPermission(); // Prompt user once
                if (status !== 'granted') {
                    return false; // User denied tilt; tap zones remain active
                }
            }
            window.addEventListener('deviceorientation', this.onTiltBound); // Start listening to device tilt
            this.tiltEnabled = true; // Mark tilt active
            return true; // Tilt enabled successfully
        } catch {
            // Gracefully fall back to tap zones on security/permission error
            return false;
        }
    }

    /**
     * Emits an abstract action object and updates held-action tracking.
     * @param {string} type - Abstract action name (e.g. 'throttle', 'confirm').
     * @param {boolean} [active=true] - True when pressed/triggered, false on release.
     * @param {number} [value=1] - Optional analog magnitude or direction (-1..1).
     */
    emit(type, active = true, value = 1) {
        if (active) {
            this.activeActions.add(type); // Record action as held
        } else {
            this.activeActions.delete(type); // Clear held action
        }
        if (this.onAction) {
            this.onAction({ type, active, value }); // Forward abstract action to active controller
        }
    }

    /**
     * Returns whether an abstract action is currently held down.
     * @param {string} type - Abstract action identifier.
     * @returns {boolean} True if currently active.
     */
    isActive(type) {
        return this.activeActions.has(type); // Query active action set
    }

    /**
     * Translates keyboard events into abstract actions while ignoring text form inputs.
     * @param {KeyboardEvent} event - Browser keyboard event.
     * @param {boolean} isDown - True for keydown, false for keyup.
     */
    handleKey(event, isDown) {
        // Do not hijack typing inside standard DOM form inputs or textareas
        const tag = event.target && event.target.tagName ? event.target.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
            return; // Preserve normal form typing
        }
        const key = event.key; // Raw key value
        const lower = key.toLowerCase(); // Case-insensitive letter check
        // Map Enter to confirm action on initial keydown only
        if (key === 'Enter' && isDown && !event.repeat) {
            this.emit('confirm', true, 1); // Confirm / Play / Start
        } else if (lower === 'd' && isDown && !event.repeat) {
            this.emit('shiftDrive', true, 1); // Shift into Drive
        } else if (lower === 'p' && isDown && !event.repeat) {
            this.emit('shiftPark', true, 1); // Shift into Park
        } else if (key === '1' || key === '2' || key === '3') {
            if (isDown && !event.repeat) { this.emit(`selectGear${key}`, true, Number(key)); } // Select gear 1-3
        } else if (lower === 'f') {
            this.emit('throttle', isDown, 1); // Level 2 throttle
            this.emit('balanceLeft', isDown, -1); // Level 3 lean left
        } else if (lower === 'j') {
            this.emit('brake', isDown, 1); // Level 2 brake
            this.emit('balanceRight', isDown, 1); // Level 3 lean right
        } else if (key === 'ArrowUp') {
            event.preventDefault(); // Prevent page scroll on ArrowUp
            this.emit('forward', isDown, 1); // Level 3 walk forward
        } else if (key === 'ArrowDown') {
            event.preventDefault(); // Prevent page scroll on ArrowDown
        } else if (key === 'ArrowLeft') {
            // No retained-level action
        } else if (key === 'ArrowRight') {
            // No retained-level action
        } else if (key === ' ') {
            event.preventDefault(); // Prevent Spacebar page scroll
        }
    }

    /**
     * Handles canvas pointerdown to begin zone holds and track potential swipes.
     * @param {PointerEvent} event - Browser pointer event.
     */
    handlePointerDown(event) {
        const rect = this.canvas.getBoundingClientRect(); // Query canvas screen rectangle
        const relX = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0.5; // Normalized X [0..1]
        const relY = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5; // Normalized Y [0..1]
        const zone = this.classifyZone(relX, relY); // Determine active screen zone
        // Store pointer origin for swipe comparison on move/up
        this.pointerStarts.set(event.pointerId, { x: event.clientX, y: event.clientY, relX, relY, zone, swiped: false });
        // Emit continuous hold actions for left/right/upper-middle zones
        if (zone === 'left') {
            this.emit('brake', true, 1); // Left half hold = brake
            this.emit('balanceLeft', true, -1); // Left zone = balance left
        } else if (zone === 'right') {
            this.emit('throttle', true, 1); // Right half hold = throttle
            this.emit('balanceRight', true, 1); // Right zone = balance right
        } else if (zone === 'upperMid') {
            this.emit('forward', true, 1); // Upper-middle hold = walk forward
            this.emit('push', true, 1); // Upper-middle hold = push
        }
    }

    /**
     * Detects directional swipes during pointer movement on the canvas.
     * @param {PointerEvent} event - Browser pointer event.
     */
    handlePointerMove(event) {
        const start = this.pointerStarts.get(event.pointerId); // Lookup initial pointer record
        if (!start || start.swiped) {
            return; // Ignore untracked moves or already-triggered swipes
        }
        const dx = event.clientX - start.x; // Horizontal drag delta in CSS px
        const dy = event.clientY - start.y; // Vertical drag delta in CSS px
        if (Math.hypot(dx, dy) < SWIPE_THRESHOLD_PX) {
            return; // Wait until pointer moves past swipe threshold
        }
        start.swiped = true; // Fire at most one swipe per pointer gesture
        if (Math.abs(dx) > Math.abs(dy)) {
            // Horizontal swipe maps to shiftDrive (right) or shiftPark (left)
            this.emit(dx > 0 ? 'shiftDrive' : 'shiftPark', true, dx > 0 ? 1 : -1);
        } else {
            // Vertical swipe maps to gearUp/gearDown and thrustAdjust
            this.emit(dy < 0 ? 'gearUp' : 'gearDown', true, dy < 0 ? 1 : -1);
            this.emit('thrustAdjust', true, dy < 0 ? 1 : -1);
        }
    }

    /**
     * Releases active zone holds and fires tap actions if the pointer did not swipe.
     * @param {PointerEvent} event - Browser pointer up/cancel event.
     */
    handlePointerUp(event) {
        const start = this.pointerStarts.get(event.pointerId); // Retrieve pointer start state
        if (!start) {
            return; // Ignore unknown pointer IDs
        }
        this.pointerStarts.delete(event.pointerId); // Clear pointer record
        // Release held zone actions matching initial zone
        if (start.zone === 'left') {
            this.emit('brake', false, 0); // Release brake
            this.emit('balanceLeft', false, 0); // Release left lean
        } else if (start.zone === 'right') {
            this.emit('throttle', false, 0); // Release throttle
            this.emit('balanceRight', false, 0); // Release right lean
        } else if (start.zone === 'upperMid') {
            this.emit('forward', false, 0); // Release forward walk
            this.emit('push', false, 0); // Release push
        }
        // Treat stationary tap as confirm / release action
        if (!start.swiped && event.type === 'pointerup') {
            this.emit('confirm', true, 1); // Tap confirm
            this.emit('release', true, 1); // Tap slingshot release
        }
    }

    /**
     * Converts mobile device roll angle (`gamma`) into balanceLeft/balanceRight actions.
     * @param {DeviceOrientationEvent} event - Browser device orientation event.
     */
    handleOrientation(event) {
        if (typeof event.gamma !== 'number') {
            return; // Ignore sensors that do not supply left-right gamma tilt
        }
        const tiltDeg = event.gamma; // Left-right tilt angle in degrees (-90..90)
        if (tiltDeg < -TILT_DEADZONE_DEG) {
            this.emit('balanceLeft', true, -1); // Tilted left
            this.emit('balanceRight', false, 0); // Clear right lean
        } else if (tiltDeg > TILT_DEADZONE_DEG) {
            this.emit('balanceRight', true, 1); // Tilted right
            this.emit('balanceLeft', false, 0); // Clear left lean
        } else {
            this.emit('balanceLeft', false, 0); // Neutral within deadzone
            this.emit('balanceRight', false, 0); // Neutral within deadzone
        }
    }

    /**
     * Classifies normalized pointer coordinates into upper-middle, left, or right touch zones.
     * @param {number} relX - Normalized horizontal position [0..1].
     * @param {number} relY - Normalized vertical position [0..1].
     * @returns {'upperMid'|'left'|'right'} Screen touch zone name.
     */
    classifyZone(relX, relY) {
        // Upper-middle band triggers forward/push gestures without blocking side zones
        if (relY < 0.4 && relX >= 0.3 && relX <= 0.7) {
            return 'upperMid'; // Upper-middle touch zone
        }
        // Left vs right half split for brake/throttle and balanceLeft/balanceRight
        return relX < 0.5 ? 'left' : 'right';
    }

    /**
     * Detaches all DOM event listeners cleanly.
     */
    destroy() {
        window.removeEventListener('keydown', this.onKeyDownBound); // Remove keydown
        window.removeEventListener('keyup', this.onKeyUpBound); // Remove keyup
        window.removeEventListener('deviceorientation', this.onTiltBound); // Remove tilt listener
        if (this.canvas) {
            this.canvas.removeEventListener('pointerdown', this.onPointerDownBound); // Remove pointerdown
            this.canvas.removeEventListener('pointermove', this.onPointerMoveBound); // Remove pointermove
            this.canvas.removeEventListener('pointerup', this.onPointerUpBound); // Remove pointerup
            this.canvas.removeEventListener('pointercancel', this.onPointerUpBound); // Remove pointercancel
        }
    }
}
