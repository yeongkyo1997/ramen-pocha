# 조사: 비슷한 장사게임의 조작

조사일 2026-12-28. 이슈 #7. 결정 자료이며 여기서 아무것도 정하지 않는다.

출처 표시: 표시가 없으면 개발사·배급사의 글, 상점 페이지, 개발자 인터뷰다. **[2차]**는 유저나 커뮤니티 위키가 쓴 것이다. 웹 페이지의 인용문은 대부분 자동 요약 도구가 뽑은 것이라, 문구를 그대로 옮겨 쓰려면 원문을 다시 확인한다.

## 결론

1. **확인한 마우스 중심 게임의 휴대폰판은 조작과 화면을 새로 만들었다.** Flipline은 Papa's "To Go!"를 "작은 화면용으로 새로 만든 조작과 플레이"라고 소개하고, 단계를 끌기·밀기·탭으로 바꾸고 화면 모서리 버튼으로 작업대를 오간다. 마우스와 터치에 같은 설계를 그대로 쓴 사례의 설명은 확인하지 못했다. → #2 카메라, #8 조리, #9 손질
2. **한 그릇은 '작업대 몇 곳 + 기다림'으로 나뉘고, 기다리는 동안 다른 주문을 만진다.** Papa's 피자는 주문·토핑·굽기·자르기 4곳이고, Overcooked는 냄비를 지킬지 다음 주문을 시작할지(냄비에 불이 날 위험)를 고민하게 한다. → #8, #2
3. **실수는 대개 점수·팁으로 깎고, 다시 만들기 허용 여부는 게임마다 다르다.** Papa's 아이스크림은 버리고 다시 만들 수 있고, CSD 2는 고른 주문을 무를 수 없다. Overcooked는 '늦으면 목숨 하나'에서 '약간 감점'으로 바꿨다. → #8, #10
4. **순서를 고민하게 만드는 장치는 손님별 대기 시간이고, 되살리는 수단을 함께 준다.** CSD 2는 대기 초를 보여 주고 같은 음식을 새로 조리하면 한 번 회복된다. Papa's는 장식으로 더 오래 기다리게 한다. → #10, #13
5. **반복 조작은 뒤에서 자동화로 덜어 준다.** Papa's 아이스크림의 자동 아이스크림 업그레이드, CSD의 autoserve 장비, CSD 2의 미리 조리 칸(개발자 예시: 20-30초 조리가 1-2초). → #9, #13
6. **낮과 밤은 '낮에 만든 것이 밤의 수량·속도가 된다'로 잇는다.** Dave the Diver는 낮에 잡은 생선을 밤에 팔고 번 돈으로 낮 장비를 올린다. PlateUp은 영업이 끝나면 배치와 구매를 계획한다. → #4, #11, #15
7. **하루는 분 단위로 짧고 뒤로 갈수록 조절한다.** PlateUp은 100초에서 시작해 3일마다 25초 늘고 15일이 한 판이다 **[2차: 초 수치]**. 3일마다 난도가 오른다(공식). → #4, #15
8. **첫 난도는 너그럽게 잡고 완화 수단을 두는 쪽으로 고친 사례가 많다.** 포장마차는 데모에서 손님 대기 시간을 늘리고 평판 감점을 줄였다. CSD 2는 무한 인내 모드를, Overcooked AYCE는 주문 타이머 늘리기·끄기를 넣었다. CSD 개발자는 시작 때 고르는 난도 선택이 "작동하지 않는다"고 썼다. → #10, #15

## 1. 한 요리의 조작 수·시간, 틀렸을 때

