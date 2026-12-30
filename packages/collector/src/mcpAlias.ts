// MCP server names often carry a company name, so shared files and the web studio replace them unless asked not to
// (docs/share-spec.md). No imports with runtime code: the browser loads this module too.
import type { HarnessProfile } from './types.js';

const ALIAS = '비공개';

/** One alias per server name. Numbers are skipped until the alias draws the same icon, so the hero's gear does not change. */
function mcpAliases(names: Iterable<string>, iconOf: (name: string) => string): Map<string, string> {
  const aliases = new Map<string, string>();
  const used = new Set<string>();
  for (const name of names) {
    if (aliases.has(name)) continue;
    let n = 1;
    while (used.has(`${ALIAS}-${n}`) || iconOf(`${ALIAS}-${n}`) !== iconOf(name)) n += 1;
    const alias = `${ALIAS}-${n}`;
    used.add(alias);
    aliases.set(name, alias);
  }
  return aliases;
}

type Tool = NonNullable<HarnessProfile['claudeCode'] | HarnessProfile['codex'] | HarnessProfile['pi']>;

export function mapTools(profile: HarnessProfile, map: <T extends Tool>(tool: T) => T): HarnessProfile {
  return {
    ...profile,
    claudeCode: profile.claudeCode && map(profile.claudeCode),
    codex: profile.codex && map(profile.codex),
    ...(profile.pi !== undefined ? { pi: profile.pi && map(profile.pi) } : {}),
  };
}

/** Neither the card nor the sheet draws commands or plugins, so their names have no reason to be passed on. */
export function onlyDrawn(profile: HarnessProfile): HarnessProfile {
  return mapTools(profile, (tool) => ({ ...tool, commands: [], ...('plugins' in tool ? { plugins: [] } : {}) }));
}

/** `iconOf` is the sheet's `mcpIcon`. A server's package, host and command go too: they name it as plainly as its name does. */
export function hideMcpNames(profile: HarnessProfile, iconOf: (name: string) => string): HarnessProfile {
  const tools = [profile.claudeCode, profile.codex, profile.pi].filter((t) => t != null);
  const aliases = mcpAliases(tools.flatMap((t) => t.mcpServers.map((s) => s.name)), iconOf);
  // An unknown name (an agent may list a server that is not configured) is dropped, never passed through.
  const rename = (names: readonly string[]) => names.flatMap((n) => aliases.get(n) ?? []);
  return mapTools(profile, (tool) => ({
    ...tool,
    mcpServers: tool.mcpServers.map(({ package: _pkg, host: _host, command: _command, ...s }) => ({ ...s, name: aliases.get(s.name) ?? ALIAS })),
    skills: tool.skills.map((s) => (s.refs ? { ...s, refs: { ...s.refs, mcp: rename(s.refs.mcp) } } : s)),
    ...('agents' in tool && tool.agents ? { agents: tool.agents.map((a) => ({ ...a, mcpServers: rename(a.mcpServers) })) } : {}),
  }));
}
