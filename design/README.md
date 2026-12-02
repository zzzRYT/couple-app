# design/ — 시각 설계 인계 폴더 (방향 A · 손그림 따뜻함)

앱의 현재 사용 규칙은 [디자인 시스템](../docs/design-system.md)을 참고한다.

두 사람이 함께한 날을 세는 홈, 프롬프트로 꾸미는 방, 앱의 얼굴인 마스코트까지의 **완성된 시각·상호작용 설계**와 구현 인계 자료예요. 앱 코드는 없어요. 구현팀은 이 설계를 기준으로 화면 코드를 시작해요.

> 방향: 캡틴이 **A(손그림 따뜻함)** 를 최종으로 정했어요. 짙은 갈색 윤곽선, 오른쪽 아래로 어긋난 파스텔 채움, 그림자 없음, 크림 방, 손으로 그린 바닥선. 구조(화면·탭·상태·세 언어·점유·보호 영역·낮밤·다크 모드·고대비)는 그대로예요. 요약과 확인할 점은 [`handoff.md`](handoff.md)에 있어요.

## 무엇이 있나

| 파일/폴더 | 내용 | 읽는 사람 |
|---|---|---|
| [`handoff.md`](handoff.md) | **먼저 읽기.** 요약, 지켜야 할 규칙, 스펙과 달라진 곳, 열린 질문과 제안 답, 방향 A의 위험, 확인하지 못한 것 | 모두 |
| [`../docs/brand.md`](../docs/brand.md) | **브랜드 정책**: 타깃 사용자, 포지셔닝과 감자별까지의 방향, 이름 · 성격 · 말투 · 아루미 규칙, 브랜드 색(나 · 상대 · 함께)과 대비, 적용 체크리스트, 열린 결정. 캔버스 **BR00~BR03** | 모두 |
| [`tokens.json`](tokens.json) | 색(방 낮/밤 · 앱 밝게/어둡게/고대비), 글꼴·글자 크기, 간격, 모서리, 두께, 터치·안전 영역, 장면 규칙 | 구현 |
| [`components.md`](components.md) | 모든 컴포넌트의 역할·변형·상태·접근성 이름. **시스템 컴포넌트(탭 바 등)와 직접 그리는 것의 구분** | 구현 |
| [`screens.md`](screens.md) | 화면 16개(S11 기록은 뺌, S28 마일스톤 축하 추가) + 탭 단위 보기: 목적, 이동, 상태, 사용하는 번역 키, 긴 문구 사례 | 구현·QA |
| [`pages/`](pages/index.md) | 화면에 보이는 모든 문구의 키와 한국어·English·日本語 | 구현·번역 |
| [`interaction-notes.md`](interaction-notes.md) | 내비게이션(탭 3개), 키보드·공유 시트, 미리 보기·확인·취소·되돌리기, 점유와 이어받기 시간, 오프라인·오류, 동기화 | 구현 |
| [`contrast-report.md`](contrast-report.md) | WCAG 2.2 대비 464쌍(방 2 × 앱 2 × 보통/고대비 2 조합), 고친 이력, 에셋과 방 면 | 구현·QA |
| [`assets-spec.md`](assets-spec.md) | 에셋 사양(카탈로그 24종 + 방 밖 일러스트 5종), **방향 A 스타일 가이드(일러스트레이터용)**, 마스코트 출처·권리(§8.1), 교체 절차, 납품 체크리스트 | 일러스트레이터·구현 |
| [`assets-manifest.csv`](assets-manifest.csv) | 에셋 파일 매니페스트(마스코트 원본·가공 파일의 체크섬·도구 버전·출처, 스케치 SVG, 권리·검수 열) | 권리 관리 |
| [`mascot/`](mascot/README.md) | **마스코트(독립 패키지)**: 소유자가 생성형 AI 도구로 만든 캐릭터 시트 원본, 포즈별 컷아웃, 방향 A 가공본(@1x·@2x·@3x), 비교 시트, 가공 보고서. 캔버스의 **캐릭터 섹션 C01~C07**와 짝이에요. **`mascot/vector/`에 벡터 버전**(자동 트레이스한 SVG 11포즈·앱 아이콘 얼굴·PDF, 캔버스 C07) | 모두 |
| [`figcraft/`](figcraft/README.md) | **FigCraft 보기용 사본**: 캔버스를 오프라인으로 편하게 보려고 `.figcraft` 문서 하나로 모으는 방법(캔버스 → FigCraft 한 방향, 편집용 아님). 동기화 스크립트는 `tools/figcraft-sync/`. `.figcraft` 파일 자체는 크기(15MB 초과) 때문에 저장소에 넣지 않았고 로컬 `~/Documents/Aroom-design/`에 있어요 | 모두 |
| [`icon/`](icon/README.md) | **앱 아이콘**: 아루미 얼굴 후보 3개(A/B/C, **소유자가 A를 선택**, B·C는 탈락 후보), 선택안(A)의 iOS light·dark·tinted, Android adaptive(전경·배경·monochrome), 스플래시·파비콘·스토어용, 크기·마스크 점검 그림. 새 그림 없이 마스코트 파일에서 파생(권리 상태도 마스코트와 같아요). 캔버스 **C06** | 구현·디자인 |
| [`wordmark/`](wordmark/README.md) | **워드마크(01 Gaegu, 소유자 선택)**: 아루미 얼굴 + 아룸/Aroom 글자, 밝게·어둡게·단색 28pt와 저작권 줄용 12pt 글자형(SVG·PNG @1x~@3x), 언어·여백·최소 크기 규칙. 홈 상단에 쓰여요 | 구현·디자인 |
| [`reference-library/`](reference-library/README.md) | **기준 라이브러리(P2 생성 장식)**: AI가 새 배경 조각·말풍선 틀·방 소품을 만들 때 스타일 앵커로 주는 앱 소유 레퍼런스 14개(JSON, **자리표시 그림**)·스타일 규칙·소유자 승인 체크리스트·미리 보기·대비 시트. 검증기·렌더러는 `tools/aroomi-shape/` | 디자인·구현 |
| [`assets-sketch/`](assets-sketch/) | 일반 오브젝트 **자리표시 스케치** SVG 19개(최종 그림이 아니에요) | 일러스트레이터 |
| [`canvas/`](canvas/README.md) | Claude Design 캔버스 원본 파일(`project/*.dc.html`, `canvas.json`). 보드 S00~S28(S11·S17·S25 없음) | 디자인 |
| [`exports/`](exports/) | 주요 화면 PNG 87장(화면 @2x + 보드)(움직임은 정지 프레임) | 모두 |
| [`design-calibration-2026-12.md`](design-calibration-2026-12.md) | **레퍼런스 · 감도 방향(참고용)**: 유아이볼에서 모은 흐름별 레퍼런스, 현재 Aroom 화면의 차이와 배울 점, 감도 방향 세 갈래(D01~D03)와 캡틴이 고른 **D02 포근한 작은 방의 2차 다듬기**(F00~F05). 앱 적용은 별도 작업이에요 | 디자인·기획 |
| [`later/history/`](later/history/README.md) | **V1 이후 · 기록 포함 버전(1차에서는 쓰지 않아요)**: 보류했지만 채택하면 바로 쓸 수 있게 준비한 기록 설계(화면·문구·4탭 바·적용 시 되돌릴 목록). V1 수치에 들어가지 않아요 | 디자인·기획 |
| [`tools/aroomi-shape/`](tools/aroomi-shape/README.md) | 생성 장식 형식(`aroomi-shape-v1`)의 의존성 없는 검증기·결정적 SVG 렌더러·스타일 적합도 검사와 테스트(`node --test`), 서버·앱 검증기의 참고 구현 | 구현 |
| [`tools/contrast-check.mjs`](tools/contrast-check.mjs) | 토큰의 핵심 대비 쌍을 다시 확인하는 의존성 없는 스크립트 | 구현 |
| [`tools/`](tools/) `cutout-mascot.py` `harmonize-mascot.py` `mascot-sheets.py` `make-icon.py` `vectorize-mascot.py` `figcraft-sync/` | 마스코트 시트 → 컷아웃 → 방향 A 가공 → 비교 시트 → 앱 아이콘 세트 → 벡터 버전(VectorCraft CLI)을 다시 만드는 파이프라인(Python, 매개변수·사용법은 파일 머리말) | 디자인·구현 |

