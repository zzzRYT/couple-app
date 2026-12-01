# Aroom repository notes for agents

## Verify

- `corepack pnpm verify` runs every check that needs no Docker: lint, typecheck, `deno lint` and `deno check` on `supabase/functions`, unit tests, the admin build, and the repo checks in the table below. `pnpm install` provides Deno, so do not install it separately.
- `corepack pnpm verify:db` starts the local Supabase stack (Docker) and runs pgTAP, the Deno tests, and the Edge Function boot check.
- CI (`.github/workflows/ci.yml`) runs both commands, so a change that passes them locally passes the same gates in CI.
- Runtime verification on an iOS simulator against Aroom-dev is the `verify-aroom` skill (`.claude/skills/verify-aroom/SKILL.md`). It needs macOS, so CI does not run it. Start with `node .claude/skills/verify-aroom/aroom.mjs doctor`.

## Rules and what enforces them

Every row is enforced by a deterministic check that fails the build. A rule with no check does not belong here. When an agent is corrected for a new mistake, add the check first, then the row.

| Rule | Enforced by | Runs in |
| --- | --- | --- |
| The lockfile matches `package.json` (use pnpm, never npm) | `pnpm install --frozen-lockfile` | `pnpm verify` |
| Display text in `apps/mobile/src` `_app/`, `pages/`, `features/`, `entities/` and `shared/ui/` comes from `t()` keys (FR-019) | ESLint `no-restricted-syntax` in `eslint.config.mjs` | `pnpm verify` |
| `apps/mobile/src` imports only lower FSD layers, another slice only through its `index.ts` (entities through `@x/`), and route files in `src/app` only re-export a page | ESLint `fsd/layers` and `fsd/thin-routes` in `tools/eslint/fsd.mjs` | `pnpm verify` |
| Edge Functions type-check and pass `deno lint` | `deno check` and `deno lint` on `supabase/functions` | `pnpm verify` |
| An Edge Function imports only its own folder and `_shared/`, and has an `import_map` in `supabase/config.toml` | `tools/ci/check-functions-imports.mjs` | `pnpm verify` |
| Remote Supabase commands in Markdown go through `tools/supabase/remote.mjs`, never `npx supabase` | `tools/ci/check-docs-supabase.mjs` | `pnpm verify` |
| Each migration header states a rollback or deletion policy | `tools/ci/check-migrations.mjs` | `pnpm verify` |
| Each V0 scenario ID in the spec appears in a test name | `tools/tests/traceability.test.mjs` | `pnpm verify` |
| The `verify-aroom` build points at Aroom-dev and drops any Aroom-prod value | `.claude/skills/verify-aroom/aroom.test.mjs` | `pnpm verify` |
| Each `verify-aroom` feature file keeps the map's four sections, is linked from its README, and drives only flows that exist | `.claude/skills/verify-aroom/aroom.test.mjs` | `pnpm verify` |
| Every Edge Function boots in the Edge Runtime | `tools/ci/check-functions-boot.mjs` | `pnpm verify:db` |
| Every plpgsql function in `public` resolves the functions and columns it uses (no unknown function, no ambiguous column) | `supabase/tests/plpgsql_check.test.sql` | `pnpm verify:db` |
| A `public` function is executable by PUBLIC, `anon` or `authenticated` only when it is listed in the allowlist | `supabase/tests/function_grants.test.sql` | `pnpm verify:db` |
| A PR that changes UI declares it and attaches current evidence | `.github/scripts/design-review-check.mjs` | `design-review` workflow |
| No secrets in commits | gitleaks | `secret-scan` workflow |
