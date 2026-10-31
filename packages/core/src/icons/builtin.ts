import type { SvgIconDefinition } from '../types';

/*
 * Built-in icons: 24px grid, 2px stroke, currentColor. Each one is a plain data literal (no
 * function calls), so bundlers drop every icon you do not import.
 */
export const arrowLeft: SvgIconDefinition = {
  nodes: [
    ['path', { d: 'M19 12H5' }],
    ['path', { d: 'm12 19-7-7 7-7' }],
  ],
};
export const arrowRight: SvgIconDefinition = {
  nodes: [
    ['path', { d: 'M5 12h14' }],
    ['path', { d: 'm12 5 7 7-7 7' }],
  ],
};
export const bell: SvgIconDefinition = {
  nodes: [
    ['path', { d: 'M6 16v-5a6 6 0 1 1 12 0v5l2 2H4z' }],
    ['path', { d: 'M10 21h4' }],
  ],
};
export const chart: SvgIconDefinition = {
  nodes: [
    ['path', { d: 'M4 20h16' }],
    ['path', { d: 'M7 16v-5' }],
    ['path', { d: 'M12 16V7' }],
    ['path', { d: 'M17 16v-8' }],
  ],
};
export const check: SvgIconDefinition = { nodes: [['path', { d: 'M20 6 9 17l-5-5' }]] };
export const checkCircle: SvgIconDefinition = {
  nodes: [
    ['circle', { cx: 12, cy: 12, r: 10 }],
    ['path', { d: 'm8 12 3 3 5-6' }],
  ],
};
export const chevronLeft: SvgIconDefinition = { nodes: [['path', { d: 'm15 18-6-6 6-6' }]] };
export const chevronRight: SvgIconDefinition = { nodes: [['path', { d: 'm9 18 6-6-6-6' }]] };
export const close: SvgIconDefinition = {
  nodes: [
    ['path', { d: 'M18 6 6 18' }],
    ['path', { d: 'm6 6 12 12' }],
  ],
};
export const flag: SvgIconDefinition = {
  nodes: [
    ['path', { d: 'M5 21V4' }],
    ['path', { d: 'M5 4h11l-2 4 2 4H5' }],
  ],
};
export const help: SvgIconDefinition = {
  nodes: [
    ['circle', { cx: 12, cy: 12, r: 10 }],
    ['path', { d: 'M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6' }],
    ['path', { d: 'M12 17h.01' }],
  ],
};
export const info: SvgIconDefinition = {
  nodes: [
    ['circle', { cx: 12, cy: 12, r: 10 }],
    ['path', { d: 'M12 16v-5' }],
    ['path', { d: 'M12 8h.01' }],
  ],
};
export const lightbulb: SvgIconDefinition = {
  nodes: [
    ['path', { d: 'M9 18h6' }],
    ['path', { d: 'M10 21h4' }],
    [
      'path',
      { d: 'M12 3a6 6 0 0 0-3.6 10.8c.4.3.6.8.6 1.2v1h6v-1c0-.4.2-.9.6-1.2A6 6 0 0 0 12 3z' },
    ],
  ],
};
export const play: SvgIconDefinition = { nodes: [['polygon', { points: '8 5 19 12 8 19' }]] };
export const pointer: SvgIconDefinition = { nodes: [['path', { d: 'M5 3l14 7-6 2-2 6z' }]] };
export const sliders: SvgIconDefinition = {
  nodes: [
    ['path', { d: 'M4 7h10' }],
    ['path', { d: 'M18 7h2' }],
    ['path', { d: 'M4 17h4' }],
    ['path', { d: 'M12 17h8' }],
    ['circle', { cx: 16, cy: 7, r: 2 }],
    ['circle', { cx: 10, cy: 17, r: 2 }],
  ],
};
export const sparkle: SvgIconDefinition = {
  nodes: [
    ['path', { d: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z' }],
    ['path', { d: 'M19 17v4' }],
    ['path', { d: 'M17 19h4' }],
  ],
};
export const star: SvgIconDefinition = {
  nodes: [
    [
      'polygon',
      { points: '12 3 14.8 8.9 21 9.6 16.4 14 17.6 20.2 12 17.1 6.4 20.2 7.6 14 3 9.6 9.2 8.9' },
    ],
  ],
};
export const users: SvgIconDefinition = {
  nodes: [
    ['circle', { cx: 9, cy: 8, r: 3.5 }],
    ['path', { d: 'M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6' }],
    ['path', { d: 'M16 4.5a3.5 3.5 0 0 1 0 7' }],
    ['path', { d: 'M18 14.3c2 .8 3 2.9 3 5.7' }],
  ],
};
