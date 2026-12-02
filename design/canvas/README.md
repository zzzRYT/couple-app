> 아티팩트가 정본이며 이 디렉터리는 미러입니다. 동기화 버전과 절차는 [ARTIFACT.md](../ARTIFACT.md), [design README](../README.md)를 확인하세요. 현재 보관본은 첫 동기화 전 기준선입니다.

# design/canvas — 캔버스 원본

Claude Design 캔버스의 프로젝트 파일을 그대로 내보낸 것이에요(`project/` 아래).

| 파일 | 내용 |
|---|---|
| `project/canvas.json` | 보드 배치·제목 인덱스 |
| `project/Main.dc.html` | 개요. 상단에 **최종 방향 A**와 이유를 적었고 아래는 1단계 기록 |
| `project/A.dc.html` | **A 손그림 따뜻함**(1단계 시안, 최종 방향) — 수정하지 않았어요 |
| `project/B.dc.html` | B 평면 도형 — **대체된 참고 시안**(삭제하지 않음) |
| `project/S00-overview.dc.html`, `C01`~`C07`, `S01`~`S28` | 단계 2 보드: 개요 S00, **캐릭터 섹션 C01 캐릭터 개요 · C02 제스처 시트 · C03 팔레트·해부·규칙 · C04 배경·크기 · C05 하모나이즈 vs 원본 · C06 앱 아이콘 · C07 벡터 버전**, 화면 S01~S16(S11 기록은 첫 버전에서 뺌, S17은 비어 있음, 마스코트는 C 보드로 옮김), 에셋 S18, 글꼴·토큰 S19, 접근성 S20, 긴 문구 S21, 컴포넌트 S22, 탭 S23·S24·S26(S25 기록 탭은 뺌), 탭 구조 S27, 마일스톤 축하 S28) |
| `project/ASO-01-app-store.dc.html` | **App Store · ASO**: 이름 아이디어(Aroom = Our Room), 고른 이름·부제(두 사람의 작은 공간)와 검토한 다른 안, 키워드, 프로모션 텍스트, 캡션 스크린샷(ko·en), 화면별 문구, 노출 레버. 원본 문서는 `../../docs/app-store/ASO.md` |
| `project/R01-references.dc.html`, `project/R02-aroom-audit.dc.html`, `project/D00-directions.dc.html`, `D01-crisp-ink`, `D02-cozy-room`, `D03-quiet-letter` | **레퍼런스 · 감도 방향(참고용, 2026-12-02)**: R01 흐름별 레퍼런스 17개(유아이볼 링크만, 이미지는 저장하지 않음), R02 현재 Aroom 화면과의 차이·배울 점, D00 세 방향 개요와 추천, D01~D03 방향별 무드·색·글자·모양 샘플과 홈·달력·피드 다시 그리기. 앱에 적용하지 않았어요. 요약은 `../design-calibration-2026-12.md` |
| `project/F00-room-overview.dc.html`, `F01-tokens`, `F02-home-anniv-widget`, `F03-calendar`, `F04-feed`, `F05-before-after` | **포근한 작은 방 · 2차(캡틴이 D02를 고름, 2026-12-02, 앱 미적용)**: 절제 규칙과 열린 질문, 밝게·어둡게 팔레트(대비 계산)·글꼴 짝과 크기·모서리·그림자·질감·최소 에셋, 홈·기념일·위젯·달력·피드(빈·불러오는 중 포함) 실제 크기 화면, 지금 vs 2차 |
| `project/BR00-brand-foundation.dc.html` ~ `BR03-brand-system-decisions.dc.html` | **브랜드 · 정책**(2026-12-02): BR00 타깃 사용자 · 포지셔닝 · 방향, BR01 이름 이야기 · 성격 · 말투 · 아루미 · 감자별 · 이름 규칙, BR02 브랜드 색 · 세 사람 색 · 대비, BR03 받침 시스템 · 적용 체크리스트 · 열린 결정. 원문은 `../../docs/brand.md` |
| `project/L-S11-history`, `L-S24-room-with-history`, `L-S25-tab-history`, `L-S27-navigation-4tabs` | **V1 이후 · 기록 포함 버전(1차에서는 쓰지 않아요)**. 캔버스 마지막 섹션이고 V1 보드는 이 보드를 참조하지 않아요. 문서는 `../later/history/` |

- 각 `.dc.html`은 보드 하나의 전체 소스예요. 화면은 정적 마크업(인라인 스타일 + SVG)이라 브라우저에서 열어도 대부분 보여요. 다만 캔버스 런타임 스크립트(`support.js`)는 이 폴더에 없어서 편집·재생 기능은 Claude Design 안에서만 동작해요. 글꼴은 미리 보기용으로 Google Fonts를 불러와요(실제 앱은 번들).
- 화면은 이 저장소의 `design/` 문서와 같은 데이터에서 만들어져서 숫자(색·대비·키)가 일치해요.
- 보드 높이·위치는 렌더 측정값이에요.
- **FigCraft 보기용 사본**: 이 폴더의 보드를 로컬 FigCraft 문서로 모으는 스크립트와 방법은 [`../figcraft/README.md`](../figcraft/README.md). 보드의 `/_blob/…` 주소는 [`blob-map.json`](blob-map.json)이 `../mascot/` 파일에 이어 줘요.
- **마스코트 이미지**: 보드 안의 마스코트 `<img>`는 캔버스 에셋 저장소 주소(`/_blob/…`)를 가리켜서 이 저장소 안에서 열면 그림이 안 보여요. 같은 그림은 [`../mascot/`](../mascot/README.md)에 있어요(`harmonized/…@2x.png` = 화면에 쓴 파일, `cutouts/` = 가공 전 원본 컷아웃). 정확한 화면은 [`../exports/`](../exports/)의 PNG로 확인하세요.
- **움직임**: 보드 안의 일부 요소는 CSS 애니메이션으로 움직여요(S04 떠다니는 편지, 공간 생성·로그인 처리의 오브젝트 순환 로더, S07·S24의 돌아다니는 마스코트). 동작 줄이기 설정에서는 멈춘 채로 보여요. `exports/`의 PNG는 정지 프레임이에요. 규칙은 `interaction-notes.md` §10~§12.

- 화면별 검토·번역·PNG 연결은 [`../pages/index.md`](../pages/index.md)에서 시작하세요. 캔버스 원본은 보존합니다.
