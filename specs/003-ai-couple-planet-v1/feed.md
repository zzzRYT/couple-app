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

- **사진 저장(2026-11-29)**: 피드 사진을 서버에 저장한다. `OQ-06`의 "법률 검토 전에는 사진을 서버로 보내지 않는다"에 대한 예외이며, development 빌드와 Aroom-dev에만 적용한다. 사진 바이트는 DB에 넣지 않고 Storage에 두고, DB 행에는 객체 경로와 크기만 둔다.
- **출시 전에 남은 것**: 법률 검토(`OQ-06`), 사진 처리 동의 화면, App Store 개인정보 표의 사진 항목(`docs/app-store/README.md`). 이 셋이 끝나기 전에는 플래그를 development 밖으로 넓히지 않는다.

## 받아들임 기준 (V1-F18 커플 피드)

| ID | 기준 |
| --- | --- |
| V1-F18-AC-01 | V1 플래그가 꺼진 빌드에서는 홈에 피드 입구가 없고, 피드 경로를 직접 열어도 홈으로 돌아간다. |
| V1-F18-AC-02 | 사진과 글(0~300자)을 올리면 두 사람의 피드 맨 위에 보인다. 행은 Storage 객체 경로와 사진 크기를 가진다. 사진이 저장되기 전의 행은 보이지 않는다. |
| V1-F18-AC-03 | 커플이 아닌 사람은 피드를 읽거나 쓸 수 없다. 앱 역할은 피드 테이블에 직접 접근하지 못한다. |
| V1-F18-AC-04 | 최신순으로 10개씩 보여 주고 커서로 다음 쪽을 잇는다. 다음 커서가 없을 때만 끝이다. |
| V1-F18-AC-05 | 카드는 저장된 사진 크기로 높이를 먼저 잡는다. 비율은 3:4에서 1.91:1 사이다. |
| V1-F18-AC-06 | 하트나 사진 두 번 누르기로 좋아요를 하고 바로 반영한다. 실패하면 되돌린다. 두 번 누르기는 좋아요를 취소하지 않는다. |
| V1-F18-AC-07 | 게시물마다 댓글(1~200자)을 쓰고, 쓴 사람만 자기 댓글을 지운다. |
| V1-F18-AC-08 | 쓴 사람만 게시물을 지운다. 지우면 바로 피드에서 사라지고, 사진 객체를 지운 뒤 행을 지운다. 행 없는 객체는 남지 않는다. |
| V1-F18-AC-09 | 올리기 전에 기기에서 사진을 지원 비율로 자르고 너비 1080px로 줄인다. 서버는 사진을 다시 인코딩해 EXIF와 위치를 없앤다. |
| V1-F18-AC-10 | 빈 피드, 불러오기 실패, 오프라인 상태를 각각 보여 준다. 새로 고침이 실패하면 화면에 있던 것을 유지한다. |

## 가져온 것

| 규칙 | 이 앱에서 |
| --- | --- |
| R1 | 카드 순서는 머리(아바타·이름·날짜), 사진, 좋아요와 댓글 수, 글이다. 날짜는 머리에 두어 한 줄을 줄였다. 댓글 미리 보기는 두지 않고 댓글 수를 누르면 시트가 열린다. |
| R2 | 글은 300자까지(자체 결정). 125자를 넘으면 앞부분과 "더 보기"를 보인다(`captionPreview`). |
| R3 | 기기에서 3:4~1.91:1로 가운데를 자르고 너비 1080px로 줄인 뒤 JPEG 품질 0.8로 저장한다(`uploadPlan`, `upload.ts`). 작은 사진은 키우지 않는다. 서버는 너비 1080px, 4백만 화소, 2MB를 다시 확인한다. |
| R4 | 서버가 사진 너비·높이를 행에 저장하고, 카드는 그 값으로 높이를 계산한다(`mediaHeight`). 값이 깨졌으면 정사각형으로 잡는다. |
| R5, R16 | 끝에서 화면 두 개만큼 남았을 때 다음 쪽을 부른다(`onEndReachedThreshold` 2). 한 쪽은 10개다(자체 결정). |
| R6 | 커서는 마지막 게시물의 `<id>@<createdAt>`이고 서버는 한 개 더 읽어 다음 쪽이 있는지 안다(`pageOf`). 앱은 커서를 저장하지 않는다. |
| R9 | 흐린 미리 보기 대신 사진 칸을 `surface2` 색으로 채워 둔다. |
| R10 | 새 글은 당겨서 새로 고칠 때만 가져온다. 자동으로 맨 위로 올리지 않는다. |
| R11, R12 | 하트와 두 번 누르기(300ms, 자체 결정). 좋아요는 바로 반영하고 실패하면 되돌린다. 요청은 순서대로 보내 빠르게 여러 번 눌러도 마지막 상태로 끝난다. |
| R13, R14 | 카드를 `memo`로 감싸 좋아요 하나가 카드 하나만 다시 그리게 했다. 한 번에 3개씩 그리고 창은 화면 7개 분량이다. 측정값은 PR에 적는다. |
| R15 | 마지막 쪽 뒤에 "모두 확인했어요"를 보인다. 빈 피드와 실패 화면은 자체 문구다. |

