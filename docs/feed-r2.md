# 피드 사진을 Cloudflare R2로

피드 사진(원본과 작은 사본)을 Supabase Storage 대신 비공개 Cloudflare R2 버킷에 두고 R2에서 바로 내려보낸다. 사진을 볼 때마다 생기던 Supabase egress가 없어지고, 사진은 계속 두 사람만 본다. 홈 커버와 프로필 사진은 그대로 Supabase Storage에 있다.

코드는 R2 비밀값 네 개가 없으면 예전처럼 Supabase Storage만 쓴다. 비밀값을 넣는 순간 새 사진이 R2로 가므로, 배포와 전환은 따로 할 수 있다.

## 동작

- **올리기**: 앱이 `POST /spaces/:id/posts`에 `uploadUrls: true`를 보내면 `feed` 함수가 사진마다 R2 presigned PUT URL(15분)을 준다. 앱은 JPEG를 그 URL에 바로 PUT한다. 이 값을 보내지 않는 예전 앱은 예전처럼 Storage 업로드 토큰을 받는다. 서버에 R2가 없으면 새 앱도 토큰을 받고 예전 방식으로 올린다.
- **ready**: 사진마다 R2에서 읽어 크기(2MB)와 JPEG 헤더·픽셀 수를 확인하고 EXIF·XMP·IPTC·주석 세그먼트를 잘라(다시 인코딩 없음) 바뀌었으면 다시 쓴 뒤 게시물을 보이게 한다. R2에 없는 객체는 예전 앱이 Storage에 올린 것이므로 Storage에서 읽어 R2로 옮기고 Storage 사본을 지운다.
- **작은 사본**: R2는 URL만으로 객체가 있는지 알 수 없어서 R2의 게시물은 늘 작은 사본을 가진다. 앱이 보내지 않았거나 잘못된 것이면 첫 사진을 그대로 작은 사본 자리에 둔다(base64로 올리는 예전 앱도 같다).
- **보기**: 목록 응답의 URL은 R2 presigned GET이다. 서명 시각을 그 시간(UTC 정각)의 시작으로 고정하고 수명을 6시간 + 1시간으로 잡아, 같은 시간 안에서는 두 사람의 모든 요청에 같은 URL이 나가고 받은 URL은 적어도 6시간 쓸 수 있다. 앱은 #109처럼 게시물마다 처음 받은 URL을 유효한 동안 다시 쓰고, `X-Amz-Date`와 `X-Amz-Expires`로 만료를 읽는다(`signedUntil`).
- **예전 사진 읽기(전환 기간)**: 함수는 지금처럼 Storage에 서명 URL을 한 번에 묻고, Storage가 아직 가진 객체는 Storage URL을, 없는 객체는 R2 URL을 준다. 그래서 옮기기 전 게시물도 그대로 보이고, 객체 하나씩 Storage 사본이 지워지는 대로 R2로 넘어간다. Storage에 첫 사진이 있는데 작은 사본이 없으면 예전처럼 첫 사진이 대신한다.
- **지우기**: 게시물 삭제, `lifecycle-sweep`의 피드 사진 정리, 공간 삭제(30일 뒤), 계정 삭제가 모두 Storage와 R2 양쪽을 지운다. 공간 삭제와 계정 삭제는 R2의 `<spaceId>/` 접두어를 목록으로 받아 모두 지운다(`withFeedR2`). R2 삭제는 없는 키도 성공하고 요금이 없다.

## 전달 방식: R2 presigned GET

Worker + 사용자 도메인 + HMAC 토큰(엣지 캐시)과 R2 presigned GET 중 presigned GET을 골랐다.

- 새로 운영할 것이 버킷과 토큰뿐이다. Worker, 도메인, 서명 키, 배포 파이프라인이 늘지 않는다. Hot Updater Worker도 같은 방식(R2 presign)으로 번들을 내려보낸다.
- R2는 egress가 없어서 엣지 캐시가 아껴 주는 것은 Class B 요청($0.36/백만, 월 1,000만 무료)과 지연뿐이다. 아래 추정에서 Class B는 1만 커플까지 무료 구간이다.
- 시간 단위로 같은 URL이 나가므로 기기 이미지 캐시는 지금처럼 맞는다. R2 S3 엔드포인트 응답은 Cloudflare 엣지에 캐시되지 않는다.
- 바꿀 때: 월 Class B가 1,000만을 넘거나, 한국에서 첫 사진 지연이 문제로 측정되면 `photos.aroom.jinjinstar.com` 같은 사용자 도메인에 Worker를 두고 HMAC·만료 토큰을 확인해 Cache API로 내려보낸다(사이트 도메인이 이미 Cloudflare에 있다). 앱은 URL만 받으므로 앱 변경은 `signedUntil` 정도다.
- 이미지 리사이징(Cloudflare Images 변환, 월 5,000건 무료 후 1,000건당 $0.50)은 사용자 도메인이 필요하고, R2 egress가 무료라 비용은 줄지 않는다. 앱이 이미 1080px 원본과 짧은 변 440px 작은 사본을 올리므로 지금은 넣지 않는다. 화면 크기별 WebP/AVIF로 첫 화면을 더 빠르게 할 필요가 측정되면 Worker와 함께 후속으로 본다.

