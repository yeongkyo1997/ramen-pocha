# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

라멘 포차는 브라우저에서 실행하는 3D 로우폴리 장사게임이다. 기획, 콘텐츠 목록, 구현 순서는 `docs/GAME_DESIGN.md`에 있다. 콘텐츠를 추가하기 전에 읽고, 기획이 바뀌면 함께 고친다.

## 명령

패키지 매니저와 테스트 러너는 Bun이다.

```sh
bun install
bun run dev                        # 개발 서버
bun run check                      # 타입 검사, 린트, 테스트, 빌드 전부
bun run format                     # Biome 자동 수정
bun run model                      # CAD 원본에서 포차 모델(GLB)을 다시 만들기, 몇 분 걸림
bun test tests/game.test.ts        # 테스트 파일 하나
bun test -t "다음 날"              # 이름으로 테스트 고르기
```

`vite build`는 타입을 검사하지 않는다. `bun run typecheck`는 tsconfig 네 개(전체, `src/sim`, `tests`, `tools`)를 차례로 검사한다.

`main`에 푸시하면 `.github/workflows/deploy.yml`이 `bun run check`를 돌리고 https://yeongkyo1997.github.io/ramen-pocha/ 에 배포한다. 사이트가 하위 경로에 있으므로 빌드는 상대 경로(`--base=./`)를 쓴다.

## 구조

데이터는 한 방향으로 흐른다. 입력과 밤의 흐른 시간이 `Action`이 되고, `reduce`가 새 `GameState`를 만들고, 화면이 그 상태를 그린다. 화면이 받는 값은 `src/app.ts`의 `App`(시작 화면, 게임, 다른 탭에 넘어간 상태) 하나다. 이 연결과 저장 시점은 `src/main.ts`에만 있다.

- `src/sim`: 게임 규칙. 순수 함수와 읽기 전용 상태만 둔다. 게임의 숫자(돈, 시간, 손님 수, 재료 묶음과 레시피)는 `rules.ts`에 모은다. DOM 타입은 `src/sim/tsconfig.json`이, Three.js와 바깥 폴더 import는 `biome.json`이 막는다.
- `src/stage`: Three.js 3D 화면. 상태를 읽어서 그리기만 한다.
  포차 바깥의 바닥과 골목 양쪽은 `src/stage/street.ts`의 표에서 한 번만 만들고, 때에 따라 바뀌는 빛은 `src/stage/stage.ts`의 조명 표가 정한다. 특별한 날의 하늘, 바닥, 손님 옷, 비와 눈, 축제 장식은 `src/stage/weather.ts`의 표가 정한다. 카메라를 옮기거나 시점을 바꾸면 한쪽 건물을 숨기는 `blocksCounter`도 확인한다.
  엔딩 장면에서 시각마다 무엇이 보이는지(밝기, 초롱, 포차 자리, 셔터, 손님)는 `src/stage/ending.ts`의 표와 순수 함수 `endingFrame`이 정하고 `stage.ts`는 그대로 그린다. 문장의 순서와 6초, 누르기는 `src/ui/ending.ts`에 있고, 순간이 시작될 때마다 `stage.playMoment()`를 부른다(`src/main.ts`). 가게 마련의 가게 앞면은 `src/stage/shopfront.ts`가 포차 뒤 빈 가게에 그린다.
  빚을 갚으면 느는 장식은 `src/stage/decor.ts`의 표에 켜지는 순서대로 둔다. 단계는 `src/sim/debt.ts`가 계산하고, 마감 정산에서는 빚 갚기 줄이 뜰 때 화면이 `stage.lightDecor()`를 부른 뒤에 켠다(`src/main.ts`).
- `src/ui`: 캔버스 위에 올리는 DOM 화면. 글자와 버튼은 3D가 아니라 여기에 만든다. 게임 화면은 캠페인을 열 때마다 새로 만든다(`src/ui/screens.ts`).
- `src/sound`: 효과음. `cues.ts`의 `cuesBetween`은 앞뒤 `GameState`를 비교해 낼 소리를 정하는 순수 함수이고, 음악(`public/music`)과 반복하는 소리(골목, 날씨, 냄비, 붓기)는 순수 함수 `soundscape.ts`의 `soundscapeOf`가 장면과 날씨의 표에서 `App`마다 정한다. 곡은 필요할 때 불러오고 하나만 들고 있는다. 음악은 음악 스위치, 나머지는 효과음 스위치를 따른다. 엔딩의 초롱과 셔터 소리는 `stage`가 알려주는 지금 보이는 것을 `cues.ts`의 `endingCues`가 비교해 정한다. `audio.ts`가 Web Audio로 낸다. 효과음 파일은 `public/sfx`에 있고 이름과 변형 수는 `cues.ts`의 `VARIANT_COUNTS`에 둔다. 버튼 소리는 `src/main.ts`의 `click` 리스너가 내며, 제 소리가 있거나 내지 않을 버튼은 `data-sound`로 바꾼다.
- `src/store.ts`: `localStorage`에 저장한다. 나중에 연 탭만 쓸 수 있다.

