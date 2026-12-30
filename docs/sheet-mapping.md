# 수집 데이터 → 캐릭터 시트 변환 규칙 v1

`harness-profile.json`(docs/collector-spec.md)을 설계안 「Character Sheet」 화면 값으로 바꾸는 규칙이다.
순수 함수로 `packages/sheet` 에 두고, 웹 화면과 나중의 README SVG 카드가 함께 쓴다.

입력은 `HarnessProfile` 과 `Visibility`(사용자가 숨긴 항목) 두 개다. 숨긴 항목은 변환 **전에** 빼서,
순위·레어도·스탯에도 영향을 주지 않는다. 같은 입력이면 같은 출력이어야 한다(난수·현재 시각 금지, 색은 이름 해시로).

## 합치기

Claude Code, Codex, Pi 를 한 캐릭터로 합친다. MCP 는 이름이 같으면 하나로 합치고 `calls` 를 더한다(Pi MCP 의 `calls` 는 직접 호출과
codemode 안 호출을 합친 것). 스킬·에이전트는 `source` 가 달라도 이름이 같으면 합치고 `uses` 를 더한다. 어느 도구에서 왔는지는
`origins: ('claude'|'codex'|'pi')[]` 로 이 순서대로 남긴다. 설명은 먼저 나온 빈 문자열이 아닌 것(Claude Code → Codex → Pi 순).
`pi` 키가 없는 예전 파일은 Pi 가 없는 것으로 본다. Pi 에는 에이전트·훅이 없어 파티·패시브에는 들어가지 않는다.
에이전트는 `claudeCode.agents` 와 `codex.agents`(예전 파일에는 없을 수 있음)를 합친다. 설명은 먼저 나온 빈 문자열이 아닌 것,
모델은 먼저 나온 null 이 아닌 것을 쓴다(Claude Code 쪽이 먼저). 기본 에이전트(`source: 'builtin'`)도 같은 규칙으로 합친다.
스킬의 `lastUsedAt` 은 가장 늦은 것, `lines`·`files` 는 큰 값, `refs` 는 세 목록을 각각 합집합(이름순)으로 합친다. 없는 값은 건너뛴다.

숨긴 항목은 목록에서 뺄 뿐 아니라, 숨긴 스킬·에이전트·MCP 이름을 다른 스킬의 `refs` 에서도 뺀다.

## 레어도 (스킬·장비 공통)

내 항목끼리의 순위가 아니라 실제 사용 횟수로 정한다. 같은 등급이 누구의 시트에서든 같은 사용량을 뜻하게 하려는 것이다.
(예전에는 순위 상위 10% 를 레전더리로 두어, MCP 를 하나라도 쓴 사람은 1등 MCP 가 늘 레전더리 투구=왕관이 됐다.)

| 등급 | MCP 장비(호출 수) | 스킬(사용 수) |
|---|---|---|
| 커먼 | 50 미만 | 5 미만 |
| 레어 | 50 이상 | 5 이상 |
| 에픽 | 300 이상 | 30 이상 |
| 레전더리 | 1,000 이상 | 100 이상 |

기준값은 `packages/sheet/src/rank.ts` 의 `MCP_RARITY`·`SKILL_RARITY` 다. 칸에 들어가는 순서는 여전히 사용 횟수 순(동률은 이름순)이다.

## 칸별 규칙

