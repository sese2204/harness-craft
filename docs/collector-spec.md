# 수집기(collector) 명세 v1

사용자 PC 의 Claude Code·Codex·Pi 설정과 사용 기록을 읽어, 캐릭터 시트가 쓸 `harness-profile.json` 한 파일로 만든다.
이 버전은 **네트워크를 전혀 쓰지 않는다.** 업로드는 서버가 생긴 뒤 `sync` 명령으로 붙인다.

## 원칙

1. **내보내는 것은 이름·개수·짧은 설명뿐이다.** 파일 본문, 환경변수 값, 헤더, 명령 인자, 절대 경로는 내보내지 않는다.
2. **허용 목록 방식으로 고른다.** 원본 객체를 복사한 뒤 지우는 방식이 아니라, 필요한 필드만 골라 새 객체를 만든다.
3. **읽지 않는 파일:** `~/.codex/auth.json`, `~/.claude/.credentials.json`, `*.sqlite*`, `history.jsonl`, `session-env/`, `shell-snapshots/`,
   Pi 의 `auth.json`·`mcp-auth.json`·`models.json`(`apiKey` 가 들어 있을 수 있음).
   `~/.claude.json` 의 `oauthAccount` 에서는 `organizationType`·`planDisplayName` 두 필드만 읽고, 정해 둔 등급 값으로 바꾼 것만 쓴다.
   이메일·이름·조직 이름·uuid 는 읽지도 옮기지도 않는다. 아래 「구독 등급」.
4. 파일이 없거나 깨져 있으면 그 항목만 비우고 계속 간다. 경고는 `warnings[]` 에 남긴다(경로는 `~` 로 줄여서).
5. 결과는 결정적이어야 한다. 배열은 이름순(사용량이 있는 배열도 이름순, 정렬은 화면이 한다).

## 명령

```
harness-craft [scan] [--out <file>] [--json] [--no-usage] [--no-plan] [--home <dir>]
```

| 옵션 | 동작 |
|---|---|
| (없음) | 스캔 → 사람이 읽는 요약을 stderr 에 출력 → `./harness-profile.json` 에 저장 |
| `--out <file>` | 저장 위치 변경 |
| `--json` | JSON 을 stdout 으로만 내보내고 파일은 쓰지 않음. 요약·진행률은 stderr |
| `--no-usage` | 대화 기록 집계(느린 부분)를 건너뜀. `usage` 는 `null`. Codex 구독 등급도 세션 기록에서 읽으므로 `null` |
| `--no-plan` | 구독 등급(Claude·ChatGPT)을 담지 않음. `claudeCode.plan`·`codex.plan` 이 `null` 이고 `oauthAccount` 는 보지 않음 |
| `--home <dir>` | 홈 디렉터리 대신 쓸 경로(테스트·디버그용). `~/.claude`, `~/.claude.json`, `~/.codex`, `~/.agents`, `~/.pi/agent` 를 여기서 찾음. 주면 `$CODEX_HOME`, `$PI_CODING_AGENT_DIR`, `$PI_CODING_AGENT_SESSION_DIR` 는 무시 |

Codex 경로는 모두 `$CODEX_HOME`(없거나 비면 `~/.codex`) 아래에서 찾는다. 아래 `~/.codex` 는 이 디렉터리를 말한다.
`~/.agents/skills` 는 `$CODEX_HOME` 이 아니라 홈 디렉터리 아래다. `collectProfile` 은 환경변수를 읽지 않고 CLI 가 넘긴 `codexHome` 을 쓴다.

Pi 경로는 모두 `$PI_CODING_AGENT_DIR`(없거나 비면 `~/.pi/agent`, 앞의 `~/` 는 홈으로 바꿈) 아래에서 찾는다. 아래 `<agent-dir>` 은 이 디렉터리다.
`$PI_CODING_AGENT_SESSION_DIR` 가 있으면 세션 폴더로 함께 읽는다. CLI 가 둘을 읽어 `piAgentDir`·`piSessionDir` 로 넘긴다.

요약 마지막 줄에 "아무것도 업로드하지 않았습니다" 를 반드시 쓴다. 구독 등급은 한 줄로 알린다:
`구독: Claude Max · ChatGPT Pro (--no-plan 으로 뺌)`, 찾은 것이 없으면 `구독: 확인 못 함 (--no-plan 으로 뺌)`, `--no-plan` 이면 `구독: 뺌 (--no-plan)`.

혼자 열리는 시트 HTML 을 만드는 `share` 명령도 있다. [share-spec.md](./share-spec.md) 참고.

## 출력 스키마 (`schemaVersion: 1`)