## 화면 번호

브리프의 화면 1~16은 그대로 **S01~S16**이고, 17번 마일스톤 축하는 **S28**이에요. **C01~C07 캐릭터 섹션**(마스코트, C06은 앱 아이콘, C07은 벡터 버전) · S11(기록)은 첫 버전에서 뺌 · S17은 비어 있음 · S18 에셋 · S19 글꼴·토큰 · S20 접근성 · S21 긴 문구 · S22 컴포넌트 · **S23 홈 탭 · S24 방 탭 · S26 설정 탭**(S25 기록 탭은 뺌, 탭마다 첫 실행·비어 있음·보통·긴 문구·오프라인·오류) · **S27 탭 구조와 이동** · **S28 마일스톤 축하**.

## 이렇게 쓰세요

1. `handoff.md`를 읽고 결정이 필요한 항목(§4, §5)을 정리해요. 구현은 `specs/001-couple-prompt-todo/tasks.md`(구현 태스크 목록)대로 시작해요.
2. `tokens.json`을 디자인 토큰으로 옮기고 `node design/tools/contrast-check.mjs`를 CI에 걸어요(토큰을 바꾸면 대비가 깨지는지 바로 알 수 있어요).
3. 화면은 `screens.md`의 상태 ID(예: `S07-decorated`)를 `exports/`·`canvas/`의 같은 이름 프레임과 대조하며 구현해요. 문구는 `design/pages/`의 키만 쓰세요.
4. 에셋은 `assets-spec.md`와 `assets-manifest.csv`를 의뢰서에 첨부해서 일러스트레이터에게 보내요. 스케치(`assets-sketch/`)는 비율과 배치의 기준이고 최종 그림이 아니에요.

