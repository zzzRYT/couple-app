# Aroom public site

Static HTML, CSS and a small shared contact script; no build step. The pages describe V0 (D+Day, shared calendar, photo feed, anniversaries, reminders, widgets). The home page structure, screenshots and copy are recorded in `docs/app-store/web-landing.md`; screenshots live in `img/screens/<language>/`, and the heading fonts in `fonts/` are subsets made by `tools/site/subset-fonts.sh` (rerun it after changing home page headings). The privacy and deletion copy carries no draft banner; the owner still confirms the wording and the operator line before App Review. `tools/tests/store-readiness.test.mjs` keeps the pages free of room and AI wording.

## Cloudflare Pages setup

- Project: `aroom-site`; production branch: `main`.
- Build command: none. Use the repository root as the root directory and `site` as the build output directory. Alternatively, if the Pages root directory is set to `site`, use `/` as the output directory.
- Add custom domain `aroom.jinjinstar.com` in Pages. At Gabia, point CNAME `aroom` to `aroom-site.pages.dev`. Domain activation and DNS are managed separately from this repository.

## Contact and copy

The public support email is `jinjinstar3@gmail.com`. `contact.js`, `APP_IDENTITY.supportEmail` and the links in the HTML hold the same address, so the contact works without JavaScript; change them together. Review the external request instructions in all three languages when the process is approved. Update all localized pages together after policy review.

Pages: `/`, `/support/`, `/privacy/`, `/delete-account/`; English under `/en/` and Japanese under `/ja/` with the same paths. Preview with `python3 -m http.server --directory site 8000`.

## Invite links

`/i/<code>` is rewritten to the local invite page. The URL and code are bearer secrets, valid for 24 hours and one use; do not enable request-path analytics or logging for this route, and do not send the URL to third parties. Cloudflare access logs must also be configured accordingly. The page links to the App Store and offers an explicit app-open action. Add a verified Google Play listing URL to `i/invite.js` once available. Copy/paste is the fresh-install fallback; carrying a code through install automatically would require a separate deferred deep-link provider and product/privacy decision.

The owner must enable Associated Domains for `com.jinjinstar.aroom.dev` in Apple team `43ZASDF2J7`; register and enable it for the production ID only after the name check. Deploy the association files before testing Universal Links. Replace the placeholder in `.well-known/assetlinks.json` with the SHA-256 fingerprint of the actual release signing certificate (including the Play App Signing certificate if applicable), e.g. `keytool -list -v -keystore <release-keystore>`, and add entries for any separately signed development package. Verify association endpoints over HTTPS with JSON content type and no redirect. The placeholder intentionally cannot verify Android links.