```ts
type HarnessProfile = {
  schemaVersion: 1;
  generatedAt: string;                 // ISO
  collector: { name: 'harness-craft'; version: string };
  claudeCode: ClaudeCodeSource | null; // ~/.claude 와 ~/.claude.json 이 둘 다 없으면 null
  codex: CodexSource | null;           // $CODEX_HOME(기본 ~/.codex) 가 없으면 null
  pi?: PiSource | null;                // <agent-dir>(기본 ~/.pi/agent) 가 없으면 null. 예전 파일에는 키가 없을 수 있다
  activity?: Activity | null;          // 아래 「활동일 합계」. 사용 기록을 하나도 안 읽었으면 null. 예전 파일에는 키가 없을 수 있다
  redactions: { paths: number; emails: number; secrets: number; urls: number };
  warnings: string[];
};

type ClaudeCodeSource = {
  model: string | null;                // settings.json model
  since: string | null;                // ~/.claude.json claudeCodeFirstTokenDate ?? firstStartTime
  startups: number | null;             // ~/.claude.json numStartups
  mcpServers: McpServer[];
  skills: Skill[];
  agents: Agent[];
  hooks: Hook[];
  plugins: Plugin[];
  commands: Command[];                 // ~/.claude/commands/**/*.md
  instructions: Instructions;          // ~/.claude/CLAUDE.md
  plan?: ClaudePlan | null;            // 아래 「구독 등급」. 수집기는 늘 쓴다. 예전 파일에는 없을 수 있음
  usage: ClaudeUsage | null;
};

type CodexSource = {
  model: string | null;                // 세션에서 가장 많이 쓴 turn_context model, 없으면 config.toml model
  reasoningEffort: string | null;      // 그 모델의 가장 흔한 turn_context effort, 없으면 config.toml model_reasoning_effort
  mcpServers: McpServer[];             // config.toml [mcp_servers.*] 중 enabled = false 가 아닌 것
  skills: Skill[];                     // 아래 「Codex 스킬」
  hooks: Hook[];                       // 아래 「Codex 훅」
  commands: Command[];                 // ~/.codex/prompts/*.md
  instructions: Instructions;          // ~/.codex/AGENTS.override.md 가 비어 있지 않으면 그것, 아니면 ~/.codex/AGENTS.md
  rulesFiles: number;                  // ~/.codex/rules/* 개수만
  agents?: Agent[];                    // 아래 「Codex 에이전트」. 수집기는 늘 쓴다. 예전 파일에는 없을 수 있어 선택 필드
  plugins?: Plugin[];                  // 아래 「Codex 플러그인」. 수집기는 늘 쓴다. 예전 파일에는 없을 수 있어 선택 필드
  plan?: CodexPlan | null;             // 아래 「구독 등급」. 수집기는 늘 쓴다. 예전 파일에는 없을 수 있음
  usage: CodexUsage | null;
};

type PiSource = {
  model: string | null;                // 세션에서 assistant 메시지가 가장 많은 모델(other 제외), 없으면 settings.json defaultModel
  mcpServers: McpServer[];             // <agent-dir>/mcp.json mcpServers 중 enabled: false 가 아닌 것
  skills: Skill[];                     // 아래 「Pi 스킬」
  plugins: Plugin[];                   // 아래 「Pi 패키지·확장」
  commands: Command[];                 // <agent-dir>/prompts/*.md (프롬프트 템플릿)
  instructions: Instructions;          // <agent-dir> 의 AGENTS.override.md, AGENTS.md, AGENTS.MD, CLAUDE.md, CLAUDE.MD 중 처음 있는 파일
  usage: PiUsage | null;
};

type McpServer = {
  name: string;
  transport: 'stdio' | 'http' | 'sse' | 'unknown';
  scope: 'user' | 'project';           // project = ~/.claude.json projects[*].mcpServers (경로는 내보내지 않음, 이름으로 중복 제거)
  host?: string;                       // http/sse: URL 의 hostname 만. 「MCP host 허용 목록」에 든 것만, 아니면 필드 생략
  command?: string;                    // stdio: command 의 basename 만 ('/x/y/acme-mcp-proxy' → 'acme-mcp-proxy')
  package?: string;                    // stdio 이고 command 가 npx/bunx/uvx/pnpm dlx 일 때, args 중 첫 패키지 이름(버전 표기 제거)
  calls: number;                       // usage 집계 결과, 없으면 0
};

type Skill = {
  name: string;                        // frontmatter name ?? 폴더 이름. 플러그인이면 '<plugin>:<name>' (Pi 패키지 스킬은 맨 이름)
  description: string;                 // 가림 처리 후 280자 자르기
  source: 'user' | 'builtin' | 'project' | `plugin:${string}`; // builtin = Codex 시스템 스킬, project = Claude Code 저장소 스킬. 둘 다 쓴 적 있을 때만
  uses: number;                        // 아래 「사용 횟수」
  lastUsedAt: string | null;           // ISO
  lines?: number;                      // SKILL.md 줄 수. 아래 「스킬 구성·부르는 것」. 예전 파일에는 없을 수 있음
  files?: number;                      // 스킬 폴더의 파일 수(최대 500). 낱개 .md 스킬(Pi)은 없음. 예전 파일에는 없을 수 있음
  refs?: { skills: string[]; agents: string[]; mcp: string[] };   // SKILL.md 가 이름을 부르는 항목. 하나도 없으면 키 없음
};

type Agent = {
  name: string; description: string;
  model: string | null; effort: string | null;
  toolCount: number | null;            // frontmatter tools 를 쉼표로 나눈 개수, 없으면 null(=전부 허용)
  mcpServers: string[];                // tools 안의 mcp__<server>__* 에서 server 만 모아 중복 제거
  source: 'user' | 'builtin' | `plugin:${string}`;   // builtin = 도구에 들어 있는 에이전트. 쓴 적 있을 때만 나온다
  uses: number;                        // Claude: Agent/Task tool_use 의 subagent_type 집계. Codex: 아래 「Codex 에이전트」
};

type Hook = {
  event: string;                       // PreToolUse 등
  matcher: string | null;              // '*' 와 '.*' 와 빈 문자열은 null
  type: string;                        // command | prompt | http ...
  label: string;                       // 아래 「훅 라벨」
};

type Plugin = { name: string; marketplace: string; version: string | null; enabled: boolean; uses: number };
type Command = { name: string; description: string };
type Instructions = { present: boolean; lines: number; bytes: number };   // 본문은 절대 내보내지 않음
type ClaudePlan = 'free' | 'pro' | 'max' | 'team' | 'enterprise';
type CodexPlan = 'free' | 'go' | 'plus' | 'pro' | 'team' | 'business' | 'enterprise' | 'edu';   // ChatGPT 요금제

type ClaudeUsage = {
  sessions: number;                    // projects/<dir>/<uuid>.jsonl (깊이 1) 개수
  subagentRuns: number;                // projects/<dir>/<uuid>/subagents/*.jsonl 개수
  projects: number;                    // projects/ 아래 디렉터리 개수 (이름은 내보내지 않음)
  toolCalls: number;                   // 중복 제거한 tool_use 전체
  builtinTools: Record<string, number>;// mcp__ 가 아닌 도구 이름별
  models?: Record<string, number>;     // 모델 id 별 assistant API 메시지 수(message.id 고유). 아래 「모델별 사용 수」
  outputTokens?: number;               // 출력 토큰 합. message.id 마다 가장 큰 output_tokens. 아래 「출력 토큰」
  firstActivity: string | null; lastActivity: string | null;   // YYYY-MM-DD
  activeDays: number;                  // timestamp 날짜(로컬 아님, UTC) 고유 개수
};

type CodexUsage = {
  sessions: number;                    // 사람이 연 대화형 세션 파일 수 (서브에이전트 rollout 과 codex exec 제외)
  execSessions?: number;               // codex exec (비대화형) 세션 파일 수. 예전 파일에는 없을 수 있음
  interactiveDays?: number;            // 대화형 세션이 있던 날 수 (시트가 주 도구를 고를 때 씀). 예전 파일에는 없을 수 있음
  mcpCalls: number;
  subagentActivities: number;          // 서브에이전트를 띄운 횟수 (SubAgentActivity 중 kind 'started' 만)
  commandExecutions: number;
  models?: Record<string, number>;     // 모델 id 별 턴 수. 대화형 세션만, 대화형 턴이 없을 때만 모든 턴. 아래 「모델별 사용 수」
  outputTokens?: number;               // 출력 토큰 합(추론 포함). rollout 파일마다 가장 큰 누계를 모든 파일에 걸쳐 더함. 아래 「Codex」
  firstActivity: string | null; lastActivity: string | null; activeDays: number;
};

type PiUsage = {
  sessions: number;                    // 세션 파일 수 (/fork·/clone 도 새 파일이라 하나씩 센다)
  toolCalls: number;                   // 모델이 부른 도구 + 도구 안에서 부른 도구(codemode nestedCalls). 포크 사본은 한 번만
  builtinTools: Record<string, number>;// Pi 내장 도구 이름별: read, bash, powershell, edit, write, grep, find, ls, codemode, tool_search
  mcpCalls: number;                    // mcp__<server>__<tool> 호출 (직접 + codemode 안)
  subagentRuns: number;                // subagent 도구가 띄운 에이전트 수 (확장 도구. Pi 에는 내장 서브에이전트가 없다)
  models?: Record<string, number>;     // 모델 id 별 assistant 메시지 수. 아래 「Pi 사용 기록」
  outputTokens?: number;               // assistant 메시지 message.usage.output 합(포크 사본은 한 번만). 아래 「Pi 사용 기록」
  firstActivity: string | null; lastActivity: string | null; activeDays: number;
};

type Activity = {                      // 모든 도구를 합친 활동일. 날짜 목록은 내보내지 않는다
  activeDays: number; firstActivity: string | null; lastActivity: string | null;
};
```