| 칸 | 규칙 |
|---|---|
| 장비 6칸 | MCP 를 calls 내림차순(동률 이름순) 상위 6개. 슬롯 순서 투구·갑옷·보조·주무기·장신구·신발. 6개 미만이면 빈 슬롯("빈 칸")을 그린다. 아이콘은 이름 키워드(github→shield, postgres·sql·db·data→gear, notion·obsidian·doc·wiki→book, slack·mail·notify→bolt, playwright·browser·chrome·aside→eye, file·fs→key, search·exa→scroll) 없으면 이름 해시로 10종 중 하나 |
| 장비 요약 | `MCP 장비 {장착}/6 장착 · 스킬 {전체}개 보유` |
| 스킬 인벤토리 | 대표 스킬(`featured`, 고른 순서) 다음에 uses 내림차순으로 모두 9개. 제목 옆 `{9 또는 그 이하} / {전체}`. 아이콘은 이름 해시. 툴팁: 설명, 사용 횟수, 최근 사용(`YYYY.MM.DD`, UTC 날짜), 획득, 구성(`SKILL.md 220줄 · 파일 5개`), 부르는 것(스킬·에이전트·MCP 칩, 합쳐 6개까지 + `외 N`). 값이 없는 줄은 그리지 않는다. 획득은 출처 중 사용자 것이 있으면 `직접 제작`, 없고 저장소 스킬이면 `저장소`, 없으면 첫 플러그인의 `플러그인 {이름}`, 그것도 없으면 `기본 제공` |
| 파티 | 에이전트 uses 내림차순 상위 4개. 역할 배지 = 이름에서 `opus-`·`sonnet-`·`haiku-` 접두어를 뗀 뒤 대문자(최대 12자). 직업 = 모델 이름에 든 글자로(아래 「직업」). 머리·옷 색은 이름 해시로 팔레트에서. 제목 옆 `서브에이전트 {전체}` |
| 패시브 | 훅을 이벤트별로 묶어 이벤트 4개까지(PreToolUse, PostToolUse, Stop, Notification, SessionStart, SessionEnd, UserPromptSubmit 순 우선). 이름은 그 이벤트 훅 중 `inline` 이 아닌 라벨 하나, 없으면 기본 이름(아래). 설명 = `핸들러 {n}개` |
| 스탯 6축 | 아래 |
| 레벨 | 아래 |
| 칭호 | 가장 높은 스탯에 따라(아래). 동률이면 축 순서상 앞선 것, 모두 0점이면 `새내기 모험가` |

### 직업

모델 이름을 소문자로 바꿔 아래 순서대로 찾고, 처음 맞은 것을 쓴다. Claude 계열을 먼저 본다.
Claude 계열은 글자가 어디 들어 있든 맞는다. Codex 의 `luna`·`sol`·`astra` 는 `-`·`_`·`.` 나 처음·끝으로 둘러싸인
한 토막일 때만 맞는다(`/(^|[-_.])sol([-_.]|$)/`). 그래서 `console-…` 은 마법사가 아니다.

| 모델 이름에 든 글자 | 직업 |
|---|---|
| `opus` | 마법사 |
| `sonnet` | 궁수 |
| `haiku` | 도적 |
| `fable` | 현자 |
| `luna` (Codex) | 궁수 |
| `sol` (Codex) | 마법사 |
| `astra` (Codex) | 도적 |
| `gpt`, `codex`, `o3`, `o4` (그 밖의 Codex 모델) | 전사 |
| 그 외·모델 없음 | 전사 |

### 패시브 기본 이름

PreToolUse 도구 사용 전 검문 · PostToolUse 사용 후 정리 · Stop 마무리 의식 · Notification 알림 종 ·
SessionStart 출정 준비 · SessionEnd 귀환 기록 · UserPromptSubmit 명령 해석 · 그 외 이벤트 이름 그대로.

### 스탯 6축 (0~100)

`score(x, half) = round(100 × x / (x + half))`

`half` 는 50점이 되는 원점수다. 75점은 3배, 90점은 9배, 99점은 99배가 필요하고 100점은 199배를 넘어야 반올림으로 찍힌다.
점수가 높을수록 1점 올리기가 어려워지고, 많이 쓰는 사람끼리도 차이가 남는다. (예전 공식은 cap 에서 100 으로 막혀 헤비 유저가
모두 81~100점에 몰렸다.) `half` 는 보통 사용자가 50점 근처가 되도록 잡고, 실제 분포를 보며 조정한다.

