# 모바일 웹의 제약 (이슈 6)

조사일 2026-12-28. 공식 명세, 브라우저 제작사의 글과 호환성 데이터를 근거로 했다. 실제 기기 시험은 하지 않았다. 결정은 하지 않고 결정에 들어갈 사실만 적는다.

"BCD"는 MDN browser-compat-data 8.1.14(2026-12-17)이다: https://unpkg.com/@mdn/browser-compat-data@8.1.14/data.json

## 결론

1. **iOS Safari는 저장한 진행 상황을 지울 수 있다.** 사이트와 상호작용 없이 Safari를 7일 쓰면 localStorage, IndexedDB 등 스크립트가 쓴 저장소를 모두 지운다. 홈 화면에 추가한 웹 앱은 예외지만 저장소가 Safari와 분리된다. → 저장과 이어하기, 배포와 공개 방식.
2. **용량은 문제가 아니다.** localStorage는 출처당 5 MiB, IndexedDB는 그보다 훨씬 크다. 문제는 삭제 조건과 비공개 모드다. → 저장 방식.
3. **소리는 첫 조작 뒤에만 나고, iPhone 무음 상태에서는 Web Audio가 기본으로 안 들린다.** `navigator.audioSession.type = "playback"`(Safari 16.4 이상)이 WebKit 버그 댓글에 나온 해법이다. → 소리와 음악, 시작 화면, 소리에만 의존하는 손맛 신호(전화벨, 익힘 신호).
4. **iPhone에는 요소 전체 화면도 방향 고정도 없다.** 주소창이 있는 브라우저 화면에서 가로와 세로를 모두 견뎌야 하거나, 게임이 "돌려 주세요"를 안내해야 한다. → 카메라와 화면 전환.
5. **iPhone에서는 `navigator.vibrate`가 없다.** 진동은 Android에서만 되는 덤이다. → 조리와 손질의 손맛.
6. **끌기와 길게 누르기는 브라우저 동작과 부딪힌다.** 조작 영역에 `touch-action: none`, 선택 방지, `pointercancel` 처리가 필요하다. 페이지 확대는 viewport 메타로 막을 수 없다. → 조리, 손질 미니게임의 조작과 화면의 버튼 배치.
7. **백그라운드로 가면 화면 갱신이 멈추고, 그대로 종료될 수 있다.** `visibilitychange`의 hidden이 저장을 믿을 수 있는 마지막 시점이다. → 저장 시점, 하루의 시간 흐름, 손님 인내심(자리 비운 시간을 셀지).
8. **WebGL 컨텍스트는 언제든 잃을 수 있다.** Three.js는 복구를 처리하지만, 지금 코드는 상태가 바뀔 때만 그리므로 복구 뒤 다시 그리기를 따로 걸어야 할 수 있다(코드에서 추론, 시험 안 함). → 구현 메모.

## 1. 저장

- 7일 규칙: ITP는 "사용자 상호작용 없이 Safari를 7일 사용"하면 IndexedDB, localStorage, Media keys, SessionStorage, Service Worker 등록과 캐시를 지운다. https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/ , 현행 정책 문서 https://webkit.org/tracking-prevention/
- 홈 화면 웹 앱의 도메인은 이 7일 삭제에서 제외되고, 데이터는 Safari와 분리된다. https://webkit.org/tracking-prevention/
- iOS 26부터는 홈 화면에 추가한 모든 사이트가 기본으로 웹 앱으로 열린다(사용자가 끌 수 있다). https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
- 용량(Safari 17 이상): 브라우저 앱은 출처당 디스크의 60%까지, 그 밖의 WebKit 앱(앱 안의 웹뷰)은 15%까지. 넘으면 `QuotaExceededError`. https://webkit.org/blog/14403/updates-to-storage-policy/
- 그 밖의 삭제: 전체 한도 초과나 기기 저장 공간 부족 때 가장 오래 안 쓴 출처부터 통째로 지운다. 기본은 best-effort이며 `navigator.storage.persist()`로 persistent를 요청할 수 있다. WebKit은 홈 화면 웹 앱으로 열었는지 같은 기준으로 허용을 정한다. 같은 글.
- Web Storage는 출처당 localStorage 5 MiB, sessionStorage 5 MiB. Chromium 계열은 출처당 디스크의 60%까지. 비공개 모드의 데이터는 보통 창을 닫으면 지워진다. https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria (MDN, 브라우저 제작사 문서는 아니다)

