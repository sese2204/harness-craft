// The one thing the studio shows, saves and (once accounts exist) uploads: a profile with everything the owner did not
// choose to show already taken out (docs/web-spec.md). Drawing and exporting never touch the original file again.
import type { HarnessProfile } from '@harness-craft/sheet';
import { mcpIcon } from '@harness-craft/sheet';
import { hideMcpNames, mapTools } from 'harness-craft/src/mcpAlias.ts';
import { featuredSkills } from 'harness-craft/src/shareFormat.ts';
import { prepareShareProfile } from 'harness-craft/src/shareProfile.ts';

export interface PublishSettings {
  handle: string;
  /** Item names to leave out, in any list. */
  hidden: readonly string[];
  /** Skills to lead with, in the order they were picked. */
  featured: readonly string[];
  /** Off by default: MCP server names often carry a company name. */
  mcpNames: boolean;
  /** Subscription plan, drawn as the stage behind the hero. */
  plan: boolean;
}

export interface Publication {
  version: 1;
  handle: string;
  mcpNames: boolean;
  featured: string[];
  profile: HarnessProfile;
}

export const DEFAULT_SETTINGS: PublishSettings = { handle: 'player', hidden: [], featured: [], mcpNames: false, plan: true };

export function buildPublication(profile: HarnessProfile, settings: PublishSettings): Publication {
  const shared = prepareShareProfile(profile, { hide: settings.hidden, descriptions: false }).profile;
  // Neither view draws commands or plugins, so their names have no reason to leave the browser.
  const drawn = mapTools(shared, (tool) => ({ ...tool, commands: [], ...('plugins' in tool ? { plugins: [] } : {}) }));
  const planned = settings.plan ? drawn : mapTools(drawn, (tool) => ('plan' in tool ? { ...tool, plan: null } : tool));
  return {
    version: 1,
    handle: settings.handle,
    mcpNames: settings.mcpNames,
    // Only names still in the list: a hidden skill must not come back through this one.
    featured: featuredSkills(planned, settings.featured),
    profile: settings.mcpNames ? planned : hideMcpNames(planned, mcpIcon),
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