| 축 | x | half(50점) | 칭호 |
|---|---|---|---|
| 자동화 | 훅 핸들러 수 × 20 + 스킬 uses 합 | 300 | 자동화 장인 |
| 지침력 | CLAUDE.md 줄 + Codex AGENTS.md 줄 + Pi AGENTS.md 줄 + 스킬 수 × 10 | 300 | 규칙 설계자 |
| 에이전트 지휘 | 에이전트 uses 합(Claude Code + Codex) + subagentRuns + Codex subagentActivities(서브에이전트를 띄운 횟수) + Pi subagentRuns(subagent 도구가 띄운 에이전트 수) | 300 | 파티 지휘관 |
| 도구 활용 | MCP calls 합(세 도구 합친 MCP 의 calls) | 500 | 장비 수집가 |
| 실행력 | builtinTools 의 Bash + Read + Edit + Write + Grep + Glob + Codex commandExecutions + Pi builtinTools 의 bash + powershell + read + edit + write + grep + find | 10,000 | 터미널 해결사 |
| 꾸준함 | `activity.activeDays`(모든 도구 활동일의 합집합, 같은 날은 하루). `activity` 가 없거나 null 이면 Claude·Codex·Pi activeDays 중 가장 큰 값 | 30 | 성실한 모험가 |

Pi 의 `find` 는 Claude Code 의 Glob 과 같은 일이라 넣고, `ls`·`codemode`·`tool_search` 는 넣지 않는다(Claude Code 쪽도 LS 는 뺀다).

설계안의 「프롬프트력·디버깅·문서화」는 수집 데이터로 잴 수 없어서 「지침력·실행력·꾸준함」으로 바꿨다.
usage 가 없으면(`--no-usage`) 사용 기반 축은 0 이다.

### 레벨

`exp = Claude toolCalls + Codex commandExecutions + Codex mcpCalls + Pi toolCalls`

Pi toolCalls 에는 codemode 스크립트 안에서 부른 도구도 들어 있다(codemode 호출 자체도 1회).
`level = floor(sqrt(exp / 25))`, 다음 레벨까지 진행률 = `(exp − 25·L²) / (25·((L+1)² − L²))`.
EXP 표시는 `EXP {exp − 25·L²} / {25·((L+1)² − L²)}`.

## 본체 캐릭터

맨몸 위에 직업 옷, 등급별 장비, 레벨 구간 표시를 겹쳐 그린다(`packages/sheet-ui/src/hero.tsx`, 계산은 `packages/sheet/src/hero.ts`).

**직업.** Claude Code·Codex·Pi 중 활동일이 가장 많은 도구(동률이면 Claude Code, 그다음 Codex, 그다음 Pi)를 주 도구로 보고(Codex 는 `codex exec` 를 뺀 대화형 세션이 있던 날 `usage.interactiveDays`), 그 도구에서 가장 많이 쓴 모델로 정한다.
모델 사용 횟수는 `usage.models`(Claude·Pi 는 응답 메시지 수, Codex 는 대화형 세션 턴 수)이고, 없으면 설정 파일의 모델을 쓴다.
모델 → 직업 규칙은 파티원과 같다(opus·sol 마법사, sonnet·luna 궁수, haiku·astra 도적, fable 현자, 그 밖 전사).
나머지 도구 중 활동일이 가장 많은 도구(동률이면 같은 순서)의 활동일이 주 도구의 25% 이상이고 직업이 다르면 그 직업을 보조 직업으로 두고, 그 직업 색의 띠를 어깨에 두른다.

**레벨 구간.**

