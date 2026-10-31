/**
 * `@tourvane/core/icons`: optional built-in icons. Import only the ones you use, or
 * `builtinIcons` for all of them, and pass them to `createTour({ icons })` or `registerIcons()`.
 */
import {
  arrowLeft,
  arrowRight,
  bell,
  chart,
  check,
  checkCircle,
  chevronLeft,
  chevronRight,
  close,
  flag,
  help,
  info,
  lightbulb,
  play,
  pointer,
  sliders,
  sparkle,
  star,
  users,
} from './builtin';

export * from './builtin';

// Listed explicitly (not `import * as`) so that importing one icon never pulls in the rest.
export const builtinIcons = /* @__PURE__ */ Object.freeze({
  arrowLeft,
  arrowRight,
  bell,
  chart,
  check,
  checkCircle,
  chevronLeft,
  chevronRight,
  close,
  flag,
  help,
  info,
  lightbulb,
  play,
  pointer,
  sliders,
  sparkle,
  star,
  users,
});
