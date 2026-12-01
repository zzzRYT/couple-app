# Couple feed

The 피드 tab is a photo feed that only the two partners see. A post is one to ten photos with an optional caption, tags, place, weather and mood; each partner can like it, comment on it, and delete their own post. The calendar marks the days that have posts and leads to the anniversaries list, which no longer has a tab. The plan and its sources are in `specs/002-couple-dday-v0/feed.md` (V0-F20, V0-F19-AC-11).

## Sub-features

- The tab bar is 홈, 달력, 피드, 설정.
- The feed tab keeps the tab bar. One opened post (a photo tapped in 날짜별, or a calendar post) is full screen without it; the back control at the top left returns to the feed, or to the calendar when a calendar post opened it. Each post leads with its photo edge to edge, then the actions, the writer and date, the caption and 댓글 쓰기.
- The feed lists posts newest first, ten at a time, and ends with 모두 확인했어요. Each card reserves the photo's height from its stored size.
- The first 올리기 asks for photo consent: the photo is stored privately, only the two see it, and the partner sees it. 동의하고 올리기 records it per user and goes on to the picker; 나중에 only goes back to the feed. The server refuses a post from a user without consent.
- 올리기 picks up to ten library photos and opens 새 게시물 in two steps. The photo step keeps one ratio for the post (1:1, 4:5, 원본), slides a photo to choose its crop, puts stickers and text on it (drawn into the uploaded JPEG), and reorders or removes photos. The write step (다음) takes the caption, tags, a place with recent places, weather, mood and the post date; 공유하기 uploads each photo straight to Storage and finishes the post.
- A post of several photos swipes sideways with an n/전체 counter and dots; the card shows the place beside the date, weather and mood glyphs, and tags not already in the caption.
- The heart, or a double tap on the photo, likes a post. 댓글 N개 opens the thread.
- The calendar marks a day that has posts, lists up to three of them under that day's events, and opens the tapped post full screen on the feed tab; its back control returns to the calendar.
- 기념일 보기 beside the chosen day's date opens the anniversaries list as a pushed screen with a back control.

## How to get to it (user POV)

- Sign in to a space and tap the 피드 tab, the third of four.
- No design board yet. The copy keys start with `feed.` in `apps/mobile/src/shared/i18n/locales/v0/copy-v0.md`.

## Driving it with aroom.mjs

Preconditions:

