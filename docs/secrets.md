# Secrets

Set server secrets only with `supabase secrets set`, per project through `node tools/supabase/remote.mjs dev|prod secrets set …`. Never put keys in the app, repository, logs, pull requests, or chat. The example environment file contains empty values only. Use a dedicated Console workspace with a spending limit for the Anthropic key.

## Supabase projects

Aroom-dev and Aroom-prod each have their own values ([remote Supabase setup](remote-supabase-setup.md#3-서버-비밀)). Generate dev values fresh; never copy a production secret into Aroom-dev.

- Access tokens live only in untracked files with mode `600`: `~/.config/aroom/supabase-dev.env` (Aroom-dev) and `~/.config/aroom/supabase.env` (Aroom-prod), one `SUPABASE_ACCESS_TOKEN=` line each. Each token is scoped to its own project, so neither can change the other project.
- The `lifecycle-sweep` cron job reads its key from each project's Vault (`lifecycle_sweep_service_role_key`), not from a file.

## Account deletion (US10)

The `account` function refuses a deletion with `503 PROVIDER_NOT_CONFIGURED`, before anything is deleted, when the secrets for the person's sign-in provider are missing. They are not required for development; they are required before release (gate G18).

- Sign in with Apple token revoke: `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (the `.p8` key with Sign in with Apple enabled, PEM text) and `APPLE_CLIENT_ID` (the app's bundle ID). Without them every Apple account deletion is refused.
- Kakao unlink (hidden like Kakao sign-in): `KAKAO_UNLINK_ENABLED=true` and `KAKAO_ADMIN_KEY`. Off by default.
- Optional `ACCOUNT_CREDENTIAL_KEY`: seals the Apple refresh token kept from sign-in until account deletion (and its 24-hour retry copy), and keys the password attempt counter. Without it the key is derived from the service-role key, so rotating that key makes stored tokens unreadable: those accounts confirm with Apple again (`V0-del-apple-more`), in-flight retries record `APPLE_TOKEN_EXPIRED`, and attempt counts restart.

## Feed photos (R2)

Feed photos live in a private Cloudflare R2 bucket per project once these four Supabase function secrets are set ([feed-r2.md](feed-r2.md)); without them the feed keeps using Supabase Storage, and a partial set stops the functions with `MISSING_SERVER_CONFIG`. `feed`, `lifecycle-sweep` and `account` read them. They never go into the app, EAS or CI: the app only receives presigned URLs.

- `FEED_R2_ENDPOINT`: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`.
- `FEED_R2_BUCKET`: `aroom-feed-dev` on Aroom-dev, `aroom-feed` on Aroom-prod.
- `FEED_R2_ACCESS_KEY_ID`, `FEED_R2_SECRET_ACCESS_KEY`: R2 token `aroom-feed-dev-r2` / `aroom-feed-r2`, Object Read & Write on that bucket only. Never reuse the Hot Updater token.

Keep them in an untracked mode-`600` file (`~/.config/aroom/feed-r2-dev.env`, `feed-r2.env`) and set them with `node tools/supabase/remote.mjs dev|prod secrets set --env-file <file>`. The migration script (`tools/feed-r2/migrate.ts`) reads the same file plus a second mode-`600` file with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Rotate a token by creating a new one, setting the secrets, then deleting the old token.

## OTA updates

Hot Updater ([ota.md](ota.md)) keeps its credentials in the EAS `preview` environment as sensitive variables, where `eas env:exec preview` hands them to the CLI and the OTA workflow. They never go into the app, the repository or a GitHub secret.

- `HOT_UPDATER_CLOUDFLARE_API_TOKEN`: Cloudflare account API token `aroom-hot-updater-d1`, D1 Edit.
- `HOT_UPDATER_CLOUDFLARE_R2_ACCESS_KEY_ID`, `HOT_UPDATER_CLOUDFLARE_R2_SECRET_ACCESS_KEY`: R2 token `aroom-hot-updater-r2`, object read and write on the `aroom-hot-updater` bucket only. The Worker holds the same pair as its secrets `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`; rotate both places together.
- `EXPO_PUBLIC_HOT_UPDATER_API_KEY` (`preview` and `production`): the client key every update request sends in `x-api-key`. It ships inside the app, so it only gates the Worker; revoke or add keys with `hot-updater api-key`. EAS builds of preview and production fail without it.

A local `apps/mobile/.env.hotupdater` with the first three also works; `.env*` is ignored.

## Analytics

- `GOOGLE_SERVICE_INFO_PLIST` (EAS file variable, `development` and `preview` = Firebase `aroom-dev`, `production` = `aroom-prod`): the `GoogleService-Info.plist` of the variant's Firebase project ([analytics.md](analytics.md)). It ships inside the app and can only send events. The repository ignores `GoogleService-Info*.plist`; a local build reads an untracked `apps/mobile/GoogleService-Info.dev.plist`. A build stops when the plist's `BUNDLE_ID` does not match its variant, and EAS preview and production builds stop without one. A build without it sends nothing to GA.
- `EXPO_PUBLIC_POSTHOG_TOKEN` (`development`, `preview` and `production`): the project token of PostHog project `Aroom` (Settings > Project > Project token, starts with `phc_`). It ships inside the app and can only send events, never read them. A build or OTA bundle without it sends no analytics. Preview bundles are promoted to production as is, so preview carries the same token. Never use a personal API key (`phx_`) here. It goes once PostHog is removed after the GA dual run ([analytics.md](analytics.md#posthog-제거)).
