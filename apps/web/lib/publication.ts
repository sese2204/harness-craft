// The one thing the studio shows, saves and (once accounts exist) uploads: a profile with everything the owner did not
// choose to show already taken out (docs/web-spec.md). Drawing and exporting never touch the original file again.
import type { HarnessProfile } from '@harness-craft/sheet';
import { mcpIcon } from '@harness-craft/sheet';
import { prepareShareProfile } from 'harness-craft/src/shareProfile.ts';

export interface PublishSettings {
  handle: string;
  /** Item names to leave out, in any list. */
  hidden: readonly string[];
  /** Off by default: MCP server names often carry a company name. */
  mcpNames: boolean;
  /** Subscription plan, drawn as the stage behind the hero. */
  plan: boolean;
}

export interface Publication {
  version: 1;
  handle: string;
  mcpNames: boolean;
  profile: HarnessProfile;
}

export const DEFAULT_SETTINGS: PublishSettings = { handle: 'player', hidden: [], mcpNames: false, plan: true };

const ALIAS = '비공개';

/** One alias per server name. Numbers are skipped until the alias draws the same icon, so the hero's gear does not change. */
function mcpAliases(names: Iterable<string>): Map<string, string> {
  const aliases = new Map<string, string>();
  const used = new Set<string>();
  for (const name of names) {
    if (aliases.has(name)) continue;
    let n = 1;
    while (used.has(`${ALIAS}-${n}`) || mcpIcon(`${ALIAS}-${n}`) !== mcpIcon(name)) n += 1;
    const alias = `${ALIAS}-${n}`;
    used.add(alias);
    aliases.set(name, alias);
  }
  return aliases;
}

type Tool = NonNullable<HarnessProfile['claudeCode'] | HarnessProfile['codex'] | HarnessProfile['pi']>;

function mapTools(profile: HarnessProfile, map: <T extends Tool>(tool: T) => T): HarnessProfile {
  return {
    ...profile,
    claudeCode: profile.claudeCode && map(profile.claudeCode),
    codex: profile.codex && map(profile.codex),
    ...(profile.pi !== undefined ? { pi: profile.pi && map(profile.pi) } : {}),
  };
}

function hideMcpNames(profile: HarnessProfile): HarnessProfile {
  const tools = [profile.claudeCode, profile.codex, profile.pi].filter((t) => t != null);
  const aliases = mcpAliases(tools.flatMap((t) => t.mcpServers.map((s) => s.name)));
  // An unknown name (an agent may list a server that is not configured) is dropped, never passed through.
  const rename = (names: readonly string[]) => names.flatMap((n) => aliases.get(n) ?? []);
  return mapTools(profile, (tool) => ({
    ...tool,
    mcpServers: tool.mcpServers.map((s) => ({ ...s, name: aliases.get(s.name) ?? ALIAS })),
    skills: tool.skills.map((s) => (s.refs ? { ...s, refs: { ...s.refs, mcp: rename(s.refs.mcp) } } : s)),
    ...('agents' in tool && tool.agents ? { agents: tool.agents.map((a) => ({ ...a, mcpServers: rename(a.mcpServers) })) } : {}),
  }));
}

export function buildPublication(profile: HarnessProfile, settings: PublishSettings): Publication {
  const shared = prepareShareProfile(profile, { hide: settings.hidden, descriptions: false }).profile;
  // Neither view draws commands or plugins, so their names have no reason to leave the browser.
  const drawn = mapTools(shared, (tool) => ({ ...tool, commands: [], ...('plugins' in tool ? { plugins: [] } : {}) }));
  const planned = settings.plan ? drawn : mapTools(drawn, (tool) => ('plan' in tool ? { ...tool, plan: null } : tool));
  return {
    version: 1,
    handle: settings.handle,
    mcpNames: settings.mcpNames,
    profile: settings.mcpNames ? planned : hideMcpNames(planned),
  };
}

export interface HideGroup {
  kind: 'skills' | 'agents' | 'mcp' | 'hooks';
  title: string;
  items: Array<{ name: string; count: number }>;
}

/** Everything that can appear by name, most used first, for the settings panel. */
export function hideGroups(profile: HarnessProfile): HideGroup[] {
  const tools = [profile.claudeCode, profile.codex, profile.pi].filter((t) => t != null);
  const tally = (pairs: ReadonlyArray<readonly [string, number]>) => {
    const counts = new Map<string, number>();
    for (const [name, count] of pairs) counts.set(name, (counts.get(name) ?? 0) + count);
    return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1));
  };
  const groups: HideGroup[] = [
    { kind: 'skills', title: '스킬', items: tally(tools.flatMap((t) => t.skills.map((s) => [s.name, s.uses] as const))) },
    { kind: 'agents', title: '서브에이전트', items: tally(tools.flatMap((t) => ('agents' in t ? (t.agents ?? []) : []).map((a) => [a.name, a.uses] as const))) },
    { kind: 'mcp', title: 'MCP', items: tally(tools.flatMap((t) => t.mcpServers.map((s) => [s.name, s.calls] as const))) },
    { kind: 'hooks', title: '훅', items: tally(tools.flatMap((t) => ('hooks' in t ? t.hooks : []).map((h) => [h.label, 1] as const))) },
  ];
  return groups.filter((g) => g.items.length > 0);
}
