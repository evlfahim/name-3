#!/usr/bin/env node
import {
  loadStore, recordInsert, searchSnippets, resolveSnippet, computeStats,
  renderSnippet, uniquePlaceholders, defaultStorePath,
} from '@snippetshelf/core';

function extractStore(args: string[]): { path: string | undefined; rest: string[] } {
  const rest: string[] = [];
  let path: string | undefined;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--store' && args[i + 1]) { path = args[i + 1]; i++; continue; }
    rest.push(args[i]);
  }
  return { path, rest };
}

function usage(): string {
  return `snippetshelf - local-first snippet manager

Usage:
  snippetshelf [--store <path>] <command> [options]

Commands:
  list [--folder <f>] [--tag <t>]     List snippets (sorted by usage)
  search <query> [--limit <n>]        Fuzzy search snippets
  insert <id|title> [--set k=v]...    Render and print a snippet (records usage)
  stats                               Show usage statistics
  help                                Show this help

Options:
  --store <path>                      Store file (default: ~/.snippetshelf/store.json, or $SNIPPETSHELF_STORE)
  --help                              Show this help
`;
}

function parseSets(args: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--set' && args[i + 1]) {
      const eq = args[i + 1].indexOf('=');
      if (eq === -1) throw new Error(`--set expects name=value, got "${args[i + 1]}"`);
      out[args[i + 1].slice(0, eq)] = args[i + 1].slice(eq + 1);
      i++;
    }
  }
  return out;
}

function previewWithValues(body: string, values: Record<string, string>): string {
  return body.replace(/<([A-Za-z_][A-Za-z0-9_.-]*)(?:=([^>]*))?>/g, (_m, name, def) => {
    if (name in values) return values[name];
    if (def !== undefined) return def;
    return `<${name}>`;
  });
}

function fmtDate(iso: string | null): string {
  return iso ? iso.slice(0, 10) : 'never';
}

async function main(): Promise<void> {
  const rawArgs = process.argv.slice(2);
  const { path: flagStore, rest: args } = extractStore(rawArgs);
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h' || args[0] === 'help') {
    process.stdout.write(usage());
    return;
  }
  const cmd = args[0];
  const rest = args.slice(1);
  const path = flagStore ?? process.env.SNIPPETSHELF_STORE ?? defaultStorePath();
  const store = await loadStore(path);

  if (cmd === 'list') {
    let folder: string | undefined;
    let tag: string | undefined;
    for (let i = 0; i < rest.length; i++) {
      if (rest[i] === '--folder') folder = rest[++i];
      else if (rest[i] === '--tag') tag = rest[++i];
    }
    let list = [...store.snippets];
    if (folder) list = list.filter(s => s.folder === folder);
    if (tag) list = list.filter(s => s.tags.includes(tag!.toLowerCase()));
    list.sort((a, b) => b.insertCount - a.insertCount || a.title.localeCompare(b.title));
    if (list.length === 0) { console.log('No snippets found.'); return; }
    for (const s of list) {
      console.log(`${s.id.slice(0, 8)}  ${s.title}  [${s.tags.join(', ')}]  uses=${s.insertCount}  last=${fmtDate(s.lastUsedAt)}`);
    }
    console.log(`\n${list.length} snippet(s)`);
    return;
  }

  if (cmd === 'search') {
    const positional: string[] = [];
    let limit = 10;
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i];
      if (a === '--limit') { limit = Number(rest[++i]); continue; }
      if (a === '--store') { i++; continue; }
      if (a.startsWith('--')) continue;
      positional.push(a);
    }
    const q = positional.join(' ').trim();
    if (!q) { console.error('search: query required'); process.exit(1); }
    const results = searchSnippets(store.snippets, q, { limit: Number.isFinite(limit) ? limit : 10 });
    if (results.length === 0) { console.log('No matches.'); return; }
    for (const r of results) {
      console.log(`${r.snippet.id.slice(0, 8)}  ${r.snippet.title}  [${r.snippet.tags.join(', ')}]  score=${r.score.toFixed(1)}`);
    }
    return;
  }

  if (cmd === 'insert') {
    const positional: string[] = [];
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i];
      if (a === '--set') { i++; continue; }
      if (a === '--store') { i++; continue; }
      if (a.startsWith('--')) continue;
      positional.push(a);
    }
    const query = positional[0];
    if (!query) { console.error('insert: snippet id or title required'); process.exit(1); }
    const resolved = resolveSnippet(store.snippets, query);
    if (resolved.kind === 'none') { console.error(`Snippet not found: ${query}`); process.exit(1); }
    if (resolved.kind === 'ambiguous') {
      console.error(`Ambiguous match for "${query}":`);
      for (const m of resolved.matches) console.error(`  ${m.id.slice(0, 8)}  ${m.title}`);
      console.error('Use the snippet id or a more specific title.');
      process.exit(1);
    }
    const snippet = resolved.snippet;
    const values = parseSets(rest);
    const placeholders = uniquePlaceholders(snippet.body);
    const missing = placeholders.filter(p => !(p.name in values) && p.defaultValue === null);
    if (missing.length > 0) {
      console.error(`Missing required placeholders: ${missing.map(p => p.name).join(', ')}`);
      console.error(`Usage: snippetshelf insert "${snippet.title}" --set name=value ...`);
      console.error(`Preview (missing placeholders left raw):\n${previewWithValues(snippet.body, values)}`);
      process.exit(1);
    }
    const rendered = renderSnippet(snippet.body, values);
    await recordInsert(path, snippet.id);
    process.stdout.write(rendered);
    if (!rendered.endsWith('\n')) process.stdout.write('\n');
    return;
  }

  if (cmd === 'stats') {
    const stats = computeStats(store.snippets);
    console.log(`Snippets: ${stats.totalSnippets}   Total inserts: ${stats.totalInserts}   Unused: ${stats.unusedCount}`);
    if (stats.mostUsed.length > 0) {
      console.log('\nMost used:');
      for (const s of stats.mostUsed) console.log(`  ${s.title}  uses=${s.insertCount}  last=${fmtDate(s.lastUsedAt)}`);
    }
    if (stats.recentlyUsed.length > 0) {
      console.log('\nRecently used:');
      for (const s of stats.recentlyUsed) console.log(`  ${s.title}  last=${fmtDate(s.lastUsedAt)}`);
    }
    if (stats.tagFrequency.size > 0) {
      console.log('\nTags:');
      const sorted = [...stats.tagFrequency.entries()].sort((a, b) => b[1] - a[1]);
      for (const [tag, count] of sorted) console.log(`  ${tag}: ${count}`);
    }
    return;
  }

  console.error(`Unknown command: ${cmd}\n`);
  process.stdout.write(usage());
  process.exit(1);
}

main().catch(err => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
