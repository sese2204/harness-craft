#!/usr/bin/env node
import { writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { formatCardSummary, writeCard } from './cardCommand.js';
import { collectProfile, type CollectOptions } from './collect.js';
import { loadSettings, mergeSettings, NO_SETTINGS, sameSettings, saveSettings, SettingsError, settingsLine, type GivenSettings } from './settings.js';
import { writeShareSheet, formatShareSummary } from './shareCommand.js';
import type { HarnessProfile } from './types.js';
import { DEFAULT_SHARE_HANDLE, SHARE_NAME_MAX_LENGTH, validateShareName } from './shareFormat.js';
import { askToOpen, canOpen, openInBrowser, openUrl } from './openLink.js';
import { loadRenderer } from './renderer.js';
import { formatSummary, foundNothing } from './summary.js';

const DEFAULT_OUT = 'harness-profile.json';
const DEFAULT_SHARE_OUT = 'harness-sheet.html';
const DEFAULT_CARD_OUT = 'harness-card.svg';
const USAGE = `사용법: harness-craft [scan] [--out <file>] [--json] [--no-open] [--no-usage] [--no-plan] [--home <dir>]
       harness-craft share [--out <file>] [--name <이름>] [--hide <glob>]... [--feature <스킬>]... [--names] [--descriptions] [--reset] [--no-usage] [--no-plan] [--home <dir>]
       harness-craft card [--out <file>] [--name <이름>] [--hide <glob>]... [--feature <스킬>]... [--names] [--reset] [--no-usage] [--no-plan] [--home <dir>]

scan (기본) — 설정과 사용 기록을 읽어 harness-profile.json 을 만든다
  --out <file>      저장 위치 (기본 ./${DEFAULT_OUT})
  --json            JSON 을 stdout 으로만 내보내고 파일은 쓰지 않음
  --no-open         끝난 뒤 브라우저로 열지 묻지 않음

share — 혼자 열리는 캐릭터 시트 HTML 한 장을 만든다
  --out <file>      저장 위치 (기본 ./${DEFAULT_SHARE_OUT})
  --name <이름>     시트에 보일 이름(닉네임). 한글 가능, ${SHARE_NAME_MAX_LENGTH}자까지 (기본 ${DEFAULT_SHARE_HANDLE})
  --hide <glob>     이름이 맞는 MCP·스킬·에이전트·플러그인·명령·훅을 파일에서 뺌 (대소문자 무시, * 가능, 여러 번)
  --feature <스킬>  대표 스킬. 많이 쓴 순서보다 앞에 두고 카드에서 먼저 외침 (여러 번, 쓴 순서대로)
  --names           MCP 이름을 적음 (기본은 비공개-1 처럼 가림)
  --descriptions    설명을 파일에 넣음 (기본은 뺌)

card — GitHub README 에 넣는 움직이는 SVG 카드를 만든다
  --out <file>      저장 위치 (기본 ./${DEFAULT_CARD_OUT})
  --name, --hide, --feature    share 와 같음
  --names           MCP 이름도 적음 (기본은 스킬·에이전트 이름만)

share·card 는 --name·--hide·--feature·--no-plan 을 ~/.harness-craft.json 에 기억해 다음에도 쓴다
  --reset           기억한 설정을 지우고 이번에 준 옵션으로 새로 시작함

공통
  --no-usage        대화 기록 집계를 건너뜀 (usage 는 null)
  --no-plan         구독 등급(Claude·ChatGPT)을 담지 않음
  --home <dir>      홈 디렉터리 대신 쓸 경로 (테스트·디버그용). 주면 $CODEX_HOME 대신 <dir>/.codex,
                    $PI_CODING_AGENT_DIR 대신 <dir>/.pi/agent 를 읽고 $PI_CODING_AGENT_SESSION_DIR 는 무시함

Codex 설정은 $CODEX_HOME (없으면 ~/.codex) 에서 읽는다.
Pi 설정은 $PI_CODING_AGENT_DIR (없으면 ~/.pi/agent) 에서, 세션은 $PI_CODING_AGENT_SESSION_DIR 가 있으면 거기서도 읽는다.
`;

type CommonOptions = { usage: boolean; plan: boolean; home: string; codexHome: string; piAgentDir: string; piSessionDir?: string };
type ScanOptions = CommonOptions & { command: 'scan'; out: string; json: boolean; open: boolean };
type PublishOptions = CommonOptions & { out: string; given: GivenSettings; names: boolean; reset: boolean };
type ShareCliOptions = PublishOptions & { command: 'share'; descriptions: boolean };
type CardCliOptions = PublishOptions & { command: 'card' };
type CliOptions = ScanOptions | ShareCliOptions | CardCliOptions;

class UsageError extends Error {}

type Command = CliOptions['command'];
/** Options beyond the common ones, per command. */
const OWN_OPTIONS = {
  scan: ['json', 'no-open'],
  share: ['name', 'handle', 'hide', 'feature', 'names', 'reset', 'descriptions'],
  card: ['name', 'handle', 'hide', 'feature', 'names', 'reset'],
} as const;

function isCommand(value: string): value is Command {
  return Object.hasOwn(OWN_OPTIONS, value);
}

function parseCli(argv: readonly string[]): CliOptions | 'help' {
  const { values, positionals } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    strict: true,
    options: {
      out: { type: 'string' },
      json: { type: 'boolean' },
      'no-open': { type: 'boolean' },
      'no-usage': { type: 'boolean', default: false },
      'no-plan': { type: 'boolean', default: false },
      home: { type: 'string' },
      name: { type: 'string' },
      // Old spelling of --name, kept working but no longer documented.
      handle: { type: 'string' },
      hide: { type: 'string', multiple: true },
      feature: { type: 'string', multiple: true },
      reset: { type: 'boolean' },
      descriptions: { type: 'boolean' },
      names: { type: 'boolean' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) return 'help';
  const command = positionals[0] ?? 'scan';
  if (positionals.length > 1 || !isCommand(command)) {
    throw new UsageError(`알 수 없는 명령: ${positionals.join(' ')}`);
  }
  const own: readonly string[] = OWN_OPTIONS[command];
  const foreign = [...new Set(Object.values(OWN_OPTIONS).flat())].filter((key) => !own.includes(key) && values[key] !== undefined);
  if (foreign.length > 0) throw new UsageError(`${command} 에는 쓸 수 없는 옵션: ${foreign.map((k) => `--${k}`).join(' ')}`);
  const home = resolve(values.home ?? homedir());
  const piSessionDir = envDirFor(values.home, 'PI_CODING_AGENT_SESSION_DIR', home);
  const common: CommonOptions = {
    usage: values['no-usage'] !== true,
    plan: values['no-plan'] !== true,
    home,
    codexHome: codexHomeFor(values.home, home),
    piAgentDir: envDirFor(values.home, 'PI_CODING_AGENT_DIR', home) ?? join(home, '.pi', 'agent'),
    ...(piSessionDir !== undefined ? { piSessionDir } : {}),
  };
  if (command === 'scan') {
    return { ...common, command, out: resolve(values.out ?? DEFAULT_OUT), json: values.json === true, open: values['no-open'] !== true };
  }
  const name = shareName(values.name, values.handle);
  const publish: PublishOptions = {
    ...common,
    out: resolve(values.out ?? (command === 'card' ? DEFAULT_CARD_OUT : DEFAULT_SHARE_OUT)),
    given: {
      ...(name !== undefined ? { name } : {}),
      ...(values.hide ? { hide: values.hide } : {}),
      ...(values.feature ? { feature: values.feature } : {}),
      noPlan: values['no-plan'] === true,
    },
    names: values.names === true,
    reset: values.reset === true,
  };
  return command === 'card' ? { ...publish, command } : { ...publish, command, descriptions: values.descriptions === true };
}

/** --home pins everything under it (tests, debugging); otherwise $CODEX_HOME, else ~/.codex. */
function codexHomeFor(homeFlag: string | undefined, home: string): string {
  const env = process.env.CODEX_HOME;
  return homeFlag === undefined && env !== undefined && env.trim() !== '' ? resolve(env) : join(home, '.codex');
}

/** A directory from the environment (`~/` expanded, as Pi does), unless --home pins everything under it. */
function envDirFor(homeFlag: string | undefined, name: string, home: string): string | undefined {
  const env = process.env[name]?.trim();
  if (homeFlag !== undefined || env === undefined || env === '') return undefined;
  if (env === '~') return home;
  return env.startsWith('~/') ? join(home, env.slice(2)) : resolve(env);
}

/** --name, or its old alias --handle; undefined when neither was given. Both at once is an error. */
function shareName(name: string | undefined, alias: string | undefined): string | undefined {
  if (name !== undefined && alias !== undefined) throw new UsageError('--name 과 --handle 은 같은 옵션입니다. 하나만 쓰세요.');
  if (name === undefined && alias === undefined) return undefined;
  const flag = alias !== undefined ? '--handle' : '--name';
  const result = validateShareName(name ?? alias ?? '');
  if (!result.ok) throw new UsageError(`${flag} 값이 올바르지 않습니다: ${result.error}`);
  return result.name;
}

function progressReporter(label: string) {
  return (done: number, total: number): void => {
    process.stderr.write(`\r${label} ${done}/${total}`);
    if (done === total) process.stderr.write('\n');
  };
}

function collectOptions(options: CommonOptions): CollectOptions {
  const { home, codexHome, piAgentDir, piSessionDir, usage, plan } = options;
  return { home, codexHome, piAgentDir, usage, plan, ...(piSessionDir !== undefined ? { piSessionDir } : {}) };
}

async function runScan(options: ScanOptions): Promise<number> {
  const profile = await collectProfile({ ...collectOptions(options), onProgress: progressReporter });
  const json = JSON.stringify(profile, null, 2) + '\n';
  if (options.json) {
    process.stdout.write(json);
    process.stderr.write(formatSummary(profile, null, options.plan));
  } else {
    await writeFile(options.out, json, 'utf8');
    process.stderr.write(formatSummary(profile, options.out, options.plan));
    if (options.open && canOpen() && !foundNothing(profile)) await offerToOpen(profile, options);
  }
  return 0;
}

/** The settings `share` and `card` remember apply here too: a name hidden once stays out of the link. */
async function offerToOpen(profile: HarnessProfile, options: ScanOptions): Promise<void> {
  const settings = await loadSettings(options.home);
  if (!(await askToOpen())) return;
  const { mcpIcon } = await loadRenderer();
  if (!(await openInBrowser(openUrl(profile, settings, mcpIcon)))) {
    process.stderr.write('브라우저를 열지 못했습니다. 위 주소에서 저장된 파일을 여세요.\n');
  }
}

async function runPublish(options: ShareCliOptions | CardCliOptions): Promise<number> {
  const saved = options.reset ? NO_SETTINGS : await loadSettings(options.home);
  const settings = mergeSettings(saved, options.given);
  const { hide, feature, plan } = settings;
  const profile = await collectProfile({ ...collectOptions({ ...options, plan }), onProgress: progressReporter });
  const { out, names } = options;
  const request = { out, names, hide, feature, handle: settings.name ?? DEFAULT_SHARE_HANDLE };
  let summary: string;
  if (options.command === 'card') {
    summary = formatCardSummary(await writeCard(profile, request), { names, plan, feature });
  } else {
    const { descriptions } = options;
    summary = formatShareSummary(await writeShareSheet(profile, { ...request, descriptions }), { descriptions, names, plan, feature });
  }
  if (options.reset || !sameSettings(saved, settings)) await saveSettings(options.home, settings);
  const remembered = settingsLine(settings);
  process.stderr.write(`${remembered === null ? '' : `${remembered}\n`}${summary}`);
  return 0;
}

async function main(argv: readonly string[]): Promise<number> {
  let options: CliOptions | 'help';
  try {
    options = parseCli(argv);
  } catch (err) {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n\n${USAGE}`);
    return 2;
  }
  if (options === 'help') {
    process.stdout.write(USAGE);
    return 0;
  }
  return options.command === 'scan' ? runScan(options) : runPublish(options);
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err: unknown) => {
    // Something the user can fix needs no stack trace.
    const detail = err instanceof SettingsError ? err.message : err instanceof Error ? (err.stack ?? err.message) : String(err);
    process.stderr.write(`harness-craft 실패: ${detail}\n`);
    process.exitCode = 1;
  },
);