## 데이터 출처별 규칙

### Claude Code

- `~/.claude/skills` 는 심볼릭 링크일 수 있다. 따라간다. 스킬은 **바로 아래 폴더 중 `SKILL.md` 가 있는 것만** 센다(`synced/` 처럼 SKILL.md 가 없는 폴더는 건너뜀).
- 플러그인: `~/.claude/plugins/installed_plugins.json` 의 `plugins["<name>@<marketplace>"][0].installPath`, `version`.
  `enabled` 는 `settings.json` 의 `enabledPlugins["<name>@<marketplace>"] === true`. `uses` 는 `~/.claude.json` `pluginUsage[...].usageCount`.
  플러그인 스킬은 `<installPath>/skills/*/SKILL.md`, 플러그인 에이전트는 `<installPath>/agents/*.md`.
- 에이전트: `~/.claude/agents/*.md` 의 frontmatter(`name`, `description`, `model`, `effort`, `tools`).
- 기본 에이전트: `general-purpose`, `Explore`, `Plan`, `claude`, `statusline-setup`, `claude-code-guide` 는 대화 기록에서
  `subagent_type` 으로 한 번 이상 불렸을 때만 `source: 'builtin'`, `model: null`, `description: ''` 으로 넣는다.
  같은 이름의 사용자·플러그인 에이전트가 있으면 그쪽이 호출을 가져가고 기본 에이전트는 넣지 않는다.
- frontmatter 는 YAML 로 읽는다. 엄격한 YAML 로 안 읽히면(따옴표 없는 `: ` 가 든 description 등, Claude Code 는 받아 준다)
  최상위 한 줄 `key: value` 만 읽는 대체 파서로 다시 읽는다. 값을 감싼 따옴표는 걷고, `|`·`>` 블록 값은 건너뛴다.
  대체 파서로도 키가 하나도 안 나오면 그 항목은 빈 frontmatter 로 두고 `warnings[]` 에 남긴다.
- 훅: `settings.json` 의 `hooks: { [event]: [{ matcher?, hooks: [{ type, command?, timeout? }] }] }`. 핸들러 하나가 Hook 하나.
- MCP: `~/.claude.json` 의 `mcpServers`(scope user) 와 `projects[*].mcpServers`(scope project).
  `type` 이 없으면 `url` 이 있으면 http, `command` 가 있으면 stdio.

### Claude Code 사용 기록 (`~/.claude/projects/**/*.jsonl`)

- 전체가 수 GB 일 수 있다. 줄 단위 스트리밍으로 읽고, **`"tool_use"` 나 `<command-name>` 가 들어 있는 줄만 JSON.parse 한다.**
  날짜는 모든 줄에서 정규식 `"timestamp":"(\d{4}-\d{2}-\d{2})` 로만 뽑는다.
- 한 줄 = 한 레코드. `type === 'assistant'` 이면 `message.content[]` 의 `{type:'tool_use', id, name, input}` 을 센다. **`id` 로 중복 제거.**
  - `name` 이 `mcp__<server>__<tool>` → 해당 McpServer.calls 에 더함(서버 이름에 `__` 가 없다고 가정, 첫 `__` 와 두 번째 `__` 사이)
  - `name === 'Skill'` → `input.skill` 이름별 집계
  - `name === 'Agent' || name === 'Task'` → `input.subagent_type` 이름별 집계
  - 그 외 → `builtinTools[name]`
- `type === 'user'` 이고 `message.content` 가 문자열이며 `<command-name>/x</command-name>` 이 있으면 `x` 를 슬래시 호출로 센다.
- parse 한 줄의 최상위 `cwd`(절대 경로 문자열일 때만)를 모으고, Skill 호출·슬래시 호출마다 그 이름을 부른 `cwd` 를 이름별로 남긴다.
  아래 「저장소 스킬」을 찾는 데만 쓰고 **메모리에만 두며 파일에 쓰지 않는다.** 이미 parse 하는 줄에서만 읽으므로 스캔 비용은 거의 그대로다.
- 모델별 사용 수(`usage.models`): `"type":"assistant"` 가 든 줄의 `message.model` 을 `message.id` 고유 개수로 센다(API 메시지 하나가
  내용 블록마다 한 줄씩 여러 줄로 나뉘어 같은 id 를 갖는다). 서브에이전트 기록(`<session>/subagents/*.jsonl`)도 센다. `<synthetic>` 은 뺀다.
  줄 전체를 훑지 않으려고, 줄 앞 1KB 안의 첫 `"message":{` 바로 뒤가 `"model":"` 인 줄만 JSON.parse 없이 읽는다(assistant 레코드는 이렇게
  쓰이고, user·system 메시지는 `"role"` 로 시작한다. 이 PC 의 assistant 줄 102,575개 모두 이 모양이었고 `"message":{` 는 206바이트 안에 있었다).
  `"id":"` 는 `"content":` 보다 앞에 있을 때만 쓴다. 이 모양이 아닌 assistant 줄은 `tool_use` 등으로 어차피 parse 할 때만 센다(이 PC 에서 23줄).
  도구 입력 안의 `"model"` 키는 쓰지 않는다. 전체 스캔 시간 증가는 약 0.3초(5.4초 → 5.8초)였다.
- 모델 id 는 `/^[a-z0-9][a-z0-9.\-_]{0,63}$/i` 에 맞을 때만 그대로 쓰고, 아니면(경로·사내 배포 이름 등) `other` 로 센다. Codex 도 같다.
- 출력 토큰(`usage.outputTokens`): assistant 메시지의 `message.usage.output_tokens` 를 `message.id` 마다 **가장 큰 값**으로 잡아 더한다
  (한 메시지가 여러 줄로 나뉘고, 스트리밍 중에는 같은 usage 가 커지는 값으로 되풀이된다). `<synthetic>` 은 뺀다. id 가 없는 메시지는 줄마다 더한다.
  위 모델 빠른 경로로 읽은 줄은 JSON.parse 없이, 줄의 **마지막** `"usage":{` 를 찾아 그 뒤 첫 `"output_tokens":` 숫자를 쓴다.
  `"usage":{` 가 `"content":` 보다 뒤에 있어야 한다(usage 는 content 다음에 쓰인다). 내용 블록 안의 글은 JSON 문자열이라 따옴표가 `\"` 로
  바뀌어 이 표시와 맞지 않는다. 내용에 객체가 들어가는 줄(`tool_use` 입력)은 어차피 parse 하므로 parse 결과의 `message.usage` 를 쓴다.
  그래서 도구 입력·본문에 든 `"output_tokens"` 는 세지 않는다. 이 PC 사본에서 Python 전체 parse 기준값과 정확히 같았다(약 4,267만, 고유 id 약 4.9만).
