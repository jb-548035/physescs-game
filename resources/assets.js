import { PALETTE } from '../js/constants.js';

export const ASSET_MANIFEST = Object.freeze({
    heroMale: { src: null, w: 84, h: 180, placeholder: { shape: 'humanoid', color: PALETTE.AMBER, label: 'Hero (Male)', anim: 'idle-bob', variant: 'male' } },
    heroFemale: { src: null, w: 84, h: 180, placeholder: { shape: 'humanoid', color: PALETTE.BURNT_ORANGE, label: 'Hero (Female)', anim: 'idle-bob', variant: 'female' } },
    mysteryCrate: { src: null, w: 72, h: 72, placeholder: { shape: 'box', color: PALETTE.BROWN, label: 'Mystery Crate', anim: 'pulse' } },
    carDashboard: { src: null, w: 220, h: 96, placeholder: { shape: 'car-dashboard', color: PALETTE.BROWN, label: 'Dashboard POV', anim: 'wobble' } },
    roadSign: { src: null, w: 86, h: 54, placeholder: { shape: 'roundRect', color: PALETTE.GOLD, label: 'School Zone', anim: 'idle-bob' } },
    walkerTightrope: { src: null, w: 74, h: 132, placeholder: { shape: 'humanoid', color: PALETTE.GOLD, label: 'Tightrope Walker', anim: 'walk-cycle', variant: 'male' } },
    balancePole: { src: null, w: 160, h: 16, placeholder: { shape: 'rect', color: PALETTE.BURNT_ORANGE, label: 'Balance Pole', anim: 'wobble' } },
    anchorPost: { src: null, w: 32, h: 100, placeholder: { shape: 'roundRect', color: PALETTE.BROWN, label: 'Anchor', anim: 'none' } },
    gorge: { src: null, w: 1280, h: 360, placeholder: { shape: 'rect', color: PALETTE.DARK_BROWN, label: '', anim: 'none' } }
});
