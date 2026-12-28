# 버릴 시제품: 돈의 균형 (이슈 #15)

화면 없이 규칙만으로 12일 캠페인을 여러 번 돌린다. main에 합치지 않는다.

    echo '[{"name":"최종"}]' | bun tools/eco-final.ts                     # 실력별 결말
    echo '[{"name":"다 쓰기","o":{"buy":"greedy"}}]' | bun tools/eco-run.ts # 사는 전략 비교 (balanced, never, greedy)
    echo '[{"name":"간장만"}]' | bun tools/eco-value.ts                    # 항목 하나의 값어치
    echo '["curve"]' | bun tools/eco-check.ts                             # curve, first, special, grade

숫자는 economy-prototype.ts의 P에 모두 있고, 설정의 p로 덮어쓸 수 있다.
가상 플레이어의 손 빠르기와 실수 폭은 어림이다. 사람을 재서 얻은 값이 아니다.
