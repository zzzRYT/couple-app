# Couple feed

A development build opens a photo feed that only the two partners see. A post is one photo with an optional caption; each partner can like it, comment on it, and delete their own post. The plan and its sources are in `specs/003-ai-couple-planet-v1/feed.md`.

## Sub-features

- The home header shows 피드 열기 only when the V1 flag is on.
- The feed lists posts newest first, ten at a time, and ends with 모두 확인했어요. Each card reserves the photo's height from its stored size.
- 올리기 picks a library photo, shrinks it to 1080px wide on the device and posts it with a caption.
- The heart, or a double tap on the photo, likes a post. 댓글 N개 opens the thread.

## How to get to it (user POV)

- Sign in to a space in a development build and tap the picture icon at the right of the home header.
- No design board yet. The copy keys start with `feed.` in `apps/mobile/src/i18n/locales/v1/`.

## Driving it with aroom.mjs

Preconditions:

- Run `node .claude/skills/verify-aroom/aroom.mjs launch --fresh` and `node .claude/skills/verify-aroom/aroom.mjs session --space 2025-01-01`.
- Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-home` to complete the profile. Home shows the 피드 열기 icon in its header.
- JPEGs outside the repo for the partner's posts, for example from `/Library/User Pictures` with `sips -s format jpeg -Z 1080 <heic> --out <jpg>`. Twelve or more posts make a second page.

- **Empty feed.** On home, `shot feed/01-home-entry` shows the picture icon in the header. Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-open`. The feed shows 아직 올린 사진이 없어요; `shot feed/02-empty`.
- **Partner's posts.** Run `node .claude/skills/verify-aroom/aroom.mjs partner --name 하루 --post "<a.jpg>|caption" --post "<b.jpg>|caption"` with one `--post` per photo. It prints "Partner post …" with the stored size for each. Then run `node .claude/skills/verify-aroom/aroom.mjs drive feed-partner`, which passes 연결됐어요, opens the feed and pulls to refresh. The newest post leads the feed; `shot feed/03-partner-posts`.
- **Like.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-like`. The heart of the first post makes it 좋아요 1개, takes the like back, and gives it again; `shot feed/04-liked`.
- **Comment.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-comment`. The thread shows 또 가자; `shot feed/05-comment`.
- **Next page and the end.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-end`. It closes the thread and scrolls until 모두 확인했어요 shows, which only happens after the second page loads; `shot feed/06-end`.
- **Post a photo.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-post`, which picks the first library photo and types a caption in the compose sheet; `shot feed/07-compose`. Then run `node .claude/skills/verify-aroom/aroom.mjs drive feed-post-send`. The feed returns to the top with the new post under the session user's name; `shot feed/08-my-post`.
- **Delete my post.** Run `node .claude/skills/verify-aroom/aroom.mjs drive feed-delete`, which stops on 이 사진을 삭제할까요?; `shot feed/09-delete-confirm`. Then run `node .claude/skills/verify-aroom/aroom.mjs drive feed-delete-confirm`. The post leaves the feed; `shot feed/10-after-delete`.

## Gotchas

- `partner` makes a new user each time and a space holds two members, so run it once per session, with every `--post` in that one call.
- The feed function refuses a photo that is not a JPEG or is over 2MB; `partner --post` then fails with the status and code.
- A simulator has no camera, and the feed has no 사진 찍기 yet.
- The double tap on a photo cannot be driven here: Maestro's two taps took about 1.2 seconds in total, and the app counts two taps within 300ms. Check it on a physical device.
- While a sheet is open only its own controls are visible to Maestro, so the sheet's 올리기 is the only match in `feed-post-send`.
- The caption field in `feed-post` is matched as `글 쓰기.*`; Maestro did not match the escaped parentheses of its full label.
- Photo URLs are signed for five minutes. A shot taken long after the last load can show an empty photo box until the next refresh.