## 알려진 한계

- presigned PUT은 크기를 묶지 못하고, 만료 전에는 ready가 확인한 객체를 다시 덮어쓸 수 있다. URL은 그 공간의 올린 사람에게만, 15분 동안만 나간다. 2MB를 넘거나 JPEG가 아닌 것은 ready가 지우고, 끝나지 않은 올리기는 한 시간 뒤 `lifecycle-sweep`이 지운다. 실제 R2에서 `If-None-Match: *` 조건 PUT이 되는지 확인되면 서명 헤더에 넣어 덮어쓰기를 막을 수 있다.
- 전환 기간에는 목록마다 Storage 서명 요청이 한 번 있다(지금과 같은 횟수). Storage 사본을 모두 지운 뒤 이 읽기 fallback과 토큰 업로드를 걷어내는 후속 PR에서 없어진다.

## Cloudflare 리소스 (오너가 만든다)

Hot Updater와 같은 Cloudflare 계정에 만든다. 버킷과 토큰은 Hot Updater와 섞지 않는다.

| 항목 | dev | prod |
| --- | --- | --- |
| R2 버킷 | `aroom-feed-dev` | `aroom-feed` |
| 위치 | Location hint Asia-Pacific (APAC), Standard | 같음 |
| 공개 접근 | 끔(r2.dev 주소 없음, 사용자 도메인 없음) | 같음 |
| R2 API 토큰 | `aroom-feed-dev-r2`: Object Read & Write, 버킷 `aroom-feed-dev`만 | `aroom-feed-r2`: Object Read & Write, 버킷 `aroom-feed`만 |
| CORS, 수명 규칙 | 없음(앱은 브라우저가 아니고, 지우기는 서버가 한다) | 같음 |