- 진행률: 파일 100개마다 stderr 에 `대화 기록 읽는 중 300/1050` 를 덮어쓰기로 출력(`--json` 일 때도 stderr).

### 스킬 사용 횟수

`~/.claude.json` 의 `skillUsage[name].usageCount` 와, 대화 기록의 (Skill 호출 + 같은 이름 슬래시 호출) 중 **큰 값**을 쓴다.
`skillUsage` 는 지워지거나 일부만 남을 수 있고, 대화 기록은 오래된 것이 지워질 수 있어서 둘 중 큰 쪽이 실제에 가깝다.
`lastUsedAt` 은 `skillUsage[name].lastUsedAt`(ms) 를 ISO 로. 플러그인 스킬은 `'<plugin>:<name>'` 과 `'<name>'` 두 키를 모두 찾아본다.

플러그인 스킬·에이전트의 키 합산 규칙:

| 항목 | 찾는 키 | 합산 |
|---|---|---|
| 스킬 | `'<plugin>:<name>'`, `'<name>'` | `skillUsage` 쪽은 두 키의 `usageCount` 를 더하고, 대화 기록 쪽은 두 키의 (Skill 호출 + 슬래시 호출) 을 더한 뒤, 두 합 중 큰 값. `lastUsedAt` 은 두 키 중 늦은 것 |
| 에이전트 | `'<plugin>:<name>'`, `'<name>'` | 두 키의 `subagent_type` 집계를 더함 |

같은 `<name>` 의 사용자 스킬·에이전트가 있으면 맨 이름 `'<name>'` 은 사용자 항목 몫이다. 플러그인 항목은 `'<plugin>:<name>'` 만 센다.

### 저장소 스킬 (`source: 'project'`)

저장소 안의 `<repo>/.claude/skills/<name>/SKILL.md` 는 `~/.claude/skills` 에 없어서 따로 찾는다. **쓴 것만** 넣는다(`uses ≥ 1`).

1. 후보 이름: 대화 기록의 Skill 호출·슬래시 호출 이름과 `~/.claude.json` `skillUsage` 키 중, 사용자·플러그인 스킬의 찾는 키(위 표)에
   걸리지 않고 위 사용 횟수가 1 이상인 것. 그래서 사용자 스킬과 이름이 같으면 사용자 스킬이 가져간다.
2. 그 이름을 부른 `cwd` 들에서 위로 올라가며 `<dir>/.claude/skills/<name>/SKILL.md` 를 찾는다. 홈 디렉터리 직전에서 멈춘다(홈의
   `~/.claude/skills` 는 사용자 스킬이다). 홈 밖의 `cwd` 는 루트 직전까지 올라간다.
3. 못 찾으면(지운 워크트리 등) 대화 기록의 다른 모든 `cwd` 와 `~/.claude.json` `projects` 키에서 같은 방식으로 찾는다. `--no-usage` 면
   `cwd` 가 없으므로 `skillUsage` 이름을 `projects` 키에서만 찾는다.
4. 처음 찾은 것 하나를 쓰고 이름으로 중복을 없앤다. 폴더마다 `.claude/skills` 목록을 한 번만 읽고, 이름은 그 목록과 맞을 때만 쓴다
   (대화 기록의 이름으로 경로를 만들지 않는다). 없는 폴더는 조용히 건너뛴다.

이름은 frontmatter `name` ?? 폴더 이름, `uses`·`lastUsedAt` 은 부른 이름 하나로 위와 같이 센다. 설명은 다른 스킬처럼 가림 처리를 거친다.
**경로(`cwd`, 저장소 위치)는 어디에도 내보내지 않는다.** `/clear`·`/mcp` 같은 내장 명령은 파일이 없어 저절로 빠진다.
Codex·Pi 의 저장소 스킬(`<repo>/.agents/skills`, 프로젝트 `.pi/`)은 아직 모으지 않는다.

### 스킬 구성·부르는 것 (`lines`, `files`, `refs`)

스킬 본문은 사내 정보가 들어 있을 수 있어 **내보내지 않는다.** 대신 본문을 한 번 읽고 아래 숫자·이름만 남긴 뒤 버린다.

- `lines`: SKILL.md 줄 수(끝 줄바꿈은 줄을 더하지 않음). Claude Code·Codex·Pi 모두.
- `files`: SKILL.md 가 든 폴더 아래 일반 파일 수. `.` 으로 시작하는 파일·폴더는 건너뛰고, 심볼릭 링크 파일은 세되 심볼릭 링크 폴더에는
  들어가지 않는다(고리 방지). 4단계 깊이, 500개에서 멈춘다(그 이상이면 500). Pi 의 낱개 `.md` 스킬은 제 폴더가 없어 `files` 가 없다.
- `refs`: 본문이 이름을 부르는 항목. **그 도구가 이미 모은 목록에 있는 이름만** 쓴다.
  - `skills`: 같은 도구의 다른 스킬(저장소 스킬 포함, 자기 자신 제외). 플러그인 스킬은 `<plugin>:<name>` 이나 맨 `<name>` 으로 맞는다
    (맨 이름이 다른 스킬 이름이면 그쪽).
  - `agents`: 정의된 에이전트(사용자·플러그인). 기본 에이전트(`claude`, `Plan` …)는 흔한 낱말이라 뺀다. Pi 는 에이전트가 없다.
  - `mcp`: 설정된 MCP 서버 이름. `mcp__<server>__` 꼴도 센다.
  - 맞추는 법: 앞뒤 글자가 `[A-Za-z0-9_-]` 가 아닌 온전한 토큰일 때만(대소문자 구분). 스킬·에이전트 이름이 소문자 한 낱말(`why`,
    `understand`)이면 글 속 낱말과 구별되지 않아 `/why` 나 `` `why` `` 처럼 쓴 경우만 센다. MCP 이름은 그대로 센다.
  - 이름은 내보내는 이름(가림 처리를 거친 것) 그대로, 정렬·중복 제거. 셋 다 비면 `refs` 키를 넣지 않는다.
  - 최종 목록이 있어야 하므로 스킬·에이전트·MCP 를 다 모은 뒤 마지막에 붙인다(Claude Code·Codex·Pi 각각 자기 목록으로).

### MCP host 허용 목록

http/sse 서버의 `host` 는 아래 공개 서비스일 때만 남긴다. 그 밖의 host(사내 도메인, IP, `localhost`)는 `host` 필드를 뺀다.
hostname 은 소문자로 바꾸고 끝의 `.` 을 뗀 뒤 비교한다. 목록은 `src/mcpHosts.ts` 한 곳에 둔다.

