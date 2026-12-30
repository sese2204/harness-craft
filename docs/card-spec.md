# README 카드(card) 명세 v1

`harness-craft card` 는 캐릭터 시트의 요점을 **움직이는 SVG 한 장**(`harness-card.svg`, 840×400)으로 만든다.
GitHub README 는 HTML 시트를 그리지 못하므로, `<img>` 로 바로 뜨는 그림이 따로 필요하다.

## 명령

```
harness-craft card [--out <file>] [--name <이름>] [--hide <glob>]... [--feature <스킬>]... [--names] [--reset] [--no-usage] [--no-plan] [--home <dir>]
```

옵션과 저장되는 설정은 `share` 와 같다([share-spec.md](share-spec.md)). `--descriptions` 는 없다.
다른 명령의 옵션을 섞으면 exit 2. 끝나면 README 에 붙일 줄을 stderr 에 출력한다. 이 저장소로 가는 링크로 이미지를 감싼다.

## 공개되는 것

하네스를 자랑하는 카드이므로 **스킬 8개와 서브에이전트 4개의 이름과 사용 횟수**를 적는다. 스킬은 `--feature` 로 고른 것(아이콘에 별)이 먼저고 나머지는 많이 쓴 순서다. 에이전트 이름표는 폭이 좁아
`opus-`·`sonnet-`·`haiku-` 접두어를 뗀다. 긴 이름은 `…` 로 줄인다. 공개하면 안 되는 이름은 `--hide` 로 뺀다.
MCP 이름은 회사 이름이 섞이기 쉬워 기본으로 적지 않고, `--names` 를 주면 장착한 것만 한 줄로 적는다. 장비는 본체가 입은 모습으로만 보인다. 구독 등급은 글자로 적지 않지만 무대 배경으로 짐작할 수 있다(`--no-plan` 으로 뺀다).

## GitHub 제약과 그에 따른 선택

| 제약 | 선택 |
|---|---|
| `<img>` 안에서는 스크립트가 돌지 않는다 | 움직임은 CSS 애니메이션만 쓴다 |
| 외부 파일을 불러오지 못한다 | 폰트 두 개를 data URI 로 넣는다(파일 약 120KB) |
| 애니메이션이 멈춘 화면도 있다 | 정지 화면이 곧 완성된 카드다. `prefers-reduced-motion` 이면 모두 끈다 |
| SVG 요소의 CSS `filter` 는 브라우저마다 다르다 | 에픽·레전더리 테두리는 필터 대신 `stroke` 로 그린다 |

## 움직임

- 열릴 때 EXP·MP·스탯 막대가 차오른다.
- 8초마다 본체가 뛰어 주무기를 휘두르고(무기가 있을 때 궤적 색은 그 레어도), 동료들이 차례로 뛴다.
- 휘두를 때마다 카드 맨 앞 스킬 3개를 돌아가며 `<스킬 이름> 시전!` 말풍선으로 외친다.
- 눈 깜빡임, 숨쉬기, 레전더리 반짝이, 횃불.
- 테두리는 레벨 구간을 따른다: 견습 나무, 정식 은, 숙련 보라, 각성 금(빛이 훑고 지나간다).

## 구현

그림은 `packages/sheet-ui/src/card.tsx`, SVG 문자열로 만드는 곳은 CLI 와 웹이 함께 쓰는 `cardSvg.tsx` 다. 본체 도트와 겹치는 순서는 시트와 같은 `heroLayers.ts` 를 쓴다.
`scripts/build-card-renderer.mjs` 가 `share/card.tsx` 를 React 서버 렌더러와 함께 `dist/card-renderer.cjs` 로 묶으므로
런타임 의존성은 늘지 않는다. CLI 는 `card` 를 실행할 때만 이 파일을 읽는다.
