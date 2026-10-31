# Examples

One small app per supported setup. Each builds against the workspace packages and is tested in a
browser against its production build (`pnpm e2e:examples` from the repository root).

| Example                                    | Port | Shows                                                                  |
| ------------------------------------------ | ---- | ---------------------------------------------------------------------- |
| [vanilla](vanilla)                         | 4301 | ES modules with Vite, DOM custom content; `cdn.html` without a bundler |
| [react](react)                             | 4302 | Hooks, anchors, React content with app context, StrictMode             |
| [vue](vue)                                 | 4303 | Composables, `v-tour`, component and slot content, Lucide Vue icons    |
| [nextjs-app-router](nextjs-app-router)     | 4304 | Client tour shell in the root layout, steps across routes, page tour   |
| [nextjs-pages-router](nextjs-pages-router) | 4305 | Tour in `_app.tsx`, `getServerSideProps` page, page tour               |
| [nuxt](nuxt)                               | 4306 | Plugin, tour in `app.vue`, steps across pages, server data             |
| [tanstack-router](tanstack-router)         | 4307 | Tour in the root route, a slow route loader                            |
| [tanstack-start](tanstack-start)           | 4308 | Server rendering, server functions, stylesheet via `head()`            |

Run one:

```sh
pnpm install
pnpm build                                        # build the packages first
pnpm --filter @tourvane/example-nuxt dev          # or build + preview
```

In this monorepo the examples depend on the packages with `workspace:*`; in your own project, use
the published versions.
