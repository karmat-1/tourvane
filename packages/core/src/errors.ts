export type TourvaneErrorCode =
  /** The tour configuration is invalid. Thrown synchronously, never recoverable. */
  | 'INVALID_CONFIG'
  /** A step reference passed to `goTo()` or `start({ at })` does not exist. */
  | 'UNKNOWN_STEP'
  /** A step's target could not be found or never became visible within the timeout. */
  | 'TARGET_NOT_FOUND'
  /** A step's target was removed while the step was showing and no replacement appeared. */
  | 'TARGET_REMOVED'
  /** A `beforeEnter` or `afterLeave` hook threw or rejected. */
  | 'HOOK_FAILED'
  /** Reading or writing persisted progress failed (private mode, quota, custom adapter). */
  | 'STORAGE_FAILED'
  /** `start()` was called where there is no DOM, for example during server rendering. */
  | 'NOT_IN_BROWSER';

export class TourvaneError extends Error {
  readonly code: TourvaneErrorCode;
  /** True when the tour keeps working after the error. */
  readonly recoverable: boolean;
  readonly stepId: string | undefined;
  override readonly cause: unknown;

  constructor(
    code: TourvaneErrorCode,
    message: string,
    options: { recoverable?: boolean; stepId?: string; cause?: unknown } = {},
  ) {
    super(`[tourvane] ${message}`);
    this.name = 'TourvaneError';
    this.code = code;
    this.recoverable = options.recoverable ?? true;
    this.stepId = options.stepId;
    this.cause = options.cause;
  }
}