엔드포인트는 `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`이다. 토큰을 만들 때 나오는 Access Key ID와 Secret Access Key를 아래 비밀값으로 쓴다([secrets.md](secrets.md#feed-photos-r2)).

## 비밀값

Supabase 함수 비밀값 네 개, 프로젝트마다 그 프로젝트의 버킷과 토큰으로 넣는다. 앱, EAS, CI에는 넣지 않는다(앱은 서명된 URL만 받는다). `feed`, `lifecycle-sweep`, `account`가 읽는다.

- `FEED_R2_ENDPOINT`, `FEED_R2_BUCKET`, `FEED_R2_ACCESS_KEY_ID`, `FEED_R2_SECRET_ACCESS_KEY`

값은 mode `600`인 추적되지 않는 파일에 두고 파일로 넣는다. 셸 기록과 출력에 남기지 않는다.

```sh
# ~/.config/aroom/feed-r2-dev.env (chmod 600): FEED_R2_* 네 줄만
node tools/supabase/remote.mjs dev secrets set --env-file ~/.config/aroom/feed-r2-dev.env
```

넷 중 일부만 있으면 함수가 시작하지 않는다(`MISSING_SERVER_CONFIG`). 하나라도 빠진 채로 반쯤 R2를 쓰는 일은 없다.

## 옮기기 스크립트

`tools/feed-r2/migrate.ts`는 Storage `home-cover`의 `<spaceId>/feed/` 아래 객체를 같은 키로 R2에 복사한다. R2가 같은 크기와 MD5로 이미 가진 객체는 건너뛰므로 멈춘 뒤 다시 돌려도 된다. 복사한 뒤 R2의 크기와 ETag(MD5)를 다시 확인한다. 작은 사본이 없던 예전 게시물은 첫 사진을 작은 사본 자리에 둔다. `--delete-source`를 붙이면 이번 실행에서 R2와 일치를 확인한 객체의 Storage 사본만 지운다.

서비스 역할 키는 대시보드(Project Settings → API Keys)에서 복사해 mode `600` 파일에 둔다. 저장소와 채팅에 붙이지 않는다.

```sh
# ~/.config/aroom/feed-r2-migrate-dev.env (chmod 600): SUPABASE_URL=..., SUPABASE_SERVICE_ROLE_KEY=...
corepack pnpm exec deno run -A --env-file=$HOME/.config/aroom/feed-r2-migrate-dev.env --env-file=$HOME/.config/aroom/feed-r2-dev.env tools/feed-r2/migrate.ts
# 결과 줄의 failed가 0이면 사본 지우기
corepack pnpm exec deno run -A --env-file=$HOME/.config/aroom/feed-r2-migrate-dev.env --env-file=$HOME/.config/aroom/feed-r2-dev.env tools/feed-r2/migrate.ts --delete-source
```

마지막 줄에 `{"objects":…,"copied":…,"skipped":…,"thumbs":…,"deleted":…,"failed":…}`가 찍히고, 실패가 있으면 종료 코드가 1이다. 실패한 객체는 Storage에 남아 계속 Storage에서 보인다.

## 반영 순서

각 단계는 오너 승인 뒤에 한다. 단계마다 앱에서 피드 열기, 사진 올리기, 지우기를 확인한다.

1. dev 리소스: `aroom-feed-dev` 버킷과 `aroom-feed-dev-r2` 토큰을 만든다.
2. dev 배포: `node tools/supabase/remote.mjs dev functions deploy feed`, `lifecycle-sweep`, `account`를 배포한 뒤 dev 비밀값을 넣는다. 이때부터 dev의 새 사진이 R2로 간다. 앱 OTA(preview)는 이 전후 어느 때든 나갈 수 있다(서버에 R2가 없으면 앱이 토큰으로 올린다).
3. dev 옮기기: 스크립트를 `--delete-source` 없이 돌리고, 다시 돌려 `copied: 0`을 확인한 뒤 `--delete-source`로 돌린다. 2026-12-02 기준 dev에는 피드 객체가 없다.
4. prod 리소스: `aroom-feed` 버킷과 `aroom-feed-r2` 토큰을 만든다.
5. prod 배포: 같은 세 함수를 prod에 배포하고 prod 비밀값을 넣는다.
6. prod 옮기기: dev와 같은 순서. 2026-12-02 기준 prod 피드 객체는 2개(540KB)다.
7. Storage 사본 정리: 스크립트가 `objects: 0`을 보이면 Storage에 피드 객체가 남지 않은 것이다. 예전 앱(토큰 업로드) 사용자가 거의 없어진 뒤 후속 PR에서 읽기 fallback과 토큰 업로드를 걷어낸다.

되돌리기: 함수 비밀값 네 개를 지우면(`secrets unset`) 새 사진은 다시 Storage로 간다. 이미 R2에 있는 사진은 비밀값을 지우면 보이지 않으므로, 되돌리기 전에 R2 객체를 Storage로 복사해야 한다(스크립트의 반대 방향, 아직 없음). 전환 뒤에는 비밀값을 지우지 않는 쪽을 권한다.

## 측정과 비용 (2026-12-02)

읽기 전용으로 센 값이다(`db query --read-only`, `storage.objects`).

| | 피드 객체 | 크기 | 평균 | 작은 사본 | 보이는 게시물 |
| --- | --- | --- | --- | --- | --- |
| Aroom-dev | 0 | 0 | - | 0 | 0 |
| Aroom-prod | 2 | 539,775 B | 269,888 B | 0 | 2 (공간 1개, 활성 공간 7개) |

작은 사본은 아직 prod에 없다. 짧은 변 440px이면 픽셀이 원본의 약 1/6이라 40~50KB로 잡았다.

지금 피드 사진 egress는 사실상 0이다. 아래는 커플 수에 따른 추정이다. 가정: 커플마다 한 달에 게시물 30개(사진 평균 2장), 두 기기가 하루 두 번씩 피드를 열고 그중 절반은 URL이 바뀌어 첫 화면 사진을 다시 받는다(첫 화면에 원본 5장 + 작은 사본 10장 ≈ 1.8MB). 그러면 커플당 egress는 한 달 약 0.1GB, 이미지 GET은 약 900건이다. 가격은 2026-12 공개 가격 기준이고 오너가 확인한다(Supabase Free egress 5GB, Pro $25에 250GB 포함·초과 $0.09/GB, 저장 Pro 100GB 포함·초과 $0.021/GB-월. R2 저장 $0.015/GB-월(10GB 무료), Class A $4.50/백만(100만 무료), Class B $0.36/백만(1,000만 무료), egress 무료).

| 활성 커플 | Supabase egress/월 | Supabase에서 | R2 Class A/월 | R2 Class B/월 | R2에서 |
| --- | --- | --- | --- | --- | --- |
| 50 | 5GB | Free 한도에 닿는다 | 1만 | 4.5만 | $0 |
| 1,000 | 100GB | Pro 필요($25, 포함 범위) | 10만 | 90만 | $0 (저장 월 14GB씩 늘어 1년 뒤 약 $2.5/월) |
| 10,000 | 1TB | $25 + 750GB × $0.09 ≈ $92/월 | 100만 | 900만 | 약 $0.5 + 저장(1년 뒤 약 $25/월) |

Class A는 사진마다 PUT 1번과 메타데이터를 자를 때의 다시 쓰기, 공간 삭제 때의 목록 요청이다. Class B는 기기의 이미지 GET과 ready의 읽기다. R2 삭제는 무료다. 핵심은 보는 횟수에 비례하던 egress 항목이 없어지고, Free 요금제의 egress 5GB 한도에 걸리지 않는다는 것이다.