| 방식 | host |
|---|---|
| 정확 일치 | `mcp.exa.ai`, `mcp.notion.com`, `api.githubcopilot.com`, `mcp.linear.app`, `mcp.sentry.dev`, `mcp.atlassian.com`, `mcp.stripe.com`, `mcp.vercel.com`, `mcp.supabase.com`, `mcp.context7.com`, `mcp.deepwiki.com`, `mcp.asana.com`, `mcp.intercom.com`, `mcp.zapier.com`, `mcp.canva.com`, `mcp.paypal.com`, `huggingface.co` |
| 접미사 일치 | `*.mcp.cloudflare.com` (하위 도메인만. `mcp.cloudflare.com` 자체는 아님) |

### Codex

- `config.toml` 은 TOML. `[mcp_servers.<name>]` 에 `url` 이 있으면 http, `command` 가 있으면 stdio. `enabled = false` 인 서버는 뺀다.
  호출 수는 실패한 호출도 센다(Claude Code 쪽도 시도 횟수를 센다).
- 지침: `AGENTS.override.md` 가 있고 비어 있지 않으면 그것을, 아니면 `AGENTS.md` 를 센다(줄 수·바이트만).
- 모델: 세션의 `turn_context` 줄(`"turn_context"` 가 든 줄만 parse)에서 `payload.model` 을 턴 단위로 센다(`turn_id` 로 중복 제거).
  **대화형 세션의 턴만** 세어 가장 많은 모델(동률이면 이름순)과 그 모델의 가장 흔한 `payload.effort` 를 쓴다. 대화형 턴이 없으면
  `exec`·서브에이전트까지 모든 턴으로, 그것도 없으면 `config.toml` 의 `model`·`model_reasoning_effort`. 포크된 서브에이전트 파일에 복사된
  부모 턴은 대화형 집계와 따로 중복 제거하므로 대화형 쪽에서 빠지지 않는다. 고른 쪽에 effort 가 없으면 effort 만 config 값을 쓴다.
  같은 턴 집합(대화형, 없으면 전체)의 모델별 턴 수를 `usage.models` 로 내보낸다(id 검사는 Claude Code 와 같다).
- 출력 토큰·구독: `"token_count"` 가 든 줄(`type: 'event_msg'`, `payload.type: 'token_count'`, 한 줄 600바이트 안팎)만 parse 한다.
  `payload.info.total_token_usage.output_tokens` 는 그 rollout 의 누계라, **파일마다 가장 큰 값**을 잡아 대화형·exec·서브에이전트 파일 모두
  더해 `usage.outputTokens` 로 낸다(`info` 는 null 일 수 있다. 서브에이전트 rollout 은 자기 누계를 0 부터 다시 센다). `reasoning_output_tokens` 는
  `output_tokens` 에 이미 들어 있어 따로 더하지 않는다. `payload.rate_limits.plan_type` 은 아래 「구독 등급」.
  Claude Code 출력 토큰과 합쳐 전체 스캔 시간 증가는 약 0.2초(5.95초 → 6.1초 안팎)였다.

### Codex 훅

- `~/.codex/hooks.json` 의 `{ hooks: { [event]: [{ matcher?, hooks: [...] }] } }`(Claude Code 와 같은 모양) 과
  `config.toml` 의 인라인 `[[hooks.<Event>]]` 표를 합친다. 켜진 플러그인의 `hooks/hooks.json` 도 더한다.
- `[features] hooks = false`(예전 이름 `codex_hooks`)면 훅을 하나도 내보내지 않는다.
- `config.toml` 의 `[hooks.state]` 는 핸들러가 아니라 핸들러별 신뢰·켜짐 표시라 훅으로 읽지 않는다. 키는
  `"<hooks.json 절대 경로>:<snake_case 이벤트>:<그룹 번호>:<핸들러 번호>"`(이 PC 의 `~/.codex/hooks.json` 항목 16개로 확인)이고,
  `enabled = false` 인 핸들러는 뺀다. `config.toml`·플러그인 파일에도 같은 형식(그 파일의 절대 경로)을 적용하지만 그쪽 키는 실물로 확인하지 못했다.

### Codex 스킬

- 읽는 곳(앞에 있을수록 우선): `~/.codex/skills/*/SKILL.md`, `~/.agents/skills/*/SKILL.md`, 켜진 플러그인의 스킬 폴더,
  `~/.codex/skills/.system/*/SKILL.md`(Codex 에 들어 있는 시스템 스킬). 저장소 안의 `.agents/skills` 는 아직 읽지 않는다.
- `lines`·`files`·`refs` 는 Claude Code 와 같다(위 「스킬 구성·부르는 것」). `refs` 는 Codex 스킬·에이전트·MCP 목록으로 맞춘다.
- 이름이 같으면 앞의 것 하나만 남긴다. 플러그인 스킬 이름은 `'<plugin>:<name>'`, `source: 'plugin:<plugin>'`.
- 시스템 스킬은 `source: 'builtin'` 이고 한 번 이상 쓰였을 때만 넣는다. `[skills.bundled] enabled = false` 면 읽지 않는다.
- `[[skills.config]]` 항목(`name` 또는 `path` = SKILL.md 절대 경로, `enabled`) 중 맞는 마지막 항목이 `enabled = false` 면 뺀다.
- `uses`: `item_completed` 줄에서 (1) `UserMessage` 의 `content[]` 중 `{type:'skill', path}`(명시 `$skill`), (2) `CommandExecution` 의
  `parsed_cmd[]` 중 `{type:'read', path}` 이고 `/SKILL.md` 로 끝나는 것(상대 경로는 그 항목의 `cwd` 기준). 경로의 폴더를 실제 경로
  (심볼릭 링크를 따라간 것)로 바꿔 위에서 모은 스킬 폴더의 실제 경로와 맞춘다. 맞지 않는 경로(`~/.claude/skills` 처럼 Codex 가
  읽지 않는 곳, 지워진 저장소)는 버린다. **스킬 하나당 턴(`payload.turn_id`, 없으면 세션 파일) 하나에 1회**만 센다. 같은 턴에서
  SKILL.md 를 여러 번 읽거나 `$skill` 과 읽기가 겹쳐도 1회다. `lastUsedAt` 은 그 줄의 `timestamp`(없으면 세션 날짜).
  경로는 집계에만 쓰고 내보내지 않는다. 경로 확인이 권한 문제로 실패하면 개수만 `warnings[]` 에 남긴다.

### Codex 플러그인

- `~/.codex/plugins/cache/<marketplace>/<plugin>/<version>/.codex-plugin/plugin.json`. 플러그인마다 버전 폴더 중 가장 높은 것
  (숫자 비교, `.` 으로 시작하는 임시 폴더는 건너뜀) 하나만 읽는다. `name` 은 plugin.json 의 `name`(없으면 폴더 이름),
  `marketplace` 는 폴더 이름, `version` 은 plugin.json 의 `version`(없으면 폴더 이름).