| 레벨 | 구간 | 모습 |
|---|---|---|
| 1~9 | 견습 | 맨몸 튜닉(직업 표시 없음) |
| 10~29 | 정식 | 직업 옷과 표식(마법사 모자·로브, 궁수 후드·화살통 끈, 도적 두건·복면, 현자 수염·로브·머리띠, 전사 머리띠) |
| 30~49 | 숙련 | 직업 색 망토 추가 |
| 50~ | 각성 | 눈이 직업 색으로 빛나고 발밑에 직업 색 오라 |

**장비.** 갑옷·신발·장신구 칸의 MCP 는 등급별 모양으로 입히고, 무기·보조는 그 MCP 아이콘을 손에 든다.
투구는 직업 머리 장식을 가리지 않는다.
- 견습과 전사는 등급별 투구(두건→철투구→뿔 투구→왕관)를 쓴다. 투구 칸이 비면 전사는 머리띠.
- 마법사·궁수·도적·현자는 직업 모자·후드·머리띠를 그대로 쓰고, 그 위에 투구 등급 색의 띠와 보석을 두른다(커먼 가죽, 레어 은·파랑 보석, 에픽 보라·금 보석, 레전더리 금·붉은 보석).
  레전더리는 하나를 더 얹는다. 마법사 모자 끝 금별, 궁수 금깃털, 도적 복면 금장식, 현자 후광.
슬롯 칸에는 그 부위를 확대한 그림과 MCP 아이콘 배지를 그린다. 에픽은 보라 테두리, 레전더리는 금빛 테두리·반짝이·오라,
6칸 모두 에픽 이상이면 발밑에 마법진. 망토는 레전더리 갑옷의 금 망토 → 왕좌 무대의 붉은 망토 → 직업 망토 순으로 하나만 그린다.

## 다음 퀘스트

웹에서 본인에게만 최대 3개를 보여 준다(`packages/sheet/src/quests.ts`).

1. 빈 곳 채우기(최대 2개): 스킬 없음 → 빈 장비 칸 → 서브에이전트 없음 → 훅 없음 순서.
2. 다음 레어도까지 가장 적게 남은 스킬.
3. 다음 레벨까지 남은 도구 사용 수와 다음 의상.

## 구독 무대

캐릭터 무대 배경을 구독 등급으로 정한다(`packages/sheet/src/plan.ts`, 그림은 `packages/sheet-ui/src/stage.tsx`).
수집기가 담은 `claudeCode.plan`·`codex.plan` 을 쓰고, 둘이 다르면 높은 무대를 보인다(들판 < 성문 < 길드 회관 < 왕좌의 방).

| 무대 | Claude Code | Codex(ChatGPT) | 그림 |
|---|---|---|---|
| 들판 | free | free | 밤 들판, 언덕, 달 |
| 성문 | pro | go, plus | 성벽과 탑, 횃불, 성문 |
| 길드 회관 | team, enterprise | team, business, enterprise, edu | 나무 회관, 길드 깃발 두 개 |
| 왕좌의 방 | max | pro | 기둥, 왕좌, 붉은 융단. 캐릭터에 흰 털 깃 붉은 망토 |

무대 이름과 구독 이름은 캐릭터 이름 아래에 `왕좌의 방 · Claude Max · ChatGPT Pro` 처럼 적는다. 구독 이름은 위 표의 값으로만 만들고 파일 속 문자열을 그대로 쓰지 않는다.
알 수 없는 값, 구독 정보가 없는 파일, `--no-plan` 이면 무대 배경 없이 그린다.

## 마나

`마나 = Claude usage.outputTokens + Codex usage.outputTokens + Pi usage.outputTokens` (모델이 쓴 출력 토큰).
EXP 막대 아래 파란 MP 막대로 보이고, 채움은 `tokens / (tokens + 5,000,000)` 이다(스탯처럼 500만에서 절반, 끝까지 차지 않음).
숫자는 `47.0M` 처럼 줄여 적는다. 세 도구 모두 값이 없으면(예전 파일, `--no-usage`) 막대를 그리지 않는다. 레벨·스탯에는 넣지 않는다.