## 꼭 알아둘 것

- **하단 탭 바는 시스템 컴포넌트**예요(iOS UITabBar · Android Material 3). 직접 그리지 말고 틴트·라벨·아이콘만 정해요. 방 화면의 **방 도구 막대**(꾸미기 하나)는 방 화면 자신의 막대예요.
- 캔버스 그림은 **헤드리스 Chrome으로 렌더해 확인**했어요. 실기기·스크린 리더·시스템 탭 바의 실제 모습은 아직 확인하지 못했어요(`handoff.md` §8).
- 앱 이름은 **아룸(Aroom)**, 캐릭터 이름은 **아루미(Aroomi)**, 슬로건은 **"Our little world, together."** 로 정해졌어요(일본어 표기 アルーム·アルーミ는 **초안(원어민 검수 G4 전)**, 상표·스토어 이름·도메인·bundle ID·운영 주체는 확인 전, `handoff.md` §16). 일반 오브젝트 그림과 지원 이메일 `[지원 이메일]`은 **자리표시**예요. **마스코트 그림은 소유자가 생성형 AI 도구로 만든 마스터를 그대로 쓰기로 한 것이고(재작업 없음, 약한 저작권 보호 위험 수용), 닮음 검사·법률 검토는 출시 전 권장이에요**(`handoff.md` §10.4). **마스코트는 앱이 제공하는 고정 캐릭터이고 이용자가 꾸미지 않아요**(꾸미기는 첫 버전 범위 밖, `handoff.md` §11). **마스코트는 화면 곳곳에 뿌리지 않아요**: 방 장면의 기본 오브젝트와 온보딩 히어로 1개에만 나오고, 나머지는 오브젝트 스케치로 만든 작은 일러스트예요. 캐릭터 자체는 캔버스 **캐릭터 섹션(C01~C05)** 에서 봐요.
- 글꼴은 미리 보기에서만 Google Fonts를 불러와요. 실제 앱은 파일을 번들하고 원격 글꼴을 쓰지 않아요(라이선스 표기는 `tokens.json`의 `typography.fonts`와 캔버스 S19).


## 페이지별 검토와 변경

[검토 순서](pages/index.md) · [브라우저 검토](pages/index.html) · [전체 보드/이미지 목록](pages/inventory.md) · [추적표](pages/traceability.md). 원본 보드와 PNG는 이동하지 않고 페이지에서 상대 링크합니다.

UI 문구는 정본인 아티팩트에서만 변경하세요. 저장소의 페이지·기능·공통 `copy/`는 동기화로 생성되는 미러입니다.

화면을 추가하거나 바꿀 때: (1) 소유자가 [Claude Design 아티팩트](https://claude.ai/artifact/M2WFQCFnVzoWbHNhJPCz5X)에 의견을 남기고, (2) 아티팩트에서 화면·흐름·세 언어 문구를 먼저 편집합니다. (3) 완전한 프로젝트를 내보낸 뒤 아래 명령으로 미러를 동기화해 검토 PR을 만듭니다. (4) 소유자 승인 후 별도 구현 PR에서 앱을 변경합니다. `proposal` 문구는 승인 전 앱에서 사용하지 않습니다. 추적표와 수락 시나리오는 미결정과 검토 상태를 기록합니다.

```sh
python3 tools/design-sync/sync.py --from /path/to/exported/project --version ARTIFACT_VERSION_ID
node --test tools/i18n/copy-library.test.mjs
python3 -m unittest discover -s tools/design-sync -p 'test_*.py'
```

동기화는 전체 보드와 번역을 검증한 뒤 미러·로캘을 갱신하며 변경·추가·삭제·proposal 키를 출력합니다. 각 `copy/*.json`과 검토 HTML은 생성물입니다. 동기화 전 기준선은 [ARTIFACT.md](ARTIFACT.md)에 표시합니다.

검사기는 리터럴 및 알려진 네임스페이스의 문자열을 정적으로 확인합니다. 동적으로 만들어지는 키는 타입 검사와 수동 확인도 필요합니다. 미사용 경고는 런타임 사용 여부를 단정하지 않습니다. JSON은 키 순서만 정렬해 생성하며 영문·일문 검수 상태는 아티팩트 보드를 따릅니다. 과거 단일 문서는 [보관본](archive/i18n-copy-2026-11.md)입니다.