- `enabled`: `[plugins."<name>@<marketplace>"] enabled`, 없으면 `[plugins._default] enabled`, 둘 다 없으면 true.
- 스킬 폴더는 plugin.json 의 `skills`(플러그인 폴더 기준 상대 경로, 기본 `skills`), 훅은 `hooks/hooks.json`. 꺼진 플러그인은 목록에는
  `enabled: false`, `uses: 0` 으로 남기고 스킬·훅은 하나도 넣지 않는다. `uses` 는 그 플러그인 스킬 `uses` 의 합.
- Codex 가 함께 깔아 주는 마켓플레이스(이름이 `openai-` 로 시작, 예: `openai-curated-remote`)의 플러그인은 사용자가 고른 것이 아니라
  기본 제공으로 본다. 그 스킬은 한 번 이상 쓰였을 때만 넣고(`source` 는 그대로 `plugin:<name>`), 플러그인도 `uses ≥ 1` 일 때만 `plugins` 에
  넣는다. 다른 마켓플레이스는 위 규칙 그대로다.
- 플러그인 MCP 는 읽지 않는다(이 PC 의 플러그인 10개에는 `.app.json` 앱 연결만 있고 MCP 선언 파일이 없었다).
- 사용 기록 `sessions/YYYY/MM/DD/*.jsonl`: `type === 'event_msg' && payload.type === 'item_completed'` 인 줄의 `payload.item.type` 으로 센다.
  `McpToolCall`(→ `payload.item.server` 별로 McpServer.calls 에 더함), `SubAgentActivity`(`kind === 'started'` 만. `interacted`·`completed` 는
  같은 서브에이전트의 후속 보고라 세지 않는다), `CommandExecution`. 셋 다 `item.id` 로 중복 제거.
  `"item_completed"`, `"session_meta"`, `"turn_context"` 가 들어 있는 줄만 parse 한다. 날짜는 경로의 `YYYY/MM/DD` 로.
- 세션 종류: 파일의 첫 `session_meta` 가 `source: 'exec'` 이거나 `originator: 'codex_exec'` 이면 `execSessions`(비대화형),
  `source.subagent` 가 있으면 서브에이전트(어디에도 세지 않음), 그 밖(`cli`, `vscode` …)과 `session_meta` 가 없는 파일은 `sessions`.
- 서브에이전트 rollout: 서브에이전트는 띄울 때마다 자기 rollout 파일을 따로 쓴다. 파일의 **첫** `session_meta` 줄에
  `payload.source.subagent` 가 있으면 서브에이전트 파일이다. 포크된 서브에이전트 파일에는 부모의 `session_meta` 사본이
  뒤에 한 줄 더 들어 있으므로 둘째 줄부터는 보지 않는다.

### Codex 에이전트

- 독립 파일 `~/.codex/agents/*.toml`(하위 폴더는 안 봄): 파일 하나가 에이전트 하나. `name` 이 이름이고, 없으면 파일 이름(확장자 뺌).
  `description`, `model`, `model_reasoning_effort`(→ `effort`) 만 고른다. **`developer_instructions` 는 어디에도 옮기지 않는다**(파일은 통째로 파싱되지만 고르는 필드에 없다).
- 예전 방식 `config.toml` 의 `[agents.<role>]` 표: 표 이름이 에이전트 이름, `description` 은 표에서(없으면 `config_file` 에서).
  `config_file` 은 같은 형식의 TOML 경로로 `~/.codex` 기준 상대 경로(`~/` 로 시작하면 홈 기준)다. 경로가 `~/.codex` 안일 때만
  읽고(심볼릭 링크를 따라간 실제 경로도 `~/.codex` 안이어야 함) `model`·`model_reasoning_effort` 를 가져온다. 밖을 가리키거나
  읽지 못하면 `warnings[]` 에 남기고 그 에이전트는 `model: null` 로 둔다. `[agents]` 바로 아래의 값(`max_threads`,
  `enabled`, `default_subagent_model`, `interrupt_message` …)은 설정이라 에이전트가 아니다. 표만 에이전트로 본다.
- 같은 이름이 둘 다 있으면 독립 파일이 이긴다. 모두 `source: 'user'`, `toolCount: null`, `mcpServers: []`.
  이름·설명·모델은 가림 처리를 거친다.
- `uses` = 첫 `session_meta` 의 `payload.source.subagent.thread_spawn.agent_role` 이름별 rollout 수(`payload.id` 로 중복 제거).
  `agent_role` 이 null 이면 기본 에이전트 `default` 몫이다.
- 기본 에이전트 `default`, `worker`, `explorer` 는 한 번 이상 쓰였을 때만 `source: 'builtin'` 으로 넣는다(같은 이름의 사용자 에이전트가
  없을 때). 사용자 에이전트에도 기본 에이전트에도 없는 role 이름(지운 에이전트일 수 있음)은 버린다.
- `--no-usage` 면 사용자 에이전트는 `uses: 0` 으로 나오고 기본 에이전트는 나오지 않는다.

### Pi