### Papa's 시리즈
- 피자: 주문 받기 → 토핑 끌어놓기 → 오븐에 넣고 타이머 보고 꺼내기 → 마우스로 선을 그어 자르기. 조작은 마우스. 토핑 개수·종류·위치, 자른 선이 틀리면 감점, 결과는 단계별 정확도 아이콘과 팁. ([Pizzeria FAQ](https://i.flipline.com/games/papaspizzeria/faq.html))
- 아이스크림: 막대가 가운데 올 때 버튼(따르기), 컵을 블렌더로 끌기, 토핑 통을 끌어 놓고 좌우로 움직여 고르게 붓기. "Trash" 버튼으로 다시 만들기. 총점 80% 이상이면 별, 60% 미만이면 그 손님의 별 게이지가 0. ([Freezeria FAQ](https://i.flipline.com/games/papasfreezeria/faq.html))
- 모카 To Go!는 초기 시험에서 주문표와 조립대의 좌우가 반대라 헷갈려해 배치를 주문표에 맞췄고, 점수가 낮은 이유를 보여 주는 화면을 설명한다. ([Flipline Rewind](https://www.flipline.com/blog/archives/19635))

### Cook, Serve, Delicious! (CSD)
- 재료 입력에 키를 지정하는 방식이다([v2.60 패치](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/2403126706535083002)). CSD 2·3에서 키보드·마우스는 1P만 쓸 수 있었다([Re-Mustard Q&A](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1809235871556922)).
- CSD 2: 작업대 번호를 눌러 주문을 연다. 고른 주문은 끝내야 하고 실수는 되돌릴 수 없다. **[2차: 유저가 쓴 FAQ, 개발자가 댓글로 감사]** ([Steam FAQ](https://steamcommunity.com/app/386620/discussions/0/1520386297697292960/))
- 햄버거처럼 '패티를 굽고 기다렸다가 다시 여는' 흐름을 미리 조리 칸에서 즉시 내는 흐름으로 바꿀 수 있다. ([개발자 미리보기](https://chubigans.tumblr.com/post/139981408924/cook-serve-delicious-2-preview-holding))

### Overcooked
- 조작은 "집기 버튼 1, 상호작용 버튼 1, 이동 스틱"으로 일부러 단순하게 했다. 설거지도 일의 하나다. ([Deep Dive](https://www.gamedeveloper.com/design/game-design-deep-dive-building-truly-cooperative-play-in-i-overcooked-i-))
- 재료를 자유롭게 쌓게 했더니 주문을 틀리는 방법이 너무 많아 제약을 늘렸다. ([Road to the IGF](https://www.gamedeveloper.com/design/road-to-the-igf-ghost-town-games-i-overcooked-i-))

### Dave the Diver 초밥집
- 식당 구간에 녹차·맥주 따르기 미니게임과 제한 시간을 넣어 다이빙과 다른 속도를 만들었다. ([Screen Rant 인터뷰](https://screenrant.com/dave-diver-game-interview/))
- 패치에서 일부 기기의 따르기 속도 저하를 고쳤고([v0.6.1.499](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/6368680725424119426)), 맥주 따르기 퀘스트는 3번 실패하면 자동으로 넘어가게 바꿨다([v0.6.1.483](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4732747437198415639)).

### PlateUp!
- "모든 상호작용에 버튼 두 개면 된다." ([Xbox Wire](https://news.xbox.com/en-us/2024/02/16/plateup-combining-kitchen-chaos-and-management/))

### 한국 포장마차·라멘
- 「포장마차」(AnomalyGuys): 1인칭. 플레이어는 홀과 재고를, 삼촌 캐릭터가 주방을 맡는다. ([Steam](https://store.steampowered.com/app/3785710/?l=koreana), [인벤](https://www.inven.co.kr/webzine/news/?news=315219)) 요리까지 하면서 돌발 상황에 대응하는 것은 불가능에 가까워 나눴다는 설명이 있다([게임트릭스](https://www.gametrics.com/news/News01_View.aspx?seqid=66686), 기사).
- 같은 게임 데모 패치에서 조리 시간을 30초에서 25초로 줄였다. ([2026-01-28](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1823191198598920))
- Ramen! Road to Mastery: 주문 암기(종류·면 굳기) → 국물 → 면 삶아 건지기 → 토핑, 제한 시간 안에 많이 팔기. ([Steam](https://store.steampowered.com/app/3733740))

## 2. 겹친 주문의 순서를 정하게 하는 장치

- Papa's: 주문을 늦게 받아도, 늦게 내도 감점. 오븐이 차면 "Save For Later"로 보류한다. ([Pizzeria FAQ](https://i.flipline.com/games/papaspizzeria/faq.html)) 주문표는 자유롭게 늘어놓고, 개발사는 상태별(새 주문·블렌딩·토핑 대기) 묶기를 권한다. 장식은 대기 허용을 늘리고 알림 장비가 손님·완료를 알려 준다. ([Freezeria FAQ](https://i.flipline.com/games/papasfreezeria/faq.html))
- CSD 2: 손님 대기 초 표시, 가게 화제성(buzz)이 높으면 손님은 늘고 인내는 준다. 같은 음식 조리를 시작하면 대기 시간이 손님당 한 번 회복된다. **[2차]** ([Steam FAQ](https://steamcommunity.com/app/386620/discussions/0/1520386297697292960/))
- CSD 2 밸런스 패치: 화제성에 비례해 잡일(chore)에 최대 5초의 여유를 더 줬다. ([v2.51](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/2454911758746186254))
- Overcooked: 냄비를 지킬지 다음 주문을 준비할지의 선택. ([Deep Dive](https://www.gamedeveloper.com/design/game-design-deep-dive-building-truly-cooperative-play-in-i-overcooked-i-))
- PlateUp!: 인내심 관리가 홀 업무의 축. ([Steam](https://store.steampowered.com/app/1599600/PlateUp/)) 팁 문화 카드는 잃은 인내만큼 덜 내게 한다. ([1.1.0](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/4714731755430993682))
- 포장마차: 기다리다 인내심이 바닥난 손님은 낮은 별점을 준다. ([게임트릭스](https://www.gametrics.com/news/News01_View.aspx?seqid=66686), 기사)

## 3. 터치와 마우스

- Papa's Pizzeria To Go!: 작은 화면용으로 조작을 새로 만들고, 끌기·밀기·탭을 쓰며, 모서리 버튼으로 작업대를 오간다. 원작은 마우스. ([앱 소개](https://www.flipline.com/apps/papaspizzeriatogo/), [출시 글](https://www.flipline.com/blog/archives/4875), [원작 FAQ](https://i.flipline.com/games/papaspizzeria/faq.html))
- CSD는 iOS 모바일판이 있었다. ([App Store](https://apps.apple.com/kw/app/cook-serve-delicious-mobile/id694340130), [개발사](https://www.vertigogaming.net/blog/?page_id=2249)) 터치 조작이 어땠는지는 확인하지 못함.
- PlateUp!은 마우스 좌우 버튼을 키 설정에 넣을 수 있게 했을 뿐이며([2024-11 업데이트](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/6148070194801730846)), 터치 설계는 확인하지 못함.
- 우리 게임은 웹에서 PC·휴대폰을 함께 지원하므로, 위 사례가 그대로 답이 되지 않는다. 탭·끌기처럼 마우스로도 같은 동작이 되는 입력을 시제품(#8, #9)에서 직접 확인해야 한다(조사자의 해석).

## 4. 낮 준비와 밤 장사의 연결

- Dave the Diver: "낮에 생선을 잡고 밤에 요리"하는 구조이고 낮·밤을 나눈 것이 효과가 컸다고 설명한다. ([Game Developer](https://www.gamedeveloper.com/design/dave-the-diver)) 번 돈으로 장비를 강화한다. ([Steam](https://store.steampowered.com/app/1868140/DAVE_THE_DIVER/)) 초밥집은 원래 메뉴만 정하면 자동 운영할 계획이었으나 직접 조작으로 바꿨다. ([SE Daily](https://softwareengineeringdaily.com/2024/04/09/developing-dave-the-diver-with-jaeho-hwang-and-minsuk-cha/))
- PlateUp!: 문을 닫으면 계획 시간이고, 번 돈으로 장비를 사서 배치한다. ([Steam](https://store.steampowered.com/app/1599600/PlateUp/), [Xbox Wire](https://news.xbox.com/en-us/2024/02/16/plateup-combining-kitchen-chaos-and-management/))
- CSD 2·3: 미리 조리 칸에 만들어 두고 몰리는 시간에 꺼낸다. ([개발자 미리보기](https://chubigans.tumblr.com/post/139981408924/cook-serve-delicious-2-preview-holding)) Re-Mustard는 "난도를 맞출 수 있게" 미리 조리 칸을 뺐다. ([Q&A](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1809235871556922))
- Papa's: 단골이 무엇을 좋아하는지 알면 주문 전에 미리 만들기 시작할 수 있고, 꾸밈 상점은 하루 시작 전에 연다. ([Freezeria FAQ](https://i.flipline.com/games/papasfreezeria/faq.html))

## 5. 하루 길이와 난도 상승

- PlateUp!: 15일이 기본 목표([Steam](https://store.steampowered.com/app/1599600/PlateUp/)), "3일마다 열기가 오른다"([Xbox Wire](https://news.xbox.com/en-us/2024/02/16/plateup-combining-kitchen-chaos-and-management/)). 시간 막대는 100초에서 3일마다 25초 늘고(15일째 225초), 막대가 끝나면 새 손님이 안 온다 **[2차]**. ([커뮤니티 위키](https://wiki.plateupgame.com/gameplay/DailyOperations))
- CSD: 하루에 손님이 끊임없이 몰리는 러시아워가 두 번. ([개발자 글](https://gamemaker.io/en/blog/csd-difficult-games-for-everyone)) CSD 2 v2.0은 러시아워 없음·무한 인내의 Zen 모드를 넣었다(대신 동메달까지). ([v2.0](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/2842216343274501582))
- CSD 3 이후: 난도 때문에 환불했다는 비율(사유를 적은 환불 중)이 CSD 2 16%, CSD 3 20%. 플레이어가 난도를 중간에 바꾸지 않고 그만두므로, 어려운 음식을 고르면 보상을 더 주는 방식을 택했다. ([Deep Dive](https://www.gamedeveloper.com/design/deep-dive-cook-serve-forever-and-difficulty-levels))
- Overcooked: 라운드 제한 시간 안에 최대한 많이 내는 구조([Deep Dive](https://www.gamedeveloper.com/design/game-design-deep-dive-building-truly-cooperative-play-in-i-overcooked-i-)). AYCE의 보조 모드는 주문·레벨 타이머 늘리기와 주문 타이머 끄기를 제공한다. ([Team17 FAQ](https://www.team17.com/news/overcooked-all-you-can-eat-updated-faqs))
- Papa's: 레벨이 오르면 토핑·컵·손님이 늘고, 하루 마지막에 까다로운 "Closer" 손님이 온다. ([Freezeria FAQ](https://i.flipline.com/games/papasfreezeria/faq.html))
- 포장마차 데모 패치: 도둑 첫 등장을 2일에서 3일로 늦추고 빈도를 낮췄으며, 평판 감점 완화, 대기 시간 증가. ([2026-01-28](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1823191198598920))
- Midnight Ramen Shop: 긴장감을 위해 하루를 줄이고 손님을 더 자주 오게 했다. 첫날 홀과 주방 전환을 어려워해 A/D·화살표 전환과 안내 막대를 넣었다. ([v0.1.5](https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1825727806713994)) → #2에도 해당한다.

## 확인하지 못한 것

- 게임별 한 요리의 정확한 조작 횟수와 걸리는 초. Papa's, CSD, Overcooked, Dave the Diver 모두 1차 수치를 찾지 못함.
- Dave the Diver 차·맥주 따르기의 정확한 동작(누르고 있다 떼기 여부)과 실패 시 손해. 읽을 수 있는 1차 설명이 없었다.
- Papa's, CSD, Dave the Diver의 하루 실제 길이(분). Overcooked 라운드 길이의 1차 수치.
- PlateUp!의 주문별 인내 시간. 하루 초 수치는 개발사 확인이 없다.
- 전화 주문을 받아 기억하는 조작(#12)을 다룬 개발사 설명.
- 터치와 마우스를 한 설계로 지원한 장사게임의 개발 설명.
- "한국 포장마차 소재"는 「포장마차」 위주로만 봤다. 붕어빵 타이쿤(컴투스플랫폼·아름게임즈)은 [보도자료](https://on.com2us.com/press/%EC%BB%B4%ED%88%AC%EC%8A%A4%ED%94%8C%EB%9E%AB%ED%8F%BC-%EC%95%84%EB%A6%84%EA%B2%8C%EC%9E%84%EC%A6%88-%ED%9E%90%EB%A7%81-%EA%B2%8C%EC%9E%84-%EB%B6%95%EC%96%B4%EB%B9%B5-%ED%83%80%EC%9D%B4/)에 "간편한 조작" 외의 설명이 없다.
- 개발사 발표 영상(GDC 등)은 보지 못했다. 일부 인터뷰 사이트(Push Square, Nintendo Life 등)는 접근이 거부돼 제외했다.