- Run `node .claude/skills/verify-aroom/aroom.mjs launch --fresh` and `node .claude/skills/verify-aroom/aroom.mjs session --space <today one year ago>`, so today is the first anniversary and the calendar shows it beside today's posts.
- Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-home` to complete the profile. Home shows the four tabs.
- JPEGs outside the repo for the partner's posts, for example from `/Library/User Pictures` with `sips -s format jpeg -Z 1080 <heic> --out <jpg>`. Twelve or more posts make a second page.

- **Tab bar and empty feed.** On home, `shot feed/01-tab-bar` shows 홈, 달력, 피드, 설정. Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-open`. The feed shows 아직 올린 사진이 없어요; `shot feed/02-empty`.
- **Partner's posts.** Run `node .claude/skills/verify-aroom/aroom.mjs partner --name 하루 --post "<a.jpg>|caption" --post "<b.jpg>|caption"` with one `--post` per photo; caption the newest one 바다 보러 간 날, which the calendar flows look for. It prints "Partner post …" with the stored size for each. Then run `node .claude/skills/verify-aroom/aroom.mjs drive feed-partner`, which passes 연결됐어요, opens the feed tab and pulls to refresh. The newest post leads the feed; `shot feed/03-partner-posts`.
- **Like.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-like`. The heart of the first post makes it 좋아요 1개, takes the like back, and gives it again; `shot feed/04-liked`.
- **Comment.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-comment`. The thread shows 또 가자 under the writer's name; `shot feed/05-comment`.
- **Next page and the end.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-end`. It closes the thread and scrolls until 모두 확인했어요 shows above the tab bar, which only happens after the second page loads; `shot feed/06-end`.
- **Photo consent.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-consent`. The screen 사진을 올리기 전에 takes the feed's place before any picker; `shot feed-consent/01-ask`. Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-consent-later`: the feed is back; `shot feed-consent/02-later`. Run `feed-consent` again, then `node .claude/skills/verify-aroom/aroom.mjs drive feed-consent-agree`, which records the consent, reaches the picker and cancels it. The session user is not asked again.
- **Post several photos.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-post`, which picks the first three library photos and stops on 새 게시물's photo step; `shot feed-composer/02-photos`. Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-compose-decorate` for a sticker and the text 우리 첫 여행 on the first photo; `shot feed-composer/03-decorated`. Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-compose-write`, which goes to the write step and fills the caption, a tag, a place, 맑음 and 설렘; `shot feed-composer/04-write`. Then run `node .claude/skills/verify-aroom/aroom.mjs drive feed-post-send`. The feed returns to the top with the new post, 1/3, under the session user's name; `shot feed-composer/05-my-post`.
- **Post date.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-edit-date`. 게시일 on my post opens the date wheel; `shot feed-date/04-edit-date`.
- **Delete my post.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-delete`, which closes the date sheet and stops on 이 사진을 삭제할까요?; `shot feed/09-delete-confirm`. Then run `node .claude/skills/verify-aroom/aroom.mjs drive feed-delete-confirm`. The post leaves the feed; `shot feed/10-after-delete`.
- **Date piles and one opened post.** Give the partner's posts different dates, three of them today. Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-tiles`: 날짜별 shows one pile per date above the tab bar; `shot feed-date/01-piles`. Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-day` for that date's photos, still with the tab bar; `shot feed-date/02-day`. Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-detail`: the post opens full screen, the tab bar is gone and a back control shows; `shot feed-date/03-post`. Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-detail-comments` to write 나도 좋아 on it; `shot feed-date/05-post-comments`. Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-detail-back`: the date's photos and the tab bar return; `shot feed-date/06-back-to-day`.
- **Calendar day with a post and an anniversary.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-calendar`. Today carries the anniversary row and, under the events, the partner's posts; `shot feed/11-calendar-day`. Then run `node .claude/skills/verify-aroom/aroom.mjs drive feed-calendar-post`. That post opens full screen on the feed tab, without the tab bar; `shot feed/12-from-calendar`.
- **Anniversaries from the calendar.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-anniversaries`. The anniversaries list opens over the tabs with a back control; `shot feed/13-anniversaries`.

## Gotchas

- `partner` makes a new user each time and a space holds two members, so run it once per session, with every `--post` in that one call.
- The feed function refuses a photo that is not a JPEG or is over 2MB; `partner --post` then fails with the status and code.
- A simulator has no camera, and the feed has no 사진 찍기 yet.
- The double tap on a photo cannot be driven here: Maestro's two taps took about 1.2 seconds in total, and the app counts two taps within 300ms. Check it on a physical device.
- The first tap after typing or after a pull to refresh can be lost: the first heart after `feed-partner`, 올리기 in the compose sheet, 댓글 보내기 in a thread, and 저장 on the anniversary form all needed a second tap on the iOS 26.5 simulator. `feed-like`, `feed-post-send`, `feed-comment` and `feed-detail-comments` spend that tap on a plain text first. Not checked on a device.
- While a sheet is open only its own controls are visible to Maestro, so `feed-compose-decorate` taps the text sheet's title, 글자, to spend the tap lost after typing.
- The system picker's confirm button is a check mark named 완료, and it shows 사진, <date> for each library photo.
- Skia's `MakeImageFromEncoded` must be called on `Skia.Image`; passed on its own it throws "Expected ImageFactory", which once left stickers invisible and made 공유하기 fail before any request. `test/skiaMock.tsx` now refuses a detached call too.
- The caption field in `feed-compose-write` is matched as `글 쓰기.*`; Maestro did not match the escaped parentheses of its full label.
- The typed comment matches a wait for its own text while it is still in the field, so the comment flows wait for 첫 댓글을 남겨 보세요. to leave instead.
- The write step's 공유하기 is both the nav action and a footer button; `feed-post-send` taps the first after a tap on plain text.
- `partner --post` agrees to the photo notice for the partner before posting, as the app's consent screen would.
- `partner --post` sends no date, so its posts all land on today. 날짜별 needs posts on several dates, written with `postDate` in the request body.
- As of 2026-12-01 Aroom-dev lacks the feed date migration (`20261130000200_v0_feed_post_date.sql`), so 날짜별, an opened post and posting fail there. The 2026-12-01 evidence came from an isolated local stack, where signed photo URLs name the Docker-internal host and need rewriting to the host port.
- Photo URLs are signed for five minutes. A shot taken long after the last load can show an empty photo box until the next refresh.
