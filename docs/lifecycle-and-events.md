# Lifecycle and events

## Statuses

```
            start()                       next() on last step / complete()
   idle ───────────────▶ running ─────────────────────────────────────────▶ completed
    ▲                    │  ▲  │ skip() / close()                               │
    │ stop()             │  │  └──────────────────────────────────▶ dismissed   │
    └────────────────────┘  │                                         │         │
              pause() │     │ resume()                                │         │
                      ▼     │                     start() again ◀─────┴─────────┘
                     paused ┘
   destroy() from any status ──▶ destroyed (terminal)
```

| Status      | Meaning                                                             |
| ----------- | ------------------------------------------------------------------- |
| `idle`      | Created, or stopped with `stop()` (progress kept for resuming)      |
| `running`   | Showing a step (or resolving the first one)                         |
| `paused`    | UI hidden, step kept; `resume()` shows it again on the same page    |
| `completed` | Finished with `next()` on the last step or `complete()`             |
| `dismissed` | Ended by the user: `skip()` or `close()` (button, Escape, backdrop) |
| `destroyed` | Released; every call is a no op                                     |

`state.endReason` tells you why a tour last ended: `complete`, `skip`, `close`, `stop` or `error`
(a start that could not show any step, or a `stop` missing target policy).

## Event order

Starting a tour and moving from step A to step B:

```
start
beforeStep  (null → A)      ← A's beforeEnter runs, A's target is resolved
stepChange  (null → A)

beforeStep  (A → B)         ← B's beforeEnter runs, B's target is resolved
afterStep   (A)             ← A's afterLeave has run
stepChange  (A → B)
```

Ending a tour from step B emits `afterStep (B)` first, then one of `complete`, `skip`, `close` or
`stop`. `destroy()` on an active tour emits `afterStep`, `stop`, then `destroy`.

Guarantees:

- Every step that was shown gets exactly one `stepChange` (entered) and one `afterStep` (left).
- `afterLeave`/`afterStep` for the old step only happen once the new step is certain to show, so a
  failed navigation leaves the current step untouched.
- A `beforeStep` is not always followed by `stepChange`: the navigation can be superseded by a
  newer one, or fail (missing target, failing hook). Superseded navigations emit nothing further.
- `pageChange` never coincides with a step change; entering a step always starts at page 0.
- State listeners (`subscribe`) run before event handlers for the same change.

## Hooks

```ts
{
  id: 'export',
  target: '[data-tour="export"]',
  beforeEnter: async ({ signal }) => {
    openMenu();
    await router.push('/reports'); // a target on another route
  },
  afterLeave: () => closeMenu(),
}
```

`beforeEnter` runs before the target is looked up and is awaited, so it can open menus, switch
tabs or navigate. Its `signal` aborts when the user moves elsewhere first. If it throws, the tour
stays on the current step and emits `error` with `HOOK_FAILED`. `afterLeave` is awaited before the
next step shows; its failures are reported the same way and do not block navigation.

## Missing targets

When a step's target is not in the document (or not visible), the engine waits up to
`missingTarget.timeout` milliseconds (default 3000), watching DOM mutations and anchor
registrations. Meanwhile the previous step stays on screen with `state.pending === true`. If the
target never appears, `missingTarget.action` decides:

| Action   | Behavior                                                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `skip`   | (default) Moves on in the direction of travel. Skipping past the last step completes the tour; skipping before the first leaves the tour where it was |
| `center` | Shows the step as a centered card without a spotlight                                                                                                 |
| `error`  | Stays on the current step                                                                                                                             |
| `stop`   | Stops the tour (`endReason: 'error'`)                                                                                                                 |

Each case emits a recoverable `error` event with `TARGET_NOT_FOUND`. If the first step cannot be
shown at all, `start()` resolves `false` and the tour stops with `endReason: 'error'`.

### Targets that change while a step is showing

Frameworks often replace elements on re-render or route change. When the current target leaves the
document, its card hides immediately and the engine looks for a replacement using the same policy
(an `error` action falls back to `center`, since the step is already showing). If the removal was
caused by a navigation already in flight, for example the next step's `beforeEnter` changing
route, that navigation simply continues.

## Persistence

```ts
createTour({ id: 'onboarding', steps, persistence: {} }); // localStorage, key "tourvane:onboarding"
```

With persistence on, the engine saves `{ version, status, stepId, updatedAt }` on every step change
and when the tour ends (`active`, `completed` or `dismissed`). `start()` resumes from an `active`
record by default; pass `start({ resume: false })` to start over, or `start({ at: 'step-id' })`.

Deciding whether to show a tour is up to you:

```ts
const progress = await tour.loadProgress();
if (!progress || progress.status === 'active') await tour.start();
```

`clearProgress()` forgets it. Any adapter with `getItem`, `setItem` and `removeItem` (sync or
async) works, for example one backed by your API. Storage failures never break a tour; they are
reported as recoverable `STORAGE_FAILED` errors. Without persistence, `stop()` followed by
`start()` still resumes the same step within the page session.

## Replacing steps

`setSteps(steps)` validates and swaps the step list. A running tour stays on the same step id if it
still exists (re-resolving its target with the new configuration), or moves to the step now at its
position.
