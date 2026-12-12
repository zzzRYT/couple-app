# Planet shell

A development build exposes a planet tab with the space D+Day and an accessible planet control. The real Aroomi GLB is pending. Objects, the shared bag, reservations, interactions and traces live on the server (`supabase/migrations/20261212000100_planet_play.sql`, contract in `docs/planet-play-contract.md`), so both partners see the same planet.

## Sub-features

- The D+Day pill uses the space anniversary and time zone.
- The planet control offers rotation and zoom accessibility actions.
- For tester accounts only, a development toggle and a test-object button exercise the proposed level and capacity in `specs/003-ai-couple-planet-v1/planet-level.md`; the test object goes into the shared bag and onto the planet.
- A tap on the planet walks Aroomi to that spot along the surface; a small yellow ring marks it until Aroomi arrives, is blocked, or a new tap replaces it. A tap on a placed object walks Aroomi up to it and selects it for the action buttons without running the action. A drag or a pinch turns or zooms the camera instead. The 산책하기 button zooms into a close view behind Aroomi, which follows as the planet rolls under it, and 별 전체 보기 zooms back out. The speed, the reach and the close camera are proposals.
- 보관함 opens the couple's shared bag with 보관 중 / 별에 놓임 tabs, category chips and a name search. 들고 나가기 reserves the object on the server and puts it in front of Aroomi; a ring and a text line say whether it can go down there and why not. 45도 돌리기 and 왼쪽으로 45도 turn it, 놓기 commits the spot with the item version, and 취소 leaves the last confirmed spot or the bag unchanged. An object the partner is carrying reads 상대가 사용 중이에요 and cannot be taken.
- Next to a placed object the walk view offers its action (앉기, 켜기/끄기, 열기, 돌보기 or 살펴보기), 옮기기 and 가방에 넣기. The partner sees a trace line such as 상대가 벤치에서 쉬었어요.
- 위에서 꾸미기 switches to top-view decorating with the same bag and server checks: drag the carried object across the planet or tap where it should go, and press 놓기. Switching while carrying asks 가방에 넣고 전환 or 여기 놓고 전환.
- When both partners are on the planet tab, each sees the other's Aroomi move, carry and sit in real time, and the line 상대 아루미도 별에 있어요 appears. The partner's Aroomi disappears when they leave.
- 오브젝트 만들기 (testers only) opens a create panel. A text description or the cropped part of a photo goes to a fake generator, and the sample object is previewed and placed through the shared bag.

## How to get to it (user POV)

- Sign in to a space in a development build and select the 감자별 tab.
- Design reference: P01 and P02 in https://claude.ai/artifact/M2WFQCFnVzoWbHNhJPCz5X.

## Driving it with aroom.mjs

Preconditions:

- Run `node .claude/skills/verify-aroom/aroom.mjs launch --fresh` and `node .claude/skills/verify-aroom/aroom.mjs session --space 2025-06-29`.
- Run `node .claude/skills/verify-aroom/aroom.mjs drive planet` to complete the profile and open the tab. The planet accessibility label appears.
- When already signed in on home, run `node .claude/skills/verify-aroom/aroom.mjs drive planet-open` to open the same tab.
- Run `node .claude/skills/verify-aroom/aroom.mjs shot planet/01-day` to capture the current screen.
- Run `node .claude/skills/verify-aroom/aroom.mjs drive planet-walk` to enter the walk view. The 별 전체 보기 button appears.
- Run `node .claude/skills/verify-aroom/aroom.mjs drive planet-walk-step` to tap the ground at the lower left. Aroomi walks there and faces that way.
- Run `node .claude/skills/verify-aroom/aroom.mjs drive planet-overview` to zoom back out. The 산책하기 button appears and Aroomi stays where it walked.
- Bag and carry (from the walk view): `drive planet-bag-open` opens the bag, `drive planet-bag-carry` carries the bench out, `drive planet-carry-place` turns it and puts it down, and `drive planet-sit` sits on it. The planet accessibility label then counts one object.
- Top view: from the walk view, `drive planet-top-carry` switches to 위에서 꾸미기 and takes the chair from the bag; next to the bench it reads 다른 물건이나 밭과 너무 가까워요. `drive planet-top-place` taps a free spot, which moves the chair there, and puts it down.
- Partner: on a second simulator signed in as the partner (`AROOM_VERIFY_HOME` set to its own folder), `drive planet-open` shows 상대 아루미도 별에 있어요 while the first user is on the tab. `drive planet-bag-open` while the first user carries the bench shows 벤치 · 상대가 사용 중이에요; `drive planet-bag-close` closes it.
- Text (tester accounts): run `node .claude/skills/verify-aroom/aroom.mjs drive planet-create-text`, which stops at the preview, then `node .claude/skills/verify-aroom/aroom.mjs drive planet-create-place`. The planet accessibility label then counts one more object.
- Photo: run `node .claude/skills/verify-aroom/aroom.mjs drive planet-create-photo`, which picks the first library photo and stops in the system crop editor. `node .claude/skills/verify-aroom/aroom.mjs drive planet-create-photo-crop` confirms the crop and shows the cropped part in the panel. Then run `node .claude/skills/verify-aroom/aroom.mjs drive planet-create-photo-send` and `node .claude/skills/verify-aroom/aroom.mjs drive planet-create-place`.

## Gotchas

- 사진 찍기 cannot be driven on a simulator. A simulator has no camera, so the button shows 사진을 가져오지 못했어요. Verify the camera on a physical device.
- The system photo picker and crop editor are driven by their own labels: library cells read `사진, <date>` and the crop editor's confirm button reads `Choose`.
- The create panel's text field shares its words with its label, so the flow taps the second match.
- The test space from `session --space 2025-06-29` is past 365 days, so the planet starts at level 3. A new space starts with the eight starter objects in the bag and none on the planet.
- Until the planet play migration is deployed to Aroom-dev, drive these flows against a local stack: build with the local URL and publishable key, create both users with the local admin API and sign in through the same `aroom-dev://auth-callback` link (see the local-stack note in this skill's history, PR https://github.com/zzzRYT/couple-app/pull/62).
- The bag lists every object with its own 들고 나가기 button, so the flows pick the furniture chip and the button below the object's name. Typing into 이름 찾기 is avoided: Maestro's Enter key types ㅋ on the Korean keyboard.
- Sitting lasts three seconds and the simulator draws a frame only every few seconds, so the sitting pose may not show in a shot; the partner's trace line proves the interaction.
- The test-object button is disabled while a save runs and drops taps during that time, so wait for the object count in the planet accessibility label between taps.
- On the iOS 26.5 simulator used for S1, a GL synchronization workaround displays the planet and its temporary Aroomi; see the V1 rendering research for its limits.
- The simulator draws the scene on the CPU and shows a new frame only every few seconds. Wait about fifteen seconds before a shot. A tapped walk advances on the frames that are drawn, so Aroomi reaches the spot only after several seconds there. The zoom and the walking motion cannot be judged there.
- The layout and tab icon need Claude Design review. Verify drag, pinch, walking, reduced motion, frame rate and first-show time on a physical device.