## 2. 소리

- Chrome: 사용자 조작 전에 만든 `AudioContext`는 `suspended`이고, 조작 뒤 `resume()`을 불러야 한다. https://developer.chrome.com/blog/autoplay
- 명세: 브라우저는 페이지에 사용자 활성화가 생기기 전까지 AudioContext 시작을 막을 수 있다. 상태에는 `interrupted`도 있어 끊긴 뒤 복귀를 처리해야 한다. https://webaudio.github.io/web-audio-api/
- iOS의 `<audio>`, `<video>` 재생은 `touchend`, `click`, `doubleclick`, `keydown` 처리 안에서 직접 시작해야 한다(2016년 글). https://webkit.org/blog/6784/new-video-policies-for-ios/
- 무음 스위치: WebKit 버그 237322의 보고는 "무음이면 `<audio>`는 들리고 Web Audio는 안 들린다"이다. 2024-09-25 댓글은 iOS 17부터 `navigator.audioSession.type = "playback"`을 설정하면 되고, 기본값 `ambient`는 무음 때 소리를 끈다고 답한다. https://bugs.webkit.org/show_bug.cgi?id=237322
- Audio Session API는 W3C 초안이며 https://w3c.github.io/audio-session/ , BCD 기준 Safari/iOS 16.4 이상에만 있고 Android Chrome에는 없다.
- `playback`으로 두면 사용자가 무음으로 해 둔 뜻과 어긋난다. 음소거 버튼을 둘지는 설계 몫이다.

## 3. 화면

- 전체 화면: `Element.requestFullscreen`은 iOS에서 iPad만 부분 지원(16.4 이상)이다. 끌 수 없는 겹침 버튼이 있고 아래로 쓸면 나가져서 BCD가 "게임에는 맞지 않을 수 있다"고 적었다. iPhone은 없다(BCD). WebKit 버그는 아직 NEW다. https://bugs.webkit.org/show_bug.cgi?id=206854
- Android Chrome 71 이상, Samsung Internet 10 이상은 지원한다(BCD).
- 방향 고정: `screen.orientation.lock()`은 Android Chrome과 Samsung Internet은 지원, Safari/iOS는 미지원(BCD). Safari 16.4에서는 실험 설정으로만 있었다. https://webkit.org/blog/13966/webkit-features-in-safari-16-4/
- 매니페스트의 `orientation`도 Safari/iOS는 미지원, `display`는 iOS 11.3부터 지원(BCD).
- 주소창과 높이: `vh`는 주소창이 펼쳐져도 바뀌지 않아 `100vh`가 화면을 넘친다. `svh`(펼침 기준), `lvh`(접힘 기준), `dvh`(따라 변함)를 쓴다. `dvh` 갱신은 60fps가 아니며, 화상 키보드는 이 단위에 반영되지 않는다. https://web.dev/blog/viewport-units
- `dvh`는 iOS 15.4, Chrome 108, Samsung Internet 21 이상(BCD). 지금 `src/ui/style.css`의 캔버스는 이미 `100dvh`다.
- 화면 꺼짐 방지(Wake Lock)는 iOS 16.4 이상이며, 홈 화면 웹 앱에서는 18.4부터 된다(BCD).

## 4. 터치

- `touch-action`은 브라우저의 이동과 확대를 막을지 정한다. 명세 예시가 게임 캔버스에 쓸 `canvas { touch-action: none; }`이다. 브라우저가 이동이나 확대를 시작하면 `pointercancel`이 온다. https://w3c.github.io/pointerevents/
- `none`은 iOS 13 이상, `manipulation`은 iOS 9.3 이상(BCD). `manipulation`은 두 번 탭 확대를 없애 탭 지연을 줄인다. https://webkit.org/blog/5610/more-responsive-tapping-on-ios/
- iOS 10부터 Safari는 `user-scalable=no`와 최소, 최대 배율을 무시한다. https://webkit.org/blog/7367/new-interaction-behaviors-in-ios-10/
- 길게 누르기: `-webkit-touch-callout: none`은 iOS 전용이다. `user-select`는 iOS에서 27.3 전까지 `-webkit-` 접두어가 필요하다(BCD).
- 당겨서 새로고침 등 스크롤 연쇄: `overscroll-behavior`는 iOS 16 이상이지만, 스크롤할 내용이 없는 컨테이너에는 효과가 없는 부분 지원이다(BCD).
- 진동: `navigator.vibrate`는 Android Chrome, Samsung Internet만 지원하고 iOS는 없다. Chrome 60부터 사용자 조작이 필요하다(BCD). 화면이 보이지 않으면 동작하지 않는다. https://w3c.github.io/vibration/
- iOS 18부터 사용자가 `<input type="checkbox" switch>`를 탭하면 햅틱이 한 번 난다. https://webkit.org/blog/15865/webkit-features-in-safari-18-0/ 스크립트로 진동을 내는 공식 수단은 아니다.

