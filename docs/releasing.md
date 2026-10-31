# Releasing and versioning

## Versioning

The three packages (`@tourvane/core`, `@tourvane/react`, `@tourvane/vue`) follow
[semantic versioning](https://semver.org) and are released together with the same version
number. The adapters declare `@tourvane/core` as a peer dependency with a caret range
(`^0.1.0` for 0.1.x).

The public API is:

- everything exported from the package entry points and their TypeScript types;
- the stylesheet's CSS variables;
- the class names and data attributes listed in [styling](styling.md#classes);
- event names, payloads and their documented order;
- the persisted progress format (`version: 1`).

While the version is `0.x`, a minor release (`0.2.0`) may contain breaking changes; patch releases
never do. From `1.0.0`, breaking changes only happen in major releases.

## Migration notes

Every breaking change gets an entry in [CHANGELOG.md](../CHANGELOG.md) under **Breaking**, with
before and after code. Deprecated APIs keep working for at least one minor release and log a
development warning that names the replacement. If the persisted progress format ever changes,
the engine will read the previous version and ignore unknown ones (it already ignores malformed
records).

## Release checklist

1. Update `version` in `packages/core`, `packages/react` and `packages/vue` (same number).
2. Move the changes under **Unreleased** in `CHANGELOG.md` to the new version.
3. Verify locally (or rely on CI, which runs the same):
   ```sh
   pnpm install --frozen-lockfile
   pnpm check          # format, lint, typecheck, unit tests, build, pack:check, size
   pnpm e2e            # playground: Chromium, Firefox, WebKit, mobile
   pnpm e2e:examples   # all eight framework examples
   ```
4. Inspect the dry run output: `pnpm pack:check` packs the exact tarballs into `.pack/`, runs
   `publint` and `@arethetypeswrong/cli`, installs them into a fresh project, and imports them as
   ESM, CJS and with TypeScript (`bundler` and `node16` resolution).
5. Dry run the publish itself (pnpm requires a clean, committed working tree, as it does for a
   real publish):
   ```sh
   pnpm -r --filter "./packages/*" publish --dry-run --access public
   ```
6. Publish (requires an npm account with access to the `@tourvane` scope):
   ```sh
   pnpm -r --filter "./packages/*" publish --access public
   ```
   pnpm replaces `workspace:` ranges with real version ranges in the published manifests.
7. Tag the release (`git tag v0.1.0 && git push --tags`) and create a GitHub release from the
   changelog entry.

## Before the first release

- The npm names `@tourvane/core`, `@tourvane/react` and `@tourvane/vue` were unclaimed when this
  repository was created; the `@tourvane` organization must be created on npm before publishing.
- The packages point at https://github.com/karmat-1/tourvane (`repository`, `homepage`, `bugs`);
  keep these in sync if the repository moves.
- Consider publishing from CI with npm provenance (`--provenance`) so consumers can verify where a
  release was built.
