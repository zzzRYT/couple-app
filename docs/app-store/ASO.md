# App Store 제품 페이지 · ASO (2026-12-02)

`metadata/`에는 아래 **추천안(A)** 이 들어 있다. App Store Connect(ASC)에는 아직 아무것도 적용하지 않았다. 이름·부제·스크린샷은 소유자가 고른 뒤 다음 버전 제출 때 넣고, 프로모션 텍스트는 버전 없이 바로 바꿀 수 있다.

## 이름 아이디어

**Aroom = Our Room.** "아룸"은 Our Room을 귀엽게 발음한 이름이다. 스토어에서는 "우리들의 방"(ko), "Our Room"(en), "ふたりの部屋"(ja)로 풀어 쓰고, 마스코트 아루미(Aroomi)를 첫 스크린샷에 둔다. 여기서 "방"은 연결된 두 사람만 들어오는 앱 전체를 가리키는 **비유**다(아래 "방 표현 규칙").

- 경쟁 앱 이름·부제에 "방"은 없다. 비슷한 자리는 "둘만의 공간", "아지트", "놀이터"이고, 캐릭터가 방에 사는 위젯 앱(뭐해?)이 하나 있다. "우리들의 방"은 아직 비어 있는 표현이다.
- 캘린더 앱은 마스코트가 없고 캐릭터 앱은 캘린더·피드가 없다. 아룸은 둘 다 있으므로 부제와 스크린샷은 캘린더·사진·기념일을 앞세운다.
- 이름 `Aroom` 단독은 이미 다른 앱이 써서 en-US는 현재 `Aroom - Couple D+Day`다.

## 지금 상태 (ASC, 읽기 전용으로 확인)

| 항목 | ko | en-US | ja |
|---|---|---|---|
| 이름 | 아룸 | Aroom - Couple D+Day | アルーム |
| 부제 | 우리 둘의 날을 세어요 | Count your days together | ふたりの日を数えよう |
| 키워드 | 커플,디데이,커플디데이,커플연결,D-day,기념일,연인,100일,위젯,생일,달력 | couple,dday,d-day,anniversary,partner,love,countdown,widget,birthday,reminder,relationship | カップル,記念日,恋人,Dデイ,カウント,ウィジェット,誕生日 |
| 스크린샷 | 캡션 없는 화면 5장(홈, 기념일, 상세, 추가, 설정), 6.3"·6.9" | 같음 | 같음 |

- 카테고리: Lifestyle 하나. 버전 1.0.1 판매 중.
- 지난 30일(11/1~11/30) App Analytics: 노출 311, 제품 페이지 조회 40, 최초 다운로드 12, 재다운로드 3, 업데이트 5, 전환율 6.76%(일 평균). 유입은 **App Store 검색**만 잡혔고(일 평균 조회 1), 탐색·웹·앱 추천은 데이터 없음.
- 읽을 점: 노출의 대부분이 검색에서 오므로 **이름·부제·키워드**가 가장 큰 레버다. 조회→다운로드 전환은 표본이 작아 판단을 미룬다. 현재 스크린샷은 캡션이 없고 피드·캘린더 같은 새 기능을 보여 주지 않는다.

## 방 표현 규칙 (결정 필요)

`tools/tests/store-readiness.test.mjs`의 `STALE`은 공개 사이트(`site/`)에 `방을 꾸`, `make a room`, `部屋`, 프롬프트·AI·생성 장식·커버 사진 같은 말이 나오면 실패한다. PR #43(App Store 심사 준비, 2026-11-06)에서 들어왔고 주석은 "숨겨진 V1 기능을 V0 페이지가 약속하지 않는다"이다. 방 꾸미기(방 탭, 프롬프트, AI)는 지금도 앱에서 숨겨져 있어서(`src/app/(tabs)/room.tsx`는 탭에 없음) **이유는 아직 유효하다**. 가이드라인 2.3.1(설명·스크린샷은 앱에 실제로 있는 것만)과 같은 취지다. 검사는 사이트만 보고 `metadata/`는 보지 않는다.