## 5. 성능, 메모리, 백그라운드

- 명세: 모바일의 전원 이벤트 같은 일로 컨텍스트를 언제든 잃을 수 있다. `webglcontextlost`에서 `preventDefault()`를 해야 복구 이벤트가 오고, 복구 뒤에는 텍스처와 버퍼를 다시 만들어야 한다. https://registry.khronos.org/webgl/specs/latest/1.0/
- Three.js r188의 `WebGLRenderer`는 손실 때 `preventDefault()`를 하고, 복구 때 GL 상태를 다시 초기화한다. https://unpkg.com/three@0.188.0/src/renderers/WebGLRenderer.js
- 쓸 수 있는 VRAM은 조회할 수 없다. 보수적으로 예산을 잡고, 손실을 처리하고, 품질 설정을 제공하라는 것이 권고다. https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices (MDN)
- iOS에서 백그라운드 뒤 컨텍스트를 잃는 버그가 실제로 있었다(iPadOS/iOS 17, 17.1에서 고쳤다는 보고). https://bugs.webkit.org/show_bug.cgi?id=261331 , https://bugs.webkit.org/show_bug.cgi?id=262628 특정 iOS 빌드(18.7.2 RC)에서 WebGL 전체가 깨졌다가 정식판에서 고쳐진 적도 있다. https://bugs.webkit.org/show_bug.cgi?id=301800
- 숨은 탭에서는 대부분의 브라우저가 `requestAnimationFrame`을 멈춘다. https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame (MDN)
- Chrome은 숨은 페이지의 연쇄 타이머를 초당 1회, 조건에 따라 분당 1회로 늦춘다. https://developer.chrome.com/blog/timer-throttling-in-chrome-88
- 숨은 페이지는 얼려지거나 이벤트 없이 버려질 수 있다. 모바일에서는 `beforeunload`, `pagehide`, `unload`가 안 올 수 있어 hidden 전환 때 저장하라고 권한다. https://developer.chrome.com/docs/web-platform/page-lifecycle-api (Chrome 기준)
- 현재 모델(삼각형 약 7만 3천, 그리기 약 21번, GLB 1.4MB, 이슈의 수치)이 모바일에서 충분한지 판정할 1차 출처의 기준은 찾지 못했다. 실제 기기에서 재야 한다. 지금 코드는 `devicePixelRatio`를 2로 제한한다(`src/stage/stage.ts`).

## 확인하지 못한 것

- 실제 기기 동작 전부. 특히 iOS 27에서 무음 스위치와 Web Audio, `audioSession` 해법이 듣는지 확인하지 못함.
- `persist()`가 허용되면 Safari 7일 삭제도 면제되는지 확인하지 못함.
- 카카오톡 같은 앱 안 브라우저의 저장, 소리, 전체 화면 동작 확인하지 못함. 링크로 공유하면 이 경로가 흔할 수 있으나 그 비중도 확인하지 못함.
- Android에서 방향 고정에 전체 화면이 먼저 필요한지 확인하지 못함.
- iOS Safari의 탭 메모리와 WebGL 메모리 한도 수치, 삼각형과 그리기 횟수의 권장 예산 확인하지 못함.
- iOS가 백그라운드 탭을 언제 버리는지의 Apple 공식 설명 확인하지 못함.
- `switch` 햅틱을 스크립트로 일으킬 수 있는지 확인하지 못함.
- Android에서 길게 누르기 메뉴(`contextmenu`)를 막는 동작은 1차 출처를 확인하지 못함.
- Khronos 위키의 컨텍스트 손실 문서는 자동 접근이 거부되어(403) 명세로 대신했다.
