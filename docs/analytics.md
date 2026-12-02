# 사용 통계: PostHog에서 Google Analytics 4(Firebase)로

앱 사용 통계를 PostHog에서 GA4(Google Analytics for Firebase)로 옮긴다. Firebase SDK는 네이티브 모듈이라 OTA로는 못 들어가고, **다음 네이티브 App Store 빌드(원격 푸시와 같은 빌드)** 에서 시작한다. 그 빌드부터 2주 동안은 같은 이벤트를 PostHog와 GA 둘 다로 보내고(병행 운영), 그 뒤 PostHog를 뺀다.

설계와 근거는 2026-12-02 설계 리포트(`cpl-ga-design`)이고, 소유자 결정 D1~D9 가운데 D1~D7·D9를 이 문서가 따른다. D8(`invite_accepted`를 PostHog에 먼저 OTA로)은 따로 진행한다.

## 동작

- **SDK**: `@react-native-firebase/app`·`@react-native-firebase/analytics` 27.2.0(같이 올린다). RNFB 27은 iOS에 Firebase를 Swift Package Manager로만 넣고 SPM은 동적 프레임워크가 필요해서 `expo-build-properties`의 `ios.useFrameworks: 'dynamic'`이 Podfile 전체에 걸린다. `static`이나 `disableSPM`은 pod install이 실패한다.
- **IDFA 없음**: analytics plugin의 `ios.withoutAdIdSupport`가 Podfile에 `$RNFirebaseAnalyticsWithoutAdIdSupport = true`를 넣어 `FirebaseAnalytics` 대신 `FirebaseAnalyticsCore`(AdSupport 없음)를 링크한다. 그래서 ATT 프롬프트가 없다.
- **수집 설정**: `apps/mobile/firebase.json`이 빌드 때 Info.plist에 들어간다. 자동 수집(first_open, session_start, user_engagement, app_update 등)은 켜고, 광고 저장·광고 사용자 데이터·광고 개인화·광고 네트워크 등록·IDFV·자동 화면 이름은 끈다. 바꾸면 네이티브 재빌드가 필요하다. 앱은 시작할 때 `setConsent`로 광고 동의 세 가지를 한 번 더 거부한다.
- **User-ID 없음**: `setUserId`는 부르지 않는다. GA가 쓰는 식별자는 설치마다 만드는 앱 인스턴스 ID뿐이고 계정과 연결하지 않는다.
- **목적지**: `GoogleService-Info.plist`의 `BUNDLE_ID`가 곧 목적지다. `.dev` 번들(development·preview·testflight 프로필)은 Firebase `aroom-dev`, App Store 번들(production 프로필)은 `aroom-prod`로 간다. JS가 목적지를 고르지 않으니 preview 번들을 production으로 promote해도 섞이지 않는다. PostHog 쪽은 예전처럼 `environment` 속성으로 나눈다.
- **코드**: `apps/mobile/src/shared/lib/analytics.ts`. `track()`이 PostHog에는 지금 이름 그대로, GA에는 `gaEvent()`가 바꾼 이름으로 보낸다. `setUserProperty()`는 GA에만 보낸다(PostHog는 사람 프로필을 만들지 않음). plist 없이 만든 빌드는 Firebase 기본 앱이 없어서 GA 호출이 실패하는데, 그 실패는 삼키고 PostHog는 그대로 보낸다.

## plist는 어디서 오나

`GoogleService-Info.plist`의 API 키는 앱에 실려 나가는 공개 값이지만(PostHog 토큰·Supabase publishable key와 같은 급) [secrets.md](secrets.md) 관례대로 저장소에 두지 않는다. `.gitignore`가 `GoogleService-Info*.plist`를 막는다.

- **EAS 빌드**: EAS **file 환경 변수** `GOOGLE_SERVICE_INFO_PLIST`. `development`·`preview` 환경에는 `aroom-dev`의 plist, `production` 환경에는 `aroom-prod`의 plist. EAS는 빌드 때 파일을 내려받고 변수에 그 경로를 넣는다.
- **로컬 빌드**: `apps/mobile/GoogleService-Info.dev.plist`(`.dev` 번들) 또는 `apps/mobile/GoogleService-Info.plist`(`APP_VARIANT=production`). 소유자 기기에만 두고, 경로를 바꾸려면 `GOOGLE_SERVICE_INFO_PLIST`를 준다.
- **빌드 가드**(`apps/mobile/app.config.ts`, 테스트는 `tools/tests/release-config.test.mjs`):
  - plist가 있으면 그 `BUNDLE_ID`가 이 빌드의 번들 ID와 같아야 한다. dev 빌드에 prod plist, App Store 빌드에 dev plist가 들어가면 config 단계에서 멈춘다.
  - EAS의 preview·production 빌드(TestFlight 포함)는 plist가 없으면 멈춘다. EAS development 빌드는 없어도 된다.
