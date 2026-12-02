# 커플 피드 조사와 계획

**가정(오너가 답하지 않음)**: 피드는 커플 두 사람만 본다. 공개 공유, 팔로우, 탐색, 순위, 광고, 스토리는 만들지 않는다.

인스타그램 홈 피드의 동작을 공개 자료에서만 관찰해 규칙과 수치로 옮기고, 이 앱에 가져올 것과 버릴 것을 정한다. 앱을 디컴파일하거나 긁지 않았고, 에셋과 코드를 가져오지 않았다.

## 조사 한계

- `instagram-engineering.com`은 연결을 거부했다. "Making Instagram.com faster" 1편과 3편은 번역 미러로 읽었으므로 수치는 원문과 다시 맞춰 봐야 한다.
- `help.instagram.com`은 본문이 비어 보여 같은 글을 `facebook.com/help/instagram/<id>`로 읽었다.
- 기기에서 앱을 직접 관찰하지 않았다.

## 관찰한 규칙

| # | 주제 | 관찰한 규칙과 수치 | 출처 |
| --- | --- | --- | --- |
| R1 | 카드 구성 | 위에서부터 머리(아바타·이름), 사진, 동작 줄, 좋아요, 글, 날짜, 댓글 순이다. 웹 화면 한 사람의 관찰이다. | [ishadeed](https://ishadeed.com/article/inspect-element-curiosity/) |
| R2 | 글 | 글은 2,200자까지이고 앞의 125자쯤만 보인 뒤 "더 보기"가 붙는다. 공식 출처는 없다. | [Sendible](https://www.sendible.com/insights/instagram-character-limit) |
| R3 | 사진 비율 | 너비는 최대 1080px이다. 비율이 1.91:1에서 3:4 사이면 그대로 두고, 벗어나면 지원 비율로 자른다. 3:4는 2025년 5월부터이고 그전에는 4:5였다. | [도움말](https://www.facebook.com/help/instagram/1631821640426723), [9to5Mac](https://9to5mac.com/2025/05/29/instagram-changes-standard-photo-aspect-ratio/) |
| R4 | 자리 잡기 | 사진이 오기 전에 저장된 너비·높이로 칸 높이를 먼저 잡아 화면이 밀리지 않게 한다. 인스타그램의 말이 아닌 일반 규칙이다. | [web.dev](https://web.dev/articles/optimize-cls) |
| R5 | 다음 쪽 | 다음 묶음은 한가할 때 미리 요청하고, 끝에 가까워지면 우선순위를 올린다. 끝에서 다음 쪽을 기다리는 시간이 56% 줄었다. | [1편 미러](https://tech-in-japan.github.io/articles/468227/index.html) |
| R6 | 커서 | 커서 방식이 가장 효율적이다. 다음 커서가 없을 때 끝이고, 짧은 쪽을 끝으로 보지 않는다. | [Graph API](https://developers.facebook.com/docs/graph-api/results) |
| R7 | 캐시 먼저 | 저장해 둔 피드를 바로 보여 주고 새 데이터로 바꾼다. 캐시 위에서 한 좋아요는 새 데이터 위에 다시 적용한다. | [3편 미러](https://tech-in-japan.github.io/articles/472336/index.html) |
| R8 | 사진 불러오기 | 사진은 피드 순서대로 한 장씩 미리 받는다. 한꺼번에 받지 않는다. | [1편 미러](https://tech-in-japan.github.io/articles/468227/index.html), [Krieger](https://speakerdeck.com/mikeyk/secrets-to-lightning-fast-mobile-design) |
| R9 | 자리표시 | 페이스북은 200바이트쯤, 42×42px 이하의 흐린 미리 보기를 응답에 넣는다. 인스타그램의 방식은 확인하지 못했다. | [Meta](https://engineering.fb.com/2015/08/06/android/the-technology-behind-preview-photos/) |
| R10 | 새로 고침 | 자동으로 맨 위로 올리는 것은 뜻밖이라고 판단했다. 새 글은 사용자가 고를 때만 보여 준다. | [Instagram](https://about.instagram.com/blog/announcements/new-posts-button-to-improve-instagram-feed) |
| R11 | 좋아요 | 사진을 두 번 누르거나 하트를 눌러 좋아요를 한다. 취소는 하트로 한다. 두 번 누르기가 취소하지 않는다는 것은 이 글에서 미룬 추론이다. | [도움말](https://www.facebook.com/help/instagram/459307087443937) |
| R12 | 먼저 반영 | 좋아요와 댓글은 요청이 가는 동안 바로 반영한다. | [Krieger](https://speakerdeck.com/mikeyk/secrets-to-lightning-fast-mobile-design) |
| R13 | 프레임 | 60fps에서 한 프레임은 16.67ms이고 120Hz에서는 8ms이다. 실제로 쓸 수 있는 메인 스레드 시간은 8~10ms다. | [React Native](https://reactnative.dev/docs/performance), [WWDC21](https://developer.apple.com/videos/play/wwdc2021/10147/), [Meta](https://engineering.fb.com/ios/delivering-high-scroll-performance) |
| R14 | 목록 | 무거운 일은 칸을 묶기 전에 하고, 묶을 때는 가볍게 한다. | [Meta](https://engineering.fb.com/android/fast-rendering-news-feed-on-android) |
| R15 | 끝과 오프라인 | 다 보면 "모두 확인했습니다"를 보여 준다. 오프라인에서는 받아 둔 피드를 그대로 보여 준다. | [Instagram](https://about.instagram.com/blog/announcements/introducing-youre-all-caught-up-in-feed), [Digital Trends](https://www.digitaltrends.com/phones/instagram-offline-f8-2017/) |
| R16 | FlatList | 기본값은 `initialNumToRender` 10, `windowSize` 21, `onEndReachedThreshold` 2다. `getItemLayout`은 높이를 미리 알 때만 측정을 건너뛴다. | [React Native](https://reactnative.dev/docs/optimizing-flatlist-configuration), [VirtualizedList](https://reactnative.dev/docs/virtualizedlist) |

확인하지 못한 것: 한 쪽의 크기와 끝에서 얼마나 떨어져 다음 쪽을 부르는지, 상대 시간 표기, 글이 접히는 줄 수, 하트 애니메이션 시간, 댓글 시트 동작, 빈 피드·실패 문구, 올리기 압축 설정.

## 오너 결정

- **사진 저장(2026-11-29)**: 피드 사진을 서버에 저장한다. 사진 바이트는 DB에 넣지 않고 Storage에 두고, DB 행에는 객체 경로와 크기만 둔다.
- **프로덕션에 넣는다(2026-11-29)**: 피드는 V1(감자별)이 아니라 지금 제품의 기능이다. 플래그 없이 모든 빌드에서 켜진다.
- **탭과 달력(2026-11-29)**: 피드는 자기 탭을 갖는다. 기념일은 탭 막대에서 빠지고 달력에서 연다. 달력은 게시물을 올린 날을 표시하고 그날의 게시물을 보여 준다.
- **사진 동의**: 오너가 2026-12-01에 "동의 필요"로 정했다. 처음 사진을 올리려는 사람에게 동의 화면을 보이고, 동의를 사람마다 `feed_photo_consent_event`에 기록한다(`ai_consent_event`와 같은 모양, 안내문 버전 `feed-photo-v1`). 동의가 없는 사람의 게시물은 `feed_post`의 트리거가 `CONSENT_REQUIRED`로 거부하므로 어떤 경로로도 올릴 수 없다. 거절해도 피드는 볼 수 있다. 철회 화면은 없고, 기록은 계정이 지워질 때 함께 지워진다.
- **오너가 정할 것**: App Store 개인정보 표에 사진을 더해 제출하는 일(`docs/app-store/README.md`에 적어 둠), 신고 기능 없이 내도 되는지. 두 사람만 보는 콘텐츠라 공개 신고 대상은 아니라고 보았지만 법률 검토는 하지 않았다.

## 받아들임 기준

기준은 [spec.md](./spec.md)의 User Story 14(`V0-F20-AC-01`~`12`)와 `V0-F19-AC-11`(달력에서 기념일 열기)에 있다. 테스트 이름이 같은 ID를 쓴다.

## 가져온 것

| 규칙 | 이 앱에서 |
| --- | --- |
| R1 | 카드 순서는 머리(아바타·이름·날짜), 사진, 좋아요와 댓글 수, 글이다. 날짜는 머리에 두어 한 줄을 줄였다. 댓글 미리 보기는 두지 않고 댓글 수를 누르면 시트가 열린다. |
| R2 | 글은 300자까지(자체 결정). 125자를 넘으면 앞부분과 "더 보기"를 보인다(`captionPreview`). |
| R3 | 고른 사진을 짧은 변 1440px의 편집용 JPEG로 바꾼다(`pickPhotos`). 올릴 때 게시물 비율(1:1, 4:5, 원본=첫 사진의 3:4~1.91:1)로 자른 자리에 스티커와 글자를 Skia로 그려 너비 1080px JPEG(품질 0.85)로 만든다(`renderPhoto`). 작은 사진은 키우지 않는다. 서버는 4백만 화소, 2MB, JPEG 형식을 다시 확인한다. |
| R4 | 서버가 사진 너비·높이를 행에 저장하고, 카드는 그 값으로 높이를 계산한다(`mediaHeight`). 값이 깨졌으면 정사각형으로 잡는다. |
| R5, R16 | 끝에서 화면 두 개만큼 남았을 때 다음 쪽을 부른다(`onEndReachedThreshold` 2). 한 쪽은 10개다(자체 결정). |
| R6 | 커서는 마지막 게시물의 `<id>@<createdAt>`이고 서버는 한 개 더 읽어 다음 쪽이 있는지 안다(`pageOf`). 앱은 커서를 저장하지 않는다. |
| R9 | 흐린 미리 보기 대신 사진 칸을 `surface2` 색으로 채워 둔다. |
| R10 | 새 글은 당겨서 새로 고칠 때만 가져온다. 자동으로 맨 위로 올리지 않는다. |
| R11, R12 | 하트와 두 번 누르기(300ms, 자체 결정). 좋아요는 바로 반영하고 실패하면 되돌린다. 요청은 순서대로 보내 빠르게 여러 번 눌러도 마지막 상태로 끝난다. |
| R13, R14 | 카드를 `memo`로 감싸 좋아요 하나가 카드 하나만 다시 그리게 했다. 한 번에 3개씩 그리고 창은 화면 7개 분량이다. 측정값은 PR에 적는다. |
| R15 | 마지막 쪽 뒤에 "모두 확인했어요"를 보인다. 빈 피드와 실패 화면은 자체 문구다. |

## 데이터와 삭제

- `feed_post`는 공간, 쓴 사람, 글, 태그, 장소, 날씨, 기분, 첫 사진의 객체 경로(`<spaceId>/feed/<postId>.jpg`), 바이트 수, 너비, 높이를 가진다. 두 번째 사진부터는 `feed_post_photo`(자리 1~9, `<spaceId>/feed/<postId>-<n>.jpg`)에 있다. 첫 사진을 `feed_post`에 둔 덕에 예전 게시물과 예전 앱이 그대로 동작한다. `feed_like`와 `feed_comment`는 게시물에 달린다.
- 행의 상태는 대기(`ready_at` 없음) → 보임 → 삭제됨(`deleted_at`) → 행 없음 순으로만 간다. 행을 먼저 만들고 객체를 올리며, 지울 때는 객체를 먼저 지우고 행을 지운다. 그래서 행 없는 객체가 생기지 않는다. 요청이 중간에 끊기면 `lifecycle-sweep`이 삭제된 게시물과 한 시간 넘게 대기 중인 올리기를 마저 지운다.
- 앱은 피드 테이블과 객체를 직접 읽지 못한다. `feed` Edge Function이 커플인지 확인하고 6시간짜리 서명 URL을 준다(R2로 옮긴 사진은 같은 시간 안에서 같은 URL인 R2 presigned GET). 앱은 게시물마다 처음 받은 URL을 기기에 두고 유효한 동안 다시 써서 이미지 캐시가 맞게 한다. 화면에 있던 URL이 만료되면 앱이 같은 범위를 다시 받는다.
- 객체는 `<spaceId>/feed/` 키로 비공개 R2 버킷에 둔다(R2 비밀값이 설정된 뒤). 그 전에 올린 사진과 비밀값이 없는 서버에서는 비공개 버킷 `home-cover`의 같은 경로에 있다. 게시물 삭제, 정리 작업, 공간 삭제, 계정 삭제는 양쪽을 모두 지운다. 전환과 옮기기는 [feed-r2](../../docs/feed-r2.md)에 있다.
- 올리기는 세 번의 호출이다. `POST /spaces/:id/posts`(`photoCount`와 글 필드)가 대기 행과 사진마다 서명 업로드 URL(R2) 또는 토큰(Storage)을 주고, 앱이 바로 올린 뒤 `POST /spaces/:id/posts/:postId/ready`가 사진마다 크기와 JPEG 형식만 확인하고 메타데이터 세그먼트를 잘라(디코드와 다시 인코딩 없음) 게시물을 보이게 한다. 사진 하나라도 잘못되면 그 게시물의 객체와 행을 모두 지운다. 첫 사진의 작은 사본(짧은 변 440px, `<postId>.thumb.jpg`)도 앱이 그려 같은 방식으로 올리고, 목록 응답의 `thumbUrl`로 날짜 타일과 달력 행에 쓴다. 작은 사본은 선택이라, 없거나 잘못되면 그것만 지우고 `thumbUrl`은 첫 사진 URL이 된다. 예전 앱의 base64 한 장 올리기도 같은 메타데이터 제거로 받는다.
- 스티커와 글자는 별도 데이터가 아니라 올리는 사진에 그려 넣는다. 이미 설치된 Skia로 편집 화면과 올릴 사진을 같은 장면(`PhotoScene`)에서 그리므로 새 네이티브 모듈이 없고, 피드·날짜별 묶음·달력·예전 앱 어디서나 같게 보인다.

## 버린 것

| 버린 것 | 이유 |
| --- | --- |
| 공개 공유, 팔로우, 탐색, 순위, 광고, 스토리 | 가정에 따라 두 사람만 본다. |
| 영상, 필터, 사람 태그, 사진 찍기, DM | 범위 밖이다. 사진 찍기는 시뮬레이터에서 확인할 수 없어 뒤로 미뤘다. |
| 위치 권한, 지도, 날씨 API | 장소는 직접 쓰거나 최근 장소에서 고르고, 날씨와 기분은 정해진 아이콘에서 고른다. |
| 캐시 먼저 보여 주기(R7), 사진 미리 받기(R8), 백그라운드 미리 받기 | `expo-image`와 저장 계층이 없다. 의존성을 늘리지 않았다. 느리다는 측정이 나오면 넣는다. |
| `getItemLayout` | 글 길이에 따라 카드 높이가 달라 미리 알 수 없다(R16). |
| 실시간 반영, 알림 | 상대의 새 글은 새로 고침으로 본다. 알림은 범위 밖이다. |
| 신고 | 신고 화면이 V0에서 꺼져 있고 대상 값에 피드가 없다. 오너가 정한다. |
| 상대 시간("3분 전") | 공개 자료에서 규칙을 확인하지 못했다. 날짜를 보인다. |

## 탭, 달력, 기념일

- 탭 막대는 홈·달력·피드·설정이다. 피드 탭 그림은 추억을 뜻하도록 작은 하트를 얹은 앨범 두 권을 탭 그림 규격(`tools/icons/build-tab-icons.mjs`)으로 그린 것이고, Android도 같은 그림을 쓴다.
- 달력은 보이는 달의 게시물을 `feed` 함수에서 읽는다. 다음 달 2일(UTC)에서 거꾸로 읽는 커서(`monthCursor`)로 시작해 그 달 1일보다 이른 게시물이 나오면 멈춘다(`monthLoaded`). 한 달에 200개까지만 읽는다. 게시물의 날짜는 공간 시간대의 달력 날짜다(`postDate`, `postsByDate`). 달력에 올 때마다 다시 읽고, 읽기에 실패하면 전에 읽은 것을 둔다.
- 달력에서 게시물을 누르면 피드 탭이 그 게시물의 시각에서 시작한다(`cursorAt`). 커서는 서버가 주는 `<id>@<createdAt>`과 같은 모양이고, 앱이 가장 큰 id를 넣어 "이 시각부터 거꾸로"를 뜻하게 한다. 서버 코드는 바꾸지 않았다.
- 기념일 목록은 탭이 아니라 달력의 고른 날 제목 옆 "기념일 보기"와 홈의 "전체 보기"가 여는 화면이다. 경로 `/anniversaries`는 그대로다.

## 프로덕션 반영 순서

저장소를 main에 합친 뒤 오너가 Aroom-prod에 아래 순서로 반영한다. 앱보다 서버가 먼저여야 한다. 명령은 `docs/remote-supabase-setup.md`의 방식을 따른다.

1. `node tools/supabase/remote.mjs prod db push`로 마이그레이션 `20261129000100_v0_feed.sql`(`feed_post`, `feed_like`, `feed_comment`와 함수)과 `20261130000200_v0_feed_post_date.sql`(`post_date` 열과 날짜 함수), `20261201000100_v0_feed_photo_consent.sql`(사진 동의 기록과 동의 없는 올리기를 거부하는 트리거), `20261202000100_v0_feed_photos.sql`(여러 장 사진과 태그·장소·날씨·기분)을 적용한다. 아직 올라가지 않은 앞선 마이그레이션이 있으면 함께 적용된다. 달력 반응 마이그레이션 `20261130000100_v0_calendar_reaction.sql`이 먼저 올라가 있으면 `20261129000100`이 그보다 앞 번호라 `db push`가 멈추므로, `--dry-run`으로 목록을 확인한 뒤 `--include-all`을 붙여 적용한다. 두 기능은 같은 함수를 고치지 않아 순서가 바뀌어도 결과가 같다. 되돌리기는 각 파일 머리의 `rollback`에 있다.
2. `node tools/supabase/remote.mjs prod functions deploy feed`로 새 함수를 배포하고, `node tools/supabase/remote.mjs prod functions deploy lifecycle-sweep`으로 다시 배포한다(피드 사진 정리가 더해졌다).
3. Storage는 새로 만들 것이 없다. 기존 비공개 버킷 `home-cover`의 `<spaceId>/feed/` 아래를 쓴다. 새 비밀값도 없다. 뒤의 R2 전환은 [feed-r2](../../docs/feed-r2.md#반영-순서)의 순서를 따른다.
4. App Store Connect의 App Privacy에 Photos or Videos를 더하고 심사 메모를 `docs/app-store/review-notes.txt`로 바꾼다.
5. 앱을 배포한다. OTA로 나갈 수 있는지는 `docs/ota.md`의 fingerprint 규칙으로 확인한다. 이 변경은 네이티브 의존성을 더하지 않았다.

Aroom-dev에는 PR #101 때 같은 내용이 `20261129000100`으로 이미 들어가 있다. 버전 번호가 같고 이름만 `v1_feed`에서 `v0_feed`로 바뀌었다.

## 디자인 결정이 필요한 것

피드 탭 그림, 카드 모양, 빈 화면 그림, 하트 애니메이션, 달력 칸의 사진 표시와 달력의 "기념일 보기" 위치. 지금은 기존 컴포넌트와 문구 말투만 따랐고 디자인 보드가 없다. 피드 문구도 Claude Design 보드에 없어 `copy-v0.md`에 직접 넣었다.

## 측정 (2026-11-29, Aroom-dev, iPhone 17 Pro 시뮬레이터 iOS 26.5, Release development 빌드)

- **용량**: 게시물 15개에 객체 15개, 합계 3,082,268바이트였다. 한 장 평균 205KB이고 가장 작은 것이 65KB, 가장 큰 것이 365KB다. 시뮬레이터 기본 사진(4032×3024)은 기기에서 1080×810으로 줄어 365KB로 저장됐다.
- **고아 객체**: 게시물 하나를 지우자 행과 객체가 함께 15개에서 14개가 됐다. 테스트 계정을 지운 뒤에는 그 공간의 피드 행과 `<spaceId>/` 아래 객체가 모두 0개였다.
- **스크롤**: 14개를 모두 불러온 목록을 위아래로 12번 튕기며 화면을 녹화하고 프레임 간격을 쟀다(`simctl recordVideo`는 화면이 바뀔 때만 프레임을 남긴다). 두 번 잰 값은 중앙값 16.7ms, p95 20.0~21.7ms, p99 33.3ms, 최대 66.7ms, 평균 59.7~60.4fps다. 25ms를 넘긴 프레임은 4.0~4.6%인데, 첫 측정에서 그중 62%는 스크롤이 멈추는 구간이라 화면이 바뀌지 않아 생긴 값이다. 스크롤 중간에는 43~62ms 끊김이 12번 튕기는 동안 5번 있었다.
- **한계**: 시뮬레이터는 60Hz이고 Mac의 CPU로 그린다. 120Hz 기기의 8.3ms 예산과 끊김의 원인은 확인하지 못했다. 기기에서 프로파일러로 다시 재야 한다.
- **확인하지 못한 것**: 사진 두 번 누르기는 시뮬레이터에서 몰 수 없었다. Maestro의 두 번 누르기는 전체 1.2초쯤 걸렸고 앱은 300ms 안의 두 번을 센다. 단위 테스트로만 확인했다.