`Phase`(`prep` → `service` → `closing` → 다음 날 `prep`)가 하루의 뼈대다. 12일째의 `closing`은 다음 날 대신 `ending`으로 가고, 거기서는 새 캠페인이 아니라 시작 화면으로 돌아간다. 빚은 상태에 갚은 돈(`repaid`)만 두고, 갚을 금액, 손님 보너스, 엔딩은 `src/sim/debt.ts`가 여기서 계산한다. `GameState`에는 그날 아침의 상태(`morning`)도 있어 "오늘을 처음부터"가 거기로 돌아간다. 저장의 모양은 `src/sim/save.ts`의 스키마가 정한다. 상태에 필드나 갈래를 더하면 타입 검사가 스키마를 고치라고 알려준다. 저장한 모양이 바뀌면 `SAVE_VERSION`을 올린다.

`stage`와 `ui`는 `Record<Phase, ...>`(시작 화면까지 넣은 `Record<Scene, ...>`) 표로 단계별 모습을 정하므로, 단계를 추가하면 빠진 곳을 컴파일러가 알려준다.

프레임 루프는 `src/stage/stage.ts`에 하나만 있고 움직이는 것이 있거나 밤의 시계가 가거나 비나 눈이 내리거나 엔딩 장면인 동안만 돈다. 이 루프가 흐른 시간을 `tick`으로 보내고, 카메라가 움직이는 동안에는 보내지 않는다. 비와 눈은 낮 준비와 마감 정산에도 내리고 밤을 멈추면 함께 멈춘다. 비나 눈이 없는 낮 준비와 마감 정산, 멈춤처럼 멈춰 있을 때는 상태가 바뀌거나 창 크기가 변하면 한 번만 그린다. 솥의 김과 거품은 밤에는 흐른 시간을 따라 움직이고 낮에는 멈춘 모양으로 그린다. 시점(주방, 정면, 도마)마다 담을 곳, 각도, 숨길 노드는 `src/stage/camera.ts`의 표에 있다. 시작 화면과 마감 정산에서는 판(`src/ui/title.ts`, `src/ui/closing.ts`)이 가리는 크기를 빼고 남은 영역에 정면 시점을 맞춘다. 손질하는 동안에는 도마 시점으로 다가가고 그 위에 SVG 도마(`src/ui/cutting.ts`)를 겹친다.

## 포차 모델

`src/stage/pocha.glb`는 생성물이다. 직접 고치지 않고 `bun run model`로 다시 만든다. 원본은 claude.ai의 3D Builds 아티팩트 "라멘 포차"이고, 거기서 `--built`로 내보낸 JSON을 gzip으로 묶은 것이 `models/pocha.built.json.gz`다.

`tools/model`이 변환한다. 삼각형을 줄이고, 밖에서 안 보이는 면을 지우고, 주변 음영을 꼭짓점 색에 굽는다. 텍스처는 없다.

- 게임에서 따로 움직이거나 누를 물건은 `tools/model/recipe.ts`에서 노드로 나눈다. 규칙에 없는 몸체는 모두 `cart` 하나로 합쳐진다. 노드를 바꾸면 `tests/pocha-model.test.ts`의 목록도 바꾼다.
- 원본은 mm에 Z가 위쪽이고 정면이 -Y다. GLB는 m에 Y가 위쪽이고 정면이 +Z다.
- 초롱 종이는 조명을 받지 않는 재질이다. 밝기는 `Pocha.setGlow`로 정한다.

## 콘텐츠를 추가할 때의 규칙

- 미니게임은 입력의 타이밍과 위치만 `Action`에 담아 보낸다. 품질과 점수 판정은 `src/sim`이 한다.
- `src/sim`에서 `Math.random`과 `Date.now`를 쓰지 않는다. 난수의 상태와 게임 시각은 `GameState`에, 흐른 시간은 `Action`에 넣어 같은 입력이 항상 같은 결과를 내게 한다.
- 단계에 맞지 않는 `Action`은 오류가 아니다. `reduce`가 받은 상태 객체를 그대로 돌려준다.
- 돈은 원 단위 정수다.
- 플레이어에게 보이는 글은 한국어로 쓴다.

## Agent skills

### Issue tracker

이슈와 스펙은 GitHub Issues(`yeongkyo1997/ramen-pocha`)에 두고 `gh`로 다룬다. `docs/agents/issue-tracker.md` 참고.

### Triage labels

기본 라벨 다섯 개를 이름 그대로 쓴다. `docs/agents/triage-labels.md` 참고.

### Domain docs

single-context. 루트의 `GLOSSARY.md`와 `docs/adr/`를 쓴다. `docs/agents/domain.md` 참고.
