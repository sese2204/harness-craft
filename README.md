# harness-craft

내 Claude Code·Codex·Pi 하네스(MCP·스킬·훅·서브에이전트)와 사용 기록을 픽셀 RPG 캐릭터 시트로 만든다.

![harness-craft 카드 예시](docs/card-sample.svg)

## 웹에서 만들기

[sese2204.github.io/harness-craft](https://sese2204.github.io/harness-craft/) 에서 `npx harness-craft` 가 만든 파일을 열면
숨길 이름과 대표 스킬을 눌러서 고르고 카드를 받을 수 있다. 파일은 브라우저 밖으로 나가지 않는다.

## GitHub 프로필에 넣기

> `card` 명령은 0.1.5 부터 쓸 수 있다(2027년 1월 초 배포 예정). 그 전에는 위의 웹에서 만든다.

```bash
npx harness-craft card --name <닉네임>
# → ./harness-card.svg  (움직이는 SVG)
```

`harness-card.svg` 를 프로필 저장소(`<아이디>/<아이디>`)의 `README.md` 옆에 두고 이 줄을 넣는다.

```html
<a href="https://github.com/sese2204/harness-craft"><img src="./harness-card.svg" alt="harness-craft card" width="840"></a>
```

카드에는 많이 쓴 스킬 8개와 서브에이전트 4개의 이름이 들어간다. 자랑할 스킬은 `--feature <스킬>` 로 맨 앞에 둔다. 공개하면 안 되는 이름은 `--hide` 로 뺀다.
MCP 이름은 회사 이름이 섞이기 쉬워 기본으로 빠지고, `--names` 를 주면 들어간다.
기록은 내 컴퓨터에만 있으므로, 갱신하려면 명령을 다시 돌려 파일을 커밋한다.
이름·숨긴 항목·대표 스킬은 `~/.harness-craft.json` 에 기억하므로 옵션을 다시 쓰지 않아도 된다.

## 전체 시트 보내기

```bash
npx harness-craft share --name <닉네임>
# → ./harness-sheet.html  (혼자 열리는 HTML 한 장. 이 파일만 보내면 된다)
```

- MCP 는 장비 6칸, 스킬은 인벤토리, 서브에이전트는 파티, 훅은 패시브 스킬이 된다.
- 레어도·레벨·스탯은 실제 사용 횟수로 정해진다.
- 네트워크를 쓰지 않는다. 환경변수 값·헤더·명령 인자·파일 본문·대화 내용은 담지 않는다.
- MCP 이름은 `비공개-1` 처럼 가린다. `--names` 를 주면 그대로 나온다.
- 보이고 싶지 않은 이름은 `--hide 'acme-*'` 처럼 빼면 파일 데이터에서도 지워진다.

옵션과 읽는 파일 목록은 [packages/collector/README.md](packages/collector/README.md) 에 있다.

## 저장소 구성

| 경로 | 내용 |
|---|---|
| `packages/collector` | npm 패키지 `harness-craft`. 스캔 CLI 와 `share`·`card` 명령 |
| `packages/schema` | 수집 결과(`harness-profile.json`) 타입 |
| `packages/sheet` | 수집 결과를 시트 값으로 바꾸는 규칙(레어도·스탯·레벨) |
| `packages/sheet-ui` | 시트 화면 React 컴포넌트와 폰트 |
| `apps/web` | Next.js 카드 만들기 화면(`/preview`). 파일을 브라우저 안에서만 열고 SVG·PNG·HTML 로 저장한다 |
| `docs` | [수집기 명세](docs/collector-spec.md), [시트 변환 규칙](docs/sheet-mapping.md), [공유 HTML 명세](docs/share-spec.md), [README 카드 명세](docs/card-spec.md), [웹 명세](docs/web-spec.md) |

## 개발

```bash
pnpm install
pnpm -r build
pnpm -r test
pnpm --filter web dev   # http://localhost:3000/preview
```

Node 20 이상, pnpm 11.

## 라이선스

MIT. 폰트 NeoDunggeunmo·Press Start 2P 는 SIL Open Font License 1.1.