이 PR의 문구는 그래서 "방"을 기능이 아닌 비유로만 쓴다. 이름의 "우리들의 방"·"Our Room"·"ふたりの部屋"와 "둘만 들어오는 우리들의 방처럼" 같은 문장은 있지만, "방을 꾸민다", "아루미가 사는 방" 같은 방 화면·꾸미기 약속은 없다(처음 초안에 있던 "아루미가 사는 방"은 홈에 방 장면이 없어서 뺐다).

선택지:
1. **(추천) 비유로만 쓴다.** 지금 PR 그대로. 심사 위험은 낮다. 사이트에 같은 문구를 쓰면 ja의 `部屋`가 `STALE`에 걸리므로 사이트에는 ja 이름을 `アルーム`로만 쓰거나 규칙을 `部屋を飾`처럼 좁힌다.
2. **이름에서 방을 뺀다.** 안 B/C처럼 브랜드 풀이를 부제·프로모션 텍스트로만 옮긴다. 가장 안전하지만 캡틴의 이름 아이디어가 약해진다.
3. **방 기능 출시 뒤로 미룬다.** 방 탭이 V0에 들어올 때 "우리들의 방"을 이름에 넣는다.

## 이름 · 부제 후보

글자 수는 ASC 기준(이름·부제 30자).

| 안 | ko 이름 / 부제 | en 이름 / 부제 | ja 이름 / 부제 |
|---|---|---|---|
| **A (추천)** | 아룸 - 우리들의 방, 커플 디데이 (19) / 공유 캘린더·사진 일기·기념일 위젯 (19) | Aroom - Our Room for Couples (28) / Shared calendar & photo diary (29) | アルーム - ふたりの部屋と記念日 (17) / カップルのカレンダーと写真日記 (15) |
| B | 아룸: 커플 디데이·공유 캘린더 (17) / Aroom은 Our Room, 우리 둘만의 방 (25) | Aroom: Couple Room & D-Day (26) / Our room for dates & memories (29) | アルーム：カップルの部屋 (12) / ふたりの予定と写真と記念日 (13) |
| C | 아룸 Aroom - 커플 다이어리 (18) / 우리들의 방에서 디데이와 추억을 함께 (20) | Aroom - Couple D+Day (20, 지금 그대로) / Calendar & photos for two (25) | アルーム - Our Room (15) / カップルのカレンダーと写真日記 (15) |

- **A**: 이름에 브랜드 풀이(우리들의 방)와 가장 많이 찾는 두 단어(커플, 디데이)를 넣고, 부제는 검색어가 되는 기능 단어 다섯 개(공유, 캘린더, 사진, 일기, 기념일, 위젯)로 채운다. 검색 노출과 브랜드를 둘 다 챙긴다.
- **B**: 이름은 검색어 위주, 부제는 브랜드 문장. 부제 단어 대부분이 검색에 덜 쓰인다.
- **C**: "다이어리"로 가장 큰 경쟁 그룹(커플 다이어리)에 들어간다. 캘린더가 이름·부제에서 빠진다.

## 키워드 (추천안 A 기준)

규칙: 100바이트(`tools/tests/store-readiness.test.mjs`), 쉼표만, 이름·부제에 있는 단어와 다른 앱 이름·상표는 넣지 않는다. Apple은 이름·부제·키워드의 단어를 서로 조합해 검색하므로 "커플"+"다이어리"는 따로 적지 않아도 "커플 다이어리"에 걸린다. 한글은 한 글자가 3바이트라 ko는 30자 남짓이 한계다.

| 언어 | 키워드 | 바이트 |
|---|---|---|
| ko | 연애,연인,D-day,100일,사귄날,다이어리,일정,달력,데이트,1주년,생일,추억 | 95 |
| en-US | dday,d-day,anniversary,love,relationship,partner,widget,countdown,boyfriend,girlfriend,memories | 95 |
| ja | 恋人,Dデイ,交際日数,ウィジェット,誕生日,予定,共有,アルバム,デート | 93 |
| en-GB (새로 추가 제안) | 애인,여행,남친,여친,남자친구,여자친구,날짜계산,dday,anniversary,love | 88 |