- **plist가 없을 때**(CI, plist 없는 로컬 빌드, EAS development): `@react-native-firebase/app` plugin과 `ios.googleServicesFile`을 빼서 prebuild가 성공한다. analytics plugin과 `useFrameworks: 'dynamic'`은 그대로라 링크되는 네이티브 코드(그리고 Hot Updater fingerprint)는 같고, 앱은 GA에 아무것도 보내지 않는다. `pnpm verify`는 plist 없이 돈다.
- OTA 번들은 plist와 무관하다. `hot-updater.config.ts`의 `checkBundleEnv`에 더할 것이 없다.

## 이벤트

값은 문자열 리터럴 유니언이나 개수만 받는다. 코드·이메일·이름·날짜·글 내용은 타입에 못 들어가고, 개수는 0~10으로 잘라 보낸다(10 = 10 이상). 화면 조회는 보내지 않는다.

| 앱 이름(PostHog) | GA4 이벤트 | 파라미터 | 붙는 곳 |
|---|---|---|---|
| `signup_completed` | `sign_up`(권장 이벤트) | `method`: apple·email, `path`: created_space·joined_space | 프로필 저장으로 가입을 마칠 때 |
| `invite_shared` | `share`(권장 이벤트) | `content_type`: invite, `method`: share·copy, `surface`: invite_screen·home_card | 초대 화면·홈 카드에서 공유·복사 |
| `invite_opened` | `invite_opened` | 없음 | 앱이 `/i/CODE` 링크로 열릴 때(보조 지표) |
| `invite_accepted` | `invite_accepted` | `entry`: link·code | 초대 수락이 성공했을 때 |
| `couple_connected` | `couple_connected` | `role`: creator·joiner | 연결 완료 화면 |
| `anniversary_added` | `anniversary_added` | `kind`: preset·custom | 새 기념일 저장(편집 제외) |
| `event_created` | `event_created` | `nights`: 0~10(0 = 당일) | 새 일정 저장(편집 제외) |
| `reaction_added` | `reaction_added` | `target`: event | 일정에 반응을 붙일 때(떼기는 제외) |
| `comment_added` | `comment_added` | `target`: event·post | 일정·피드 댓글 |
| `post_created` | `post_created` | `photo_count`: 1~10, `has_caption`·`decorated`(태그·장소·날씨·기분 중 하나라도): yes·no | 피드 글 올리기 성공 |
| `feed_view_changed` | `feed_view_changed` | `view`: list·tiles | 피드 목록·날짜별 보기 전환 |
| `widget_opened` | `widget_opened` | 없음 | 위젯을 눌러 앱이 열릴 때(D7). 위젯 링크에 붙은 `from=widget`으로 가린다 |

- 사용자 속성: `couple_state`(solo·connected). 스냅샷의 멤버 수가 바뀔 때마다 갱신한다.
- 자동 수집이 대신하는 것: PostHog의 `Application Installed/Updated/Opened/Backgrounded` → GA의 `first_open`·`app_update`·`session_start`·`user_engagement`.
- PostHog도 같은 이벤트를 받는다. 새 파라미터와 새 이벤트(D8 전에는 `invite_accepted` 포함)도 PostHog에 같이 간다.

### GA에 미리 등록할 커스텀 정의

등록 전 데이터에는 소급되지 않으니 **첫 이벤트 전에**, `aroom-dev`·`aroom-prod` 속성 둘 다에 등록한다(Admin › Custom definitions).

- 이벤트 범위 측정기준(8): `path`, `surface`, `role`, `kind`, `entry`, `target`, `view`, `decorated`. (`method`·`content_type`은 GA 기본 제공, `has_caption`은 필요할 때)
- 이벤트 범위 측정항목(2): `photo_count`, `nights`(단위: 표준).
- 사용자 범위 측정기준(1): `couple_state`.

## 소유자가 콘솔에서 할 일

코드는 아무 리소스도 만들지 않는다. 아래는 사람만 한다. 키·plist는 채팅·PR에 붙이지 않는다.

1. **새 GA 계정**(D9): Goondori 계정 아래가 아니라 Aroom 전용 새 Google Analytics 계정을 만든다. 계정 수준 데이터 공유(Google products & services, Modeling contributions, Recommendations, Technical support)는 모두 끈다(Technical support만 필요할 때 켬).
2. **Firebase 프로젝트 2개**: `aroom-dev`, `aroom-prod`. 각각 "Enable Google Analytics" → 1번의 새 계정 아래 새 속성(`Aroom (dev)`, `Aroom`).
3. **iOS 앱 등록과 plist**: `aroom-dev`에 `com.jinjinstar.aroom.dev`(App Store ID 6831056066), `aroom-prod`에 `com.jinjinstar.aroom`(App Store ID 6831581664), Team ID `43ZASDF2J7`. 각 `GoogleService-Info.plist`를 내려받는다.
4. **GA 속성 설정**(두 속성 다):
   - Data retention: 이벤트 데이터 **2개월**(D4).
   - Google signals: **끔**. Granular location and device data collection: **끔**. Ads personalization: 모든 지역 **끔**.
   - Product links: Google Ads·AdMob·Play·Search Console **연결하지 않음**.
   - Reporting identity: **Device-based**.
   - Data filters: `Aroom`(prod) 속성만 Developer traffic 필터 활성.