## 데이터와 삭제

- `feed_post`는 공간, 쓴 사람, 글, 객체 경로(`<spaceId>/feed/<postId>.jpg`), 바이트 수, 너비, 높이를 가진다. `feed_like`와 `feed_comment`는 게시물에 달린다.
- 행의 상태는 대기(`ready_at` 없음) → 보임 → 삭제됨(`deleted_at`) → 행 없음 순으로만 간다. 행을 먼저 만들고 객체를 올리며, 지울 때는 객체를 먼저 지우고 행을 지운다. 그래서 행 없는 객체가 생기지 않는다. 요청이 중간에 끊기면 `lifecycle-sweep`이 삭제된 게시물과 한 시간 넘게 대기 중인 올리기를 마저 지운다.
- 앱은 피드 테이블과 객체를 직접 읽지 못한다. `feed` Edge Function이 커플인지 확인하고 5분짜리 서명 URL을 준다. 화면에 있던 URL이 만료되면 앱이 같은 범위를 다시 받는다.
- 객체는 기존 비공개 버킷 `home-cover`의 `<spaceId>/feed/` 아래에 둔다. 공간 삭제와 계정 삭제가 이미 `<spaceId>/` 아래를 모두 지우므로 삭제 경로를 바꾸지 않았다. 피드의 용량 제한이나 수명이 커버와 달라지면 버킷을 나눈다.
- 사진은 요청 본문에 base64로 실어 한 번에 올린다. 1080px JPEG에는 충분하다. 영상이나 원본 크기를 다루게 되면 서명 업로드 URL로 바꾼다.

## 버린 것

| 버린 것 | 이유 |
| --- | --- |
| 공개 공유, 팔로우, 탐색, 순위, 광고, 스토리 | 가정에 따라 두 사람만 본다. |
| 영상, 필터와 편집, 여러 장 올리기, 사진 찍기 | 범위 밖이다. 사진 찍기는 시뮬레이터에서 확인할 수 없어 뒤로 미뤘다. |
| 캐시 먼저 보여 주기(R7), 사진 미리 받기(R8), 백그라운드 미리 받기 | `expo-image`와 저장 계층이 없다. 의존성을 늘리지 않았다. 느리다는 측정이 나오면 넣는다. |
| `getItemLayout` | 글 길이에 따라 카드 높이가 달라 미리 알 수 없다(R16). |
| 실시간 반영, 알림 | 상대의 새 글은 새로 고침으로 본다. 알림은 범위 밖이다. |
| 신고 | 신고 화면이 V0에서 꺼져 있고 대상 값에 피드가 없다. 출시 전에 정한다. |
| 상대 시간("3분 전") | 공개 자료에서 규칙을 확인하지 못했다. 날짜를 보인다. |

## 디자인 결정이 필요한 것

홈의 피드 입구 위치와 아이콘, 카드 모양, 빈 화면 그림, 하트 애니메이션, 탭으로 올릴지 여부. 지금은 기존 컴포넌트와 문구 말투만 따랐다. iPhone 탭은 다섯 개까지라 여섯 번째 탭 대신 홈 머리에 입구를 두었다.