- 빠진 단어: 커플·디데이·기념일·캘린더·사진·위젯은 이름·부제로 옮겨 갔다. "커플디데이", "커플연결"처럼 이름 단어를 되풀이한 조합은 지웠다.
- 넣은 단어: 경쟁 앱 이름·부제에서 반복되는 검색어(연애, 다이어리, 일정·달력, 데이트)와 기념일 관련 질의(100일, 1주년, 사귄날, 생일), 피드에 맞는 추억.
- **en-GB 현지화 제안**: Apple 표에서 한국 스토어(KOR)는 Korean과 **English (U.K.)** 를 함께 검색한다(<https://developer.apple.com/help/app-store-connect/reference/app-information/app-store-localizations>). 지금은 en-GB 현지화가 없어서 한국 검색에 쓸 수 있는 키워드 100바이트를 쓰지 않고 있다. en-GB를 추가해 이름·부제·설명은 en-US와 같게 두고, 키워드 칸에 ko에 못 넣은 한국어 검색어를 넣는다. 영국 사용자에게 보이는 칸은 이름·부제·설명뿐이라 영어 그대로다. 미국(USA) 스토어는 Korean 현지화도 검색한다.
- 일본(JPN)은 Japanese와 English (US)를 검색하므로 en-US 키워드가 일본 검색에도 쓰인다.

## 프로모션 텍스트 (170자, 버전 없이 바로 변경, 검색 순위에는 영향 없음)

- ko: Aroom은 Our Room을 귀엽게 부른 이름이에요. 둘만 들어오는 우리들의 방에서 함께한 날을 세고, 1박 2일 여행 일정과 그날의 사진까지 둘이 함께 모아요. 연말 데이트 계획도 아룸에서 세워 보세요.
- en: Aroom is how you say "Our Room" with a smile. Count your days together with Aroomi, plan trips that span days, and keep the photos from each day, just for the two of you.
- ja: アルームは「Our Room」をかわいく呼んだ名前。ふたりだけの部屋のように、アルーミと一緒の日を数えて、泊まりの旅行の予定もその日の写真も、ふたりだけで残せます。

## 스크린샷 (화면별 문구)

`screenshots/`에 ko·en, 6.9"(1320×2868)·6.5"(1284×2778)로 있다. 실제 앱(Release 빌드)을 격리된 로컬 Supabase에 데모 커플(하루·민재 / Haru·Min)을 넣고 찍었다. 실제 사용자 데이터는 없다. 피드 사진은 Unsplash 라이선스 사진이다(`screenshots/CREDITS.md`).

| # | 화면 | ko 제목 / 설명 | en 제목 / 설명 |
|---|---|---|---|
| 1 | 홈 D+Day · 아루미 | 우리들의 방, 아룸 / 아루미와 함께 사귄 날부터 하루하루 세어요 | Aroom, our room / Count every day together, with Aroomi by your side |
| 2 | 캘린더 · 2박 3일 여행 | 2박 3일 여행도 한눈에 / 며칠에 걸친 일정을 이어진 막대로 보여 줘요 | Trips at a glance / Plans that span days show as one connected bar |
| 3 | 일정 상세 · 댓글·반응 | 일정마다 댓글과 하트 / 약속에 이야기와 이모지 반응을 남겨요 | Comment on any plan / Leave notes and emoji reactions on each event |
| 4 | 피드 · 여러 장 게시물 | 둘만 보는 사진 피드 / 한 게시물에 사진을 여러 장 모아 올려요 | A photo feed for two / Share several photos in one post, just for you two |
| 5 | 글쓰기 · 꾸미기 단계 | 스티커로 꾸미기 / 올리기 전에 사진 위에 스티커와 글씨를 얹어요 | Decorate your photos / Add stickers and text before you post |
| 6 | 피드 · 날짜별 보기 | 날짜별로 모아 보기 / 그날의 사진이 격자로 쌓여 추억을 찾기 쉬워요 | Memories by date / Photos line up in a grid by day, easy to look back on |
| 7 | 기념일 목록 | 기념일은 아룸이 챙겨요 / 100일, 1주년, 생일까지 세고 미리 알려 줘요 | Never miss a day / 100 days, anniversaries and birthdays, with reminders |

다시 만들기: 시뮬레이터 캡처를 `screenshots/raw/<언어>/<id>.jpg`(시뮬레이터 PNG를 JPEG 품질 2로 줄인 것)에 두고 `node tools/app-store/screenshots.mjs`. 문구는 `screenshots/captions.json`, 색·글꼴·마스코트는 `design/tokens.json`, `apps/mobile/assets/fonts/`, `design/mascot/harmonized/`에서 읽는다. ja 스크린샷은 아직 없다(ja 데모 데이터와 캡션 검수 후 추가). 위젯 화면은 시뮬레이터 홈 화면에 위젯을 얹는 단계를 자동화하지 못해 이번 세트에서 뺐다. 위젯은 설명 문구에 남아 있고, 8번째 장으로 넣으려면 실제 기기 홈 화면 캡처를 `raw/<언어>/08-widget.jpg`로 두고 `captions.json`에 항목을 더하면 된다.

찍다가 본 것: 날짜별 보기 타일이 사진 4장짜리 게시물도 "사진 1장" / "1 photos"로 표시한다(게시물 수를 세는 것으로 보임, en은 복수형도 어색함). 이 PR은 앱을 바꾸지 않으므로 별도 수정 거리로 남긴다.

ASC 슬롯: 6.9"를 올리면 작은 iPhone 크기는 자동으로 줄여 쓴다. 지금 올라가 있는 6.3"(1206×2622) 세트는 새 6.9" 세트로 바꾸거나 지운다.

## 빌드 없이 할 수 있는 노출 레버

| 레버 | 제안 | 버전 필요 |
|---|---|---|
| 프로모션 텍스트 | 위 문구로 바로 교체. 12월 중순에는 연말 문구("크리스마스·연말 데이트 계획을 둘이 같이")로 한 번 더 바꾼다 | 아니오 |
| In-App Event | "연말 데이트 플래너"(Special Event, 12/15~12/31): 캘린더에 크리스마스·연말 일정을 같이 잡고 사진으로 남기기. 이름 30자·짧은 설명 50자·긴 설명 120자, 시작 14일 전부터 노출, 최대 31일 | 아니오(심사는 있음) |
| Product Page Optimization | 첫 스크린샷 2안 테스트: 홈(아루미의 방) 먼저 vs 캘린더(여행 막대) 먼저. 최대 3개 처리군, 90일 | 아니오(새 스크린샷은 심사) |
| Custom Product Pages | "커플 캘린더"(캘린더·댓글 순서)와 "커플 사진 일기"(피드·꾸미기 순서) 두 페이지. 키워드를 페이지에 배정하면 그 검색어에서 해당 페이지가 뜬다(최대 70개) | 아니오(심사는 있음) |
| Featuring 추천 | ASC → Featuring → Nominations에서 "App Enhancements"로 피드·여러 날 일정 업데이트를 추천. 최소 3주 전 | 아니오 |
| en-GB 현지화 | 위 키워드 절 참고. 한국 검색 키워드 100바이트 추가 | 이름·부제·키워드는 다음 버전과 함께 |

Apple 근거: [Product page](https://developer.apple.com/app-store/product-page/), [In-App Events](https://developer.apple.com/app-store/in-app-events/), [PPO](https://developer.apple.com/app-store/product-page-optimization/), [Custom Product Pages](https://developer.apple.com/app-store/custom-product-pages/), [Featuring nominations](https://developer.apple.com/help/app-store-connect/manage-featuring-nominations/nominate-your-app-for-featuring).

## 적용 순서 (소유자 결정 후, 별도 단계)

1. 프로모션 텍스트: 바로.
2. 이름·부제·키워드·설명·en-GB: 다음 버전(1.0.2 등) 제출과 함께. 이름은 다른 앱이 쓰고 있으면 등록되지 않으니 ASC에서 먼저 확인한다.
3. 스크린샷: 다음 버전의 Prepare for Submission에서 교체. 같은 버전으로 PPO 테스트를 시작할 수 있다.
