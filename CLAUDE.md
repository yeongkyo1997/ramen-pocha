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
bun test tests/game.test.ts        # 테스트 파일 하나
bun test -t "다음 날"              # 이름으로 테스트 고르기
```

`vite build`는 타입을 검사하지 않는다. `bun run typecheck`는 tsconfig 세 개(전체, `src/sim`, `tests`)를 차례로 검사한다.

## 구조

데이터는 한 방향으로 흐른다. 입력이 `Action`이 되고, `reduce`가 새 `GameState`를 만들고, 화면이 그 상태를 그린다. 이 연결은 `src/main.ts`에만 있다.

- `src/sim`: 게임 규칙. 순수 함수와 읽기 전용 상태만 둔다. DOM 타입은 `src/sim/tsconfig.json`이, Three.js와 바깥 폴더 import는 `biome.json`이 막는다.
- `src/stage`: Three.js 3D 화면. 상태를 읽어서 그리기만 한다.
- `src/ui`: 캔버스 위에 올리는 DOM 화면. 글자와 버튼은 3D가 아니라 여기에 만든다.

`Phase`(`prep` → `service` → `closing` → 다음 날 `prep`)가 하루의 뼈대다. `stage`와 `ui`는 `Record<Phase, ...>` 표로 단계별 모습을 정하므로, 단계를 추가하면 빠진 곳을 컴파일러가 알려준다.

지금은 상태가 바뀌거나 창 크기가 변할 때만 화면을 그린다. 애니메이션을 처음 넣을 때 프레임 루프를 `src/stage`에 추가한다.

## 콘텐츠를 추가할 때의 규칙

- 미니게임은 입력의 타이밍과 위치만 `Action`에 담아 보낸다. 품질과 점수 판정은 `src/sim`이 한다.
- `src/sim`에서 `Math.random`과 `Date.now`를 쓰지 않는다. 난수 시드와 게임 시각은 `GameState`에, 흐른 시간은 `Action`에 넣어 같은 입력이 항상 같은 결과를 내게 한다.
- 단계에 맞지 않는 `Action`은 오류가 아니다. `reduce`가 받은 상태 객체를 그대로 돌려준다.
- 돈은 원 단위 정수다.
- 플레이어에게 보이는 글은 한국어로 쓴다.