[Pi](https://github.com/earendil-works/pi)(npm `@earendil-works/pi-coding-agent`) 의 공식 문서와 소스(커밋 4afe78d, 2026-11-17)를 보고
만든 규칙이다. **실제 Pi 설치본·세션 파일로는 확인하지 못했다.**

- `<agent-dir>` 이 없으면 `pi: null`. 읽는 파일은 `settings.json`, `mcp.json`, `AGENTS.md` 류, `prompts/`, 스킬 폴더, 패키지의 `package.json`,
  세션 JSONL 뿐이다. `auth.json`, `mcp-auth.json`, `models.json` 은 열지 않는다. 프로젝트 쪽 `.pi/` 는 읽지 않는다.
- MCP: `mcp.json` 의 `mcpServers`. `buildMcpServer` 로 transport·허용 목록 host·패키지 이름만 고른다(`env`·`headers`·`oauth` 값과
  인자는 내보내지 않음). `type` 이 없으면 `command` → stdio, `url` → http.
- 모델: 세션 assistant 메시지의 `message.model` 을 센 것 중 가장 많은 것(동률이면 이름순, `other` 제외). 세션이 없으면
  `settings.json` 의 `defaultModel`. `defaultProvider`·`defaultThinkingLevel` 은 내보내지 않는다.
- 지침: `<agent-dir>` 에서 `AGENTS.override.md`, `AGENTS.md`, `AGENTS.MD`, `CLAUDE.md`, `CLAUDE.MD` 순으로 처음 있는 파일 하나(Pi 의
  `loadContextFileFromDir` 와 같은 순서). 빈 파일이어도 그 파일이 이긴다.
- 프롬프트 템플릿: `<agent-dir>/prompts/*.md`(바로 아래만) → `commands`. 설명은 frontmatter `description` 만 쓴다(Pi 는 없으면 본문 첫 줄을
  쓰지만 본문은 읽어 내보내지 않는다). 쓴 횟수는 세션에서 가려낼 수 없어(전개된 본문만 남는다) 세지 않는다.
  settings·패키지의 `prompts` 경로는 읽지 않는다.
- 훅·에이전트는 없다. Pi 는 훅 설정 파일이 없고 서브에이전트는 확장(예제 `subagent`)이 `--no-session` 으로 띄운다.

### Pi 스킬

- 읽는 곳(앞에 있을수록 우선. Pi 리소스 로더의 순서): 패키지 스킬 → `settings.json` `skills[]` 의 일반 경로(`<agent-dir>` 기준 상대 경로,
  `~/`·절대 경로 가능) → `<agent-dir>/skills` → `~/.agents/skills`(Codex 와 같은 폴더).
- 찾는 법(Pi `collectSkillEntries`): 폴더에 `SKILL.md` 가 있으면 그 파일 하나가 스킬이고 더 들어가지 않는다. 없으면 하위 폴더로 재귀한다
  (`.` 으로 시작하는 것과 `node_modules` 는 건너뜀). 낱개 `.md` 파일은 `<agent-dir>/skills`·settings·패키지에서는 루트 바로 아래만,
  `~/.agents/skills` 에서는 루트가 아닌 곳에서만 스킬이다. `.gitignore` 류 무시 규칙은 적용하지 않는다.
- `description` 이 없으면 Pi 가 싣지 않으므로 뺀다. 이름은 frontmatter `name`, 없으면 파일이 든 폴더 이름. 같은 파일(심볼릭 링크를 따라간
  실제 경로)은 한 번만, 같은 이름은 앞의 것만 남긴다.
- `lines`·`files`·`refs` 는 Claude Code 와 같다. `refs.agents` 는 늘 비고(Pi 는 에이전트가 없다), 낱개 `.md` 스킬은 `files` 가 없다.
- **패키지 스킬도 이름에 `<plugin>:` 을 붙이지 않는다.** Pi 는 패키지 스킬도 맨 이름(`/skill:<name>`)으로 부른다. `source` 는 `plugin:<패키지>`.
- `settings.json` `skills[]` 의 `-경로` 는 그 스킬(파일, 또는 SKILL.md 가 든 폴더)을 뺀다. `!glob` 과 `+경로` 는 적용하지 않는다.
- `uses`: 스킬 하나당 **턴 하나에 1회**. 턴은 user 메시지 하나부터 다음 user 메시지 전까지다(포크 사본은 같은 user 엔트리라 같은 턴).
  (1) user 메시지 맨 앞의 `<skill name="..." location="...">` 블록(`/skill:name` 이 전개된 것, `agent-session.ts` `parseSkillBlock`),
  (2) `read` 도구 호출(직접이든 codemode `nestedCalls` 안이든)의 `arguments.path` 가 `/SKILL.md` 로 끝나는 것. 앞의 `@` 는 떼고 `~/` 는 홈,
  상대 경로는 세션 헤더의 `cwd` 기준. 경로를 실제 경로로 바꿔 모은 스킬 파일과 맞추고, 블록의 `location` 이 맞지 않으면 블록의 `name` 으로
  맞춘다. 시스템 메시지의 `<available_skills>` 목록은 쓴 것이 아니다. `bash` 로 SKILL.md 를 읽은 것(`cat`)은 세지 못한다.
  `lastUsedAt` 은 그 엔트리의 `timestamp`.

### Pi 패키지·확장 (`plugins`)

- `settings.json` `packages[]`(문자열 또는 `{ source, skills?, ... }`). `builtin:*` 은 넣지 않는다.
  - `npm:<spec>` → `marketplace: 'npm'`, 이름은 spec 의 패키지 이름, 설치 위치 `<agent-dir>/npm/node_modules/<name>`.
  - `git:<host>/<path>[@ref]` 와 `https://`·`ssh://`·`git://` URL → `'git'`, 이름은 저장소 이름, 설치 위치 `<agent-dir>/git/<host>/<path>`.
  - 그 밖(로컬 경로, `<agent-dir>` 기준 상대 경로) → `'local'`, 이름은 `package.json` `name`, 없으면 폴더 이름.
  - `version`: 설치된 `package.json` 의 `version`. 없으면 npm spec 의 정확한 버전(`1.2.3`), 그것도 아니면 null. git ref 는 쓰지 않는다
    (커밋 해시일 수 있다). 설치되지 않은 패키지도 목록에는 넣는다.
  - 스킬 폴더: `package.json` 의 `pi` 매니페스트에 `extensions`·`skills`·`prompts`·`themes` 중 하나라도 있으면 `pi.skills` 의 일반 경로만
    (glob·`!`·`+`·`-` 항목은 건너뜀), 매니페스트가 없으면 `<패키지>/skills`. settings 항목이 `skills: []` 면 스킬 없음. 그 밖의 필터는
    적용하지 않아 Pi 가 싣는 것보다 많이 보일 수 있다.
- 확장: `settings.json` `extensions[]` 의 일반 경로(`builtin:*`, `+`·`-`·`!` 항목, glob 제외)와 `<agent-dir>/extensions/` 의 `*.ts`·`*.js` 파일·폴더.
  `marketplace: 'local'`, 이름은 파일 이름(확장자 뺌, `index.ts` 면 폴더 이름), `version: null`.
- `enabled` 는 늘 true(패키지를 통째로 끄는 설정이 없다). `uses` 는 그 패키지 스킬 `uses` 의 합. 같은 출처·이름은 한 번만.

### Pi 사용 기록 (세션 JSONL)

- 세션 폴더: `$PI_CODING_AGENT_SESSION_DIR`, 없으면 `settings.json` `sessionDir`(절대 경로나 `~/` 만. 상대 경로는 Pi 를 띄운 폴더 기준이라
  찾을 수 없어 `warnings[]` 에 남기고 건너뜀), 그리고 기본 폴더 `<agent-dir>/sessions` 를 **함께** 읽는다(설정을 바꾸기 전 세션이 남아 있음).
  기본 폴더는 `--<cwd 인코딩>--/<시각>_<id>.jsonl`, 직접 지정한 폴더는 파일이 바로 들어 있다. 두 경우 모두 아래 `*.jsonl` 을 재귀로 찾는다.
- 줄 단위 스트리밍. 날짜는 모든 줄의 첫 `"timestamp":"` 로 뽑는다(엔트리 timestamp 는 ISO 문자열, 메시지 안 timestamp 는 숫자라 겹치지 않음).
  JSON.parse 는 파일 첫 줄(`"type":"session"` 헤더, `cwd` 를 얻음)과 `"role":"assistant"`, `"role":"user"`, `"nestedCalls"` 가 든 줄만 한다.
- assistant 메시지(`message.role === 'assistant'`): `message.model` 을 메시지 하나에 1회 센다(id 검사는 Claude Code 와 같고 provider 는
  붙이지 않는다. `anthropic/claude-sonnet-4.5` 처럼 라우터가 붙인 접두사는 마지막 `/` 뒤만 쓴다). `message.content[]` 의 `{type:'toolCall', id, name, arguments}` 를 센다.
- toolResult 메시지의 `nestedCalls.calls[]`(`{id, name, arguments?}`, id 는 `<부른 도구 호출 id>/<n>`)도 같은 규칙으로 센다. MCP 서버의
  기본 노출 방식(`codemode`)에서는 MCP 호출이 여기에만 남는다.
- 도구 호출: `name` 이 `mcp__` 로 시작하면 `mcpCalls`, `subagent` 면 `subagentRuns` 에 `arguments.tasks`·`chain` 길이(없으면 1)를 더한다.
  내장 도구 이름이면 `builtinTools`. 모두 `toolCalls` 에 1. MCP 호출은 서버 이름의 `[A-Za-z0-9_]` 밖 글자를 `_` 로 바꾼
  `mcp__<server>__` 접두사로 설정된 서버에 돌린다(긴 접두사 우선. 서버 이름에 `__` 가 있어도 된다). 설정에 없는 서버(프로젝트 MCP)는
  `mcpCalls` 에만 들어간다. MCP 리소스 도구(`read_mcp_resource` 등)는 MCP 호출로 세지 않는다.
- **포크 중복 제거**: `/fork`·`/clone` 은 부모 엔트리를 `id`·`timestamp` 그대로 새 파일에 복사한다. 엔트리 id 는 8자리 hex 라 다른 세션과
  겹칠 수 있어 `id@timestamp` 를 엔트리 키로 쓴다. assistant 메시지는 엔트리 키로, 도구 호출은 `<엔트리 timestamp>|<toolCall id>` 로,
  nested 호출은 `<toolResult timestamp>|<nested id>` 로 한 번만 센다. 세션 수는 파일 수 그대로다.
- 출력 토큰(`usage.outputTokens`): assistant 메시지의 `message.usage.output`(숫자)을 모델과 같은 엔트리 키 중복 제거로 한 번만 더한다.
- 진행률은 `Pi 세션 읽는 중 300/1050`.

### 구독 등급 (`claudeCode.plan`, `codex.plan`)

등급 이름만 내보낸다. 아래 목록에 없는 값은 원문 그대로 쓰지 않고 `null` 이다. `--no-plan` 이면 둘 다 `null` 이다.

- **Claude** (`ClaudePlan`): `~/.claude.json` 의 `oauthAccount.organizationType` 을 소문자로 바꾸고 앞의 `claude_` 를 떼어
  (`claude_max` → `max`) 목록과 맞춘다. 없거나 목록에 없으면 `planDisplayName` 을 소문자·앞뒤 공백 제거한 값이 목록과 **정확히** 같을 때만 쓴다
  (`Ultra` 같은 표시 이름은 버린다. `organizationType: claude_max`, `planDisplayName: Ultra` 이면 `max`). `oauthAccount` 가 없으면 `null`.
  **`oauthAccount` 의 다른 필드(`emailAddress`, `fullName`, `displayName`, `organizationName`, uuid 들)는 읽지 않는다.**
  `.credentials.json` 은 열지 않는다. 사용 기록 집계와 상관없어 `--no-usage` 여도 나온다.
- **Codex** (`CodexPlan`, ChatGPT 요금제): `auth.json` 은 열지 않고, 세션 기록의 `token_count` 줄 중 `rate_limits.plan_type` 이 문자열인 것
  가운데 최상위 `timestamp` 가 **가장 늦은** 줄의 값을 쓴다(세션 종류·파일 상관없음, `null` 인 줄은 건너뜀). 소문자로 바꾸고 `prolite` 는
  `pro` 로 친 뒤 목록과 맞춘다. 가장 늦은 값이 목록에 없으면 더 이른 값으로 돌아가지 않고 `null` 이다. 세션 기록을 안 읽으면(`--no-usage`) `null`.

### 활동일 합계 (`activity`)

Claude Code 대화 기록의 날짜(UTC timestamp), Codex 세션 경로의 날짜, Pi 세션 엔트리의 날짜(UTC timestamp)를 **합집합**으로 모아
`activeDays`·`firstActivity`·`lastActivity` 를 낸다. 여러 도구를 같은 날 쓰면 하루로 센다. 날짜 목록 자체는 작업 일정이 드러나므로 내보내지 않는다.
사용 기록을 하나라도 읽었으면 객체, 하나도 안 읽었으면(`--no-usage`, 모두 없음, 읽기 실패) `null` 이다.
도구별 `usage.activeDays` 는 그대로 둔다.

## 가림 처리 (`redact`)

모든 자유 텍스트(description 등)에 적용하고, 종류별 건수를 `redactions` 에 더한다.

| 종류 | 패턴 | 바꿈 |
|---|---|---|
| secrets | `sk-[A-Za-z0-9_-]{16,}`, `gh[pousr]_[A-Za-z0-9]{20,}`, `github_pat_\w{20,}`, `xox[abprs]-[\w-]{10,}`, `AKIA[0-9A-Z]{16}`, `eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}`, 32자 이상 hex, `Bearer\s+\S{16,}` | `<secret>` |
| urls | `https?://\S+` | hostname 만 남김 |
| emails | 일반 이메일 | `<email>` |
| paths | 홈 경로(`/Users/<x>`, `/home/<x>`, `C:\Users\<x>`) 로 시작하는 경로 | 홈 부분을 `~` 로 |

순서: secrets → urls → emails → paths. 그 뒤 공백을 한 칸으로 줄이고 280자에서 자르며 `…` 을 붙인다.

## 훅 라벨

command 문자열에서 사람이 알아볼 이름 하나만 뽑는다. 명령 전체는 내보내지 않는다.

1. 앞쪽 `KEY=value` 대입과 따옴표를 걷어낸 첫 토큰을 본다.
2. 첫 토큰이 `node|python|python3|bash|sh|zsh|bun|deno|npx|uvx` 이면 다음 토큰 중 처음으로 `-` 로 시작하지 않는 것을 쓴다.
3. 그 토큰이 경로처럼 보이면(`/` 포함) basename 을, 아니면 토큰 그대로.
4. command 가 `if `, `: `, `[ `, `case ` 처럼 셸 구문으로 시작하거나 위에서 아무것도 못 얻으면 `'inline'`.
   2번에서 스크립트 이름보다 인라인 코드 플래그가 먼저 나와도 `'inline'` 이다(코드 본문은 이름이 아니다).

   | 인터프리터 | 인라인 코드 플래그 |
   |---|---|
   | `bash`, `sh`, `zsh` | `c` 가 든 짧은 플래그 묶음(`-c`, `-lc`, `-ec`) |
   | `python`, `python3` | `-c` |
   | `node`, `bun` | `-e`, `-p`, `--eval`, `--print` |
   | `deno` | `eval` |
   | `npx` | `-c`, `--call` |
5. type 이 command 가 아니면 type 을 그대로 라벨로.

예: `"/Applications/AgentPet.app/Contents/MacOS/agentpet" hook --` → `agentpet`,
`node /Users/x/.config/clauseum/codex-hook-stop.js` → `codex-hook-stop.js`, `if [ -z "$HOME" ]; then …` → `inline`,
`bash -lc 'echo hi'` → `inline`.
