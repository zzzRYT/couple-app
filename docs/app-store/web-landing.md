# 웹 홍보 페이지 (aroom.jinjinstar.com 홈)

`site/index.html`(ko), `site/en/index.html`, `site/ja/index.html`의 구조와 문구 기록이에요. Claude Design의 Aroom 페이지(https://claude.ai/artifact/M2WFQCFnVzoWbHNhJPCz5X)에 옮길 내용도 이 문서가 기준이에요.

## 이름 이야기

"Aroom"은 "Our Room"을 소리 나는 대로 귀엽게 부른 이름이에요. 히어로가 `Our Room → 아룸` 칩으로 이 뜻을 바로 보여 줘요.

- ko: "우리 둘만의 작은 방, 아룸"
- en: "Our Room, just for two"
- ja: "ふたりだけの Our Room". 일본어 문장에는 "部屋"를 쓰지 않아요. `tools/tests/store-readiness.test.mjs`가 숨긴 V1 방 기능을 약속하지 않도록 이 말을 막고 있어서, 뜻은 "ふたりだけの小さな場所"로 풀었어요.

## 구조

| 순서 | 구역 | 내용 |
|---|---|---|
| 1 | 헤더 | 워드마크(ko는 아룸, en·ja는 Aroom), 기능 · 시작하기 · 자주 묻는 질문, "앱 받기" 버튼. 스크롤해도 위에 붙어 있어요 |
| 2 | 히어로 | 알약 라벨(커플 D+Day · 달력 · 사진 피드), 제목, `Our Room → 아룸` 칩, 이름 설명, App Store 버튼. 오른쪽에 홈 화면 폰, D+655 말풍선, 손 흔드는 아루미 |
| 3 | 기능 5개 | 화면과 글이 좌우로 번갈아 놓여요. 각 행은 라벨, 제목, 한 줄 설명, 체크 목록 |
| 4 | 시작하기 | Apple 로그인 → 초대 코드 만들기 → 코드 넣고 연결, 3단계 카드 |
| 5 | 자주 묻는 질문 | 펼침 목록 5개(새 질문: "왜 이름이 아룸인가요?"), FAQPage 구조화 데이터 |
| 6 | 마지막 CTA | 하트 아루미, "오늘부터 둘의 날을 세어 볼까요?", 무료 안내, App Store 버튼 |
| 7 | 푸터 | 워드마크와 한 줄 소개, 아룸 · 안내(도움말, 개인정보 처리방침, 계정 삭제) · 언어, 저작권과 지원 이메일 |

## 화면과 캡션

화면은 `site/img/screens/<언어>/`에 있는 실제 앱 캡처예요. 격리한 로컬 Supabase 스택에 언어별 데모 커플을 만들고(실제 사용자 데이터 없음), development 변형 Release 빌드를 iPhone 17 시뮬레이터(iOS 26.5)에서 찍었어요. 피드 사진은 아루미 포즈를 그린 배경에 올린 데모 이미지예요. 위젯은 홈 화면에 올린 큰 위젯만 잘라 썼어요(개발 빌드라 위젯 아래 앱 이름이 "Aroom (development)"로 보여서).

| 파일 | 라벨 | 제목 (ko / en / ja) | 보여 주는 것 |
|---|---|---|---|
| `home.webp` | 홈 · D+Day | 사귄 날부터 오늘이 며칠째인지 / From day one to today / 付き合った日から、今日は何日目？ | 같은 D+Day가 두 사람 폰에 보이고, 사귄 날은 둘 중 누가 고쳐도 같이 바뀜, 100일·1주년 축하 카드 |
| `calendar.webp` | 달력 | 둘이 같이 쓰는 달력 / One calendar for both of you / ふたりで使うカレンダー | 쓴 사람 표시, 여러 날 일정은 이어진 막대, 이모지 반응과 댓글, 기념일도 달력에, 일정 알림 |
| `feed.webp` | 피드 | 둘만 보는 사진 피드 / A photo feed only you two see / ふたりだけの写真フィード | 한 게시물에 사진 10장까지, 스티커·글자 꾸미기, 태그·장소·날씨·기분, 날짜별 격자 보기 |
| `anniversaries.webp` | 기념일 | 기념일은 알아서 챙겨요 / Anniversaries, worked out for you / 記念日は自動でおまかせ | 50~300일과 주년 자동 계산, 생일·시즌 기념일, 둘만의 기념일, 당일·하루 전·3일 전·일주일 전 알림 |
| `widget.webp` | 위젯 | 앱을 열지 않아도 / No need to open the app / アプリを開かなくても | 홈 화면·잠금 화면 위젯의 D+Day와 다가오는 기념일, 세 언어와 다크 모드 |

기념일, 알림, 위젯 문장은 `metadata/<언어>/description.txt`와 같은 표현을 써요. 달력과 피드 문장은 앱 문구(`apps/mobile/src/shared/i18n/locales/v0`)의 용어를 따랐어요.

## 디자인

- 색: `design/tokens.json`의 앱 밝은·어두운 토큰(종이색 배경, primary #B24A24 / 다크 #F0A67F)과 일러스트 팔레트(peach, sky, butter, sage)를 기능 행 배경에 써요.
- 글꼴: 제목은 앱의 display 글꼴(ko·en Gaegu Bold, ja Yomogi)을 제목 글자만 남긴 woff2로 써요(`tools/site/subset-fonts.sh`). 본문은 시스템 글꼴이에요.
- 움직임: 아루미와 말풍선이 천천히 떠오르고, 기능 화면은 스크롤할 때 올라와요(CSS만, `prefers-reduced-motion`이면 멈춤).
- 그림자 없음(토큰의 elevation: none), 둥근 모서리는 카드 20~32px, 버튼은 알약 모양이에요.