5. **커스텀 정의 등록**: 위 "GA에 미리 등록할 커스텀 정의".
6. **EAS file 변수**(명령은 사람이 실행):
   - `eas env:create --type file --name GOOGLE_SERVICE_INFO_PLIST --environment development --visibility sensitive --value <aroom-dev plist 경로>`
   - 같은 명령을 `--environment preview`(aroom-dev plist), `--environment production`(aroom-prod plist)로.
7. **(푸시를 같은 빌드에 넣으면)** Apple Developer의 APNs 키(.p8)를 두 Firebase 프로젝트에 올린다.
8. **출시 날**: App Store Connect App Privacy 갱신([app-store/README.md](app-store/README.md#app-privacy))과 처리방침 사이트 배포. 처리방침은 앱 승인 전에 배포한다.

## 출시 순서

이 변경은 네이티브 fingerprint를 바꾼다(`apps/mobile/fingerprint.json`). main에 들어가면 main에서 만든 OTA 번들은 지금 App Store 빌드(1.0.1)에 배달되지 않으므로, **다음 네이티브 빌드를 만들 때까지 main에 넣지 않는다**([ota.md](ota.md)).

1. 콘솔 준비(위 1~6).
2. 이 변경을 원격 푸시 변경과 함께 main에 넣고 EAS TestFlight 빌드. 동적 프레임워크 전환이 Skia·Hot Updater·expo-widgets 위젯 타깃·Apple 로그인·expo-notifications와 같이 빌드되는지 이 빌드가 처음 확인한다. 콜드 스타트(#109 기준 1.4초)도 다시 잰다.
3. TestFlight(`.dev`)에서 `aroom-dev`의 DebugView·Realtime로 모든 이벤트와 파라미터를 확인한다. 초대 링크(`/i/CODE`)로 앱을 열었을 때 링크 URL이나 코드가 어떤 파라미터(`firebase_campaign`, `dynamic_link_*` 포함)에도 실리지 않는지 본다. DebugView는 Xcode scheme에 `-FIRDebugEnabled` 인자를 주거나 개발 빌드에서 켠다.
4. App Store 제출. App Privacy와 처리방침을 같은 날 바꾼다.
5. **병행 2주**(D3): 새 빌드는 PostHog+GA, 1.0.1 설치본은 PostHog만. 1.0.1에는 더 이상 OTA를 내지 않는다.
6. 전환 기준을 넘으면 PostHog 제거 PR.

### 전환(컷오버) 기준

- 새 빌드 기기의 같은 날짜 활성 기기 수: GA DAU와 PostHog 일별 고유 `distinct_id` 차이 ±20% 이내(표본이 작아 ±1대 허용).
- 각 앱 이벤트 수가 두 도구에서 같은 날짜 기준 ±1건 이내.
- 소유자 커플 두 기기가 새 빌드로 업데이트했고, 1.0.1 설치본이 활성 기기의 20% 미만.
- GA 탐색 4개 준비: 활성 사용자(Engagement overview), 활성화 퍼널(`first_open` → `sign_up` → `share` → `couple_connected`, 합류자는 `first_open` → `invite_accepted` → `sign_up(path=joined_space)` → `couple_connected`), 리텐션(코호트 = `first_open`, `couple_state` 세그먼트), 기능 사용(Free form, 이벤트 이름별 수·사용자 수).

### PostHog 제거

`analytics.ts`에서 PostHog 클라이언트·`postHogOptions`·`client?.capture` 줄과 `src/shared/config/analytics.ts`를 지우고 `posthog-react-native`를 뺀다. `AnalyticsEvents`의 이름은 그대로 두거나 GA 이름으로 바꾼다(`gaEvent` 매핑도 같이). 그 다음:

- `posthog-react-native` 제거가 fingerprint를 바꾸는지 `npx hot-updater fingerprint create`로 확인한다. 순수 JS라 안 바뀌면 OTA로, 바뀌면 다음 네이티브 빌드로.
- EAS에서 `EXPO_PUBLIC_POSTHOG_TOKEN`을 지우고 [secrets.md](secrets.md)의 그 줄도 지운다. PostHog 프로젝트 데이터의 보존·삭제를 정한다.
- 처리방침과 App Privacy에서 PostHog 줄을 지운다.

## 앱 내 통계 끄기 스위치

넣지 않는다(D6). 필수는 아니고 지금과 같다. 나중에 넣는다면 `setAnalyticsCollectionEnabled(false)` 한 줄과 설정 행 하나다.
