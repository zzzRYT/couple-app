# Planet shell

A development build exposes a planet tab with the space D+Day and an accessible planet control. Aroomi is the v4 potato GLB (board C13) with its scarf, Idle/Walk/Happy clips and the 13 C14 faces. Objects, the shared bag, reservations, interactions and traces live on the server (`supabase/migrations/20261212000100_planet_play.sql`, contract in `docs/planet-play-contract.md`), so both partners see the same planet.

## Sub-features

- The D+Day pill uses the space anniversary and time zone.
- The planet control offers rotation and zoom accessibility actions.
- For tester accounts only, a development toggle and a test-object button exercise the proposed level and capacity in `specs/003-ai-couple-planet-v1/planet-level.md`; the test object goes into the shared bag and onto the planet.
- A tap on the planet walks Aroomi to that spot along the surface; a small yellow ring marks it until Aroomi arrives, is blocked, or a new tap replaces it. A tap on a placed object walks Aroomi up to it and selects it for the action buttons without running the action. A drag or a pinch turns or zooms the camera instead. The 산책하기 button zooms into a close view behind Aroomi, which follows as the planet rolls under it, and 별 전체 보기 zooms back out. The speed, the reach and the close camera are proposals.
- 보관함 opens the couple's shared bag with 보관 중 / 별에 놓임 tabs, category chips and a name search. 들고 나가기 reserves the object on the server and puts it in front of Aroomi; a ring and a text line say whether it can go down there and why not. 45도 돌리기 and 왼쪽으로 45도 turn it, 놓기 commits the spot with the item version, and 취소 leaves the last confirmed spot or the bag unchanged. An object the partner is carrying reads 상대가 사용 중이에요 and cannot be taken.
- Next to a placed object the walk view offers its action (앉기, 켜기/끄기, 열기, 돌보기 or 살펴보기), 옮기기 and 가방에 넣기. The partner sees a trace line such as 상대가 벤치에서 쉬었어요.
- 위에서 꾸미기 switches to top-view decorating with the same bag and server checks: drag the carried object across the planet or tap where it should go, and press 놓기. Switching while carrying asks 가방에 넣고 전환 or 여기 놓고 전환.
- When both partners are on the planet tab, each sees the other's Aroomi move, carry and sit in real time, and the line 상대 아루미도 별에 있어요 appears. The partner's Aroomi disappears when they leave.
- The PlanetDock above the tab bar holds 밭 · 꾸미기 · 아루미 · 보관함; the round 산책하기 button sits at the planet's lower right. A pill under the D+Day shows the couple's shared 감자 and 별조각. Farm state lives on the server (`supabase/migrations/20261213000100_planet_farm.sql`).
- 밭 turns on farm mode: a tap on open ground stakes a plot at once and Aroomi walks over to till it; a spot too close to a plot or object reads 다른 물건이나 밭과 너무 가까워요. Next to a plot the line shows its stage and time left, with 심기 and 밭 치우기 for an empty plot, 물 주기 for a growing one and 거두기 for a ripe one; a tapped ripe plot is harvested in any mode, and 다 거두기 walks to every ripe plot in turn. A new planet has two tilled plots; its first four plantings ripen in one minute and give three potatoes each. Watering cuts a quarter of every growing plot's time once and starts a two-hour cooldown both partners share.
- 꾸미기 lists every object with its potato price (가진 것 for owned ones) and 별조각 1개 → 감자 30개; 얻기 asks first, then puts the object in the shared bag. 아루미 opens the wardrobe: 기본 스카프 and 아무것도 안 입기 are free, 잠옷 and 왕자 옷 cost potatoes, and each partner picks their own outfit.
- 마음 전하기 (or a tap on one's own Aroomi) opens the note sheet of board C15: one of twelve fixed phrases and/or one of twelve pixel emoji, left with 아루미에게 맡기기. Each person keeps one note (a new one replaces it) in `planet_note` (`supabase/migrations/20261214000100_planet_note.sql`); nothing is typed and nothing sends a notification. The next time the partner opens the planet, their Aroomi plays the matching face and gesture under a bubble with the sender's name and age, and the note counts as delivered. The partner answers once with an emoji from the same sheet, which reaches the sender the same way. When both are on the planet, the words and emoji appear at once over the sender's Aroomi through presence. The sheet's 아루미 몸짓 row plays one of ten gestures (인사, 씩씩 and others) on one's own Aroomi, which the partner sees too.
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
- Run `node .claude/skills/verify-aroom/aroom.mjs drive planet-walk-step` to tap the ground right of Aroomi. Aroomi walks there and faces that way.
- Run `node .claude/skills/verify-aroom/aroom.mjs drive planet-overview` to zoom back out. The 산책하기 button appears and Aroomi stays where it walked.
- Bag and carry (from the walk view): `drive planet-bag-open` opens the bag, `drive planet-bag-carry` carries the bench out, `drive planet-carry-place` turns it and puts it down, and `drive planet-sit` sits on it. The planet accessibility label then counts one object.
- Top view: from the walk view, `drive planet-top-carry` switches to 위에서 꾸미기 and takes the chair from the bag; next to the bench it reads 다른 물건이나 밭과 너무 가까워요. `drive planet-top-place` taps a free spot, which moves the chair there, and puts it down.
- Partner: on a second simulator signed in as the partner (`AROOM_VERIFY_HOME` set to its own folder), `drive planet-open` shows 상대 아루미도 별에 있어요 while the first user is on the tab. `drive planet-bag-open` while the first user carries the bench shows 벤치 · 상대가 사용 중이에요; `drive planet-bag-close` closes it.
- Farm (from the overview): `drive planet-farm` turns on farm mode, `drive planet-farm-till` taps open ground below the starter plots and waits until Aroomi has tilled it, `drive planet-farm-plant` plants it, and `drive planet-farm-harvest` waits for the one-minute first crop and harvests it. The balance pill then reads 감자 3.
- Shop and wardrobe: `drive planet-shop` opens 꾸미기 and `drive planet-shop-buy` gets the pine tree for 12 potatoes (it needs the 12 from four first harvests). `drive planet-wardrobe` opens 아루미 from the overview.
- Notes (local stack, two simulators as in Partner): as the first user `drive planet-note-open` then `drive planet-note-leave`; the bubble 보고 싶어 with the heart shows over Aroomi and 다음에 열면 아루미가 …에게 전해 줄게요 appears. The partner's `drive planet-open` delivers it: the partner's Aroomi turns shy under the first user's bubble. The partner's `drive planet-note-reply` answers with the heart, and the first user sees it the next time the tab opens.
- Gestures: `drive planet-gesture-hello` and `drive planet-gesture-fume` play 인사 and 씩씩 (the angry face) on one's own Aroomi.
- Text (tester accounts): run `node .claude/skills/verify-aroom/aroom.mjs drive planet-create-text`, which stops at the preview, then `node .claude/skills/verify-aroom/aroom.mjs drive planet-create-place`. The planet accessibility label then counts one more object.
- Photo: run `node .claude/skills/verify-aroom/aroom.mjs drive planet-create-photo`, which picks the first library photo and stops in the system crop editor. `node .claude/skills/verify-aroom/aroom.mjs drive planet-create-photo-crop` confirms the crop and shows the cropped part in the panel. Then run `node .claude/skills/verify-aroom/aroom.mjs drive planet-create-photo-send` and `node .claude/skills/verify-aroom/aroom.mjs drive planet-create-place`.

## Gotchas

- The 꾸미기 catalog fills the sheet to 90% of the screen, so only a strip just under the status bar closes it; tap the point `50%,9%`. The confirmation is a system alert above the sheet: Maestro's text match finds the list's 얻기 buttons instead, so the flows tap the alert's 얻기 by point.
- A star piece has no way to be earned in V1; on a local stack, set `planet_wallet.star_pieces` and call `public.notify_space(space_id, 'planet', '{}')` so the app refetches. Testers also get a 개발용 별조각 +1 button.
- Harvest and watering notices last three seconds and the simulator redraws the scene only every few seconds, so a shot right after a harvest can still show the ripe crop.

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
- Emotes on the simulator: the GL canvas lags the React Native overlay by several seconds, so a note bubble (an overlay) can show and vanish before Aroomi appears in a shot. Burst-capture (`simctl io screenshot` every second for about 25 s): the face and gesture keep playing for 26 drawn frames, so they show after the bubble. Two partners who have not walked stand on the same start spot and their faces flicker through each other; walk one away first. In the walk view the camera stays behind Aroomi, so faces only show while Aroomi still faces the start direction.
- The first tap after a scroll or a selection in the note sheet is often lost; the flows spend a tap on the 아루미 몸짓 header, and a capture script checks `planet_note` in the local database and retaps 아루미에게 맡기기 when no row appeared. A tap on one's own Aroomi opens the note sheet, so a ground tap aimed near Aroomi can open it instead of walking.
- The layout and tab icon need Claude Design review. Verify drag, pinch, walking, reduced motion, frame rate and first-show time on a physical device.
