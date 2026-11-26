import React, { useEffect, useMemo, useState } from 'react';
import {
  searchSnippets, computeStats, allTags, uniquePlaceholders, previewSnippet, renderSnippet,
  type Snippet, type Store,
} from '@snippetshelf/core/browser';
import { loadStore, saveStore, createSnippet, updateSnippet, deleteSnippet, recordInsert, parseTagInput } from './store';

type Tab = 'browse' | 'stats';

export default function App() {
  const [store, setStore] = useState<Store>({ version: 1, snippets: [] });
  const [backend, setBackend] = useState<'shared' | 'local'>('local');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadStore().then(h => {
      if (cancelled) return;
      setStore(h.store);
      setBackend(h.backend);
      setLoaded(true);
    });
    return () => { cancelled = true; };
  }, []);
  const [tab, setTab] = useState<Tab>('browse');
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [folderFilter, setFolderFilter] = useState('');
  const [editing, setEditing] = useState<Snippet | null>(null);
  const [creating, setCreating] = useState(false);
  const [insertTarget, setInsertTarget] = useState<Snippet | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!loaded) return;
    saveStore(store, backend);
  }, [store, backend, loaded]);

  const folders = useMemo(() => [...new Set(store.snippets.map(s => s.folder).filter(Boolean))].sort(), [store]);
  const tags = useMemo(() => allTags(store.snippets), [store]);

  const visible = useMemo(() => {
    let list = store.snippets;
    if (folderFilter) list = list.filter(s => s.folder === folderFilter);
    if (tagFilter) list = list.filter(s => s.tags.includes(tagFilter));
    const results = searchSnippets(list, query);
    return results.map(r => r.snippet);
  }, [store, query, tagFilter, folderFilter]);

  const stats = useMemo(() => computeStats(store.snippets), [store]);

  const addSnippet = (input: { title: string; body: string; tags: string[]; folder: string }) => {
    const s = createSnippet(input);
    setStore(prev => ({ ...prev, snippets: [s, ...prev.snippets] }));
    setCreating(false);
  };

  const saveEdit = (id: string, patch: Partial<Pick<Snippet, 'title' | 'body' | 'tags' | 'folder'>>) => {
    setStore(prev => updateSnippet(prev, id, patch));
    setEditing(null);
  };

  const doInsert = (s: Snippet, values: Record<string, string>) => {
    const rendered = renderSnippet(s.body, values);
    navigator.clipboard?.writeText(rendered).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
    setStore(prev => recordInsert(prev, s.id));
    setInsertTarget(null);
  };

  if (!loaded) return <div className="app"><p className="muted">Loading…</p></div>;

  return (
    <div className="app">
      <header>
        <h1>SnippetShelf</h1>
        {loaded && <span className={`backend-badge ${backend}`} title={backend === 'shared' ? 'Shared JSON store (~/.snippetshelf/store.json)' : 'Browser localStorage fallback'}>{backend === 'shared' ? 'shared store' : 'local only'}</span>}
        <nav>
          <button className={tab === 'browse' ? 'active' : ''} onClick={() => setTab('browse')}>Browse</button>
          <button className={tab === 'stats' ? 'active' : ''} onClick={() => setTab('stats')}>Stats</button>
        </nav>
        <button className="primary" onClick={() => { setCreating(true); setEditing(null); }}>+ New snippet</button>
      </header>

      {tab === 'browse' ? (
        <>
          <div className="toolbar">
            <input
              className="search"
              placeholder="Search snippets…"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
            <select value={tagFilter} onChange={e => setTagFilter(e.target.value)}>
              <option value="">All tags</option>
              {tags.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={folderFilter} onChange={e => setFolderFilter(e.target.value)}>
              <option value="">All folders</option>
              {folders.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>

          {copied && <div className="toast">Copied to clipboard</div>}

          <ul className="snippet-list">
            {visible.map(s => (
              <li key={s.id} className="snippet-card">
                <div className="snippet-head">
                  <strong>{s.title}</strong>
                  <span className="meta">{s.insertCount} insert{s.insertCount === 1 ? '' : 's'}{s.lastUsedAt ? ` · last used ${new Date(s.lastUsedAt).toLocaleDateString()}` : ''}</span>
                </div>
                <pre>{previewSnippet(s.body)}</pre>
                <div className="tags">
                  {s.folder && <span className="tag folder">{s.folder}</span>}
                  {s.tags.map(t => <span key={t} className="tag">{t}</span>)}
                </div>
                <div className="actions">
                  <button onClick={() => setInsertTarget(s)}>Insert</button>
                  <button onClick={() => { setEditing(s); setCreating(false); }}>Edit</button>
                  <button className="danger" onClick={() => setStore(prev => deleteSnippet(prev, s.id))}>Delete</button>
                </div>
              </li>
            ))}
            {visible.length === 0 && <li className="empty">No snippets yet. Create one to get started.</li>}
          </ul>
        </>
      ) : (
        <StatsView stats={stats} />
      )}

      {creating && (
        <SnippetForm
          title="New snippet"
          onSubmit={addSnippet}
          onCancel={() => setCreating(false)}
        />
      )}
      {editing && (
        <SnippetForm
          title="Edit snippet"
          initial={editing}
          onSubmit={patch => saveEdit(editing.id, patch)}
          onCancel={() => setEditing(null)}
        />
      )}
      {insertTarget && (
        <InsertModal snippet={insertTarget} onSubmit={values => doInsert(insertTarget, values)} onCancel={() => setInsertTarget(null)} />
      )}
    </div>
  );
}

function StatsView({ stats }: { stats: ReturnType<typeof computeStats> }) {
  return (
    <div className="stats">
      <div className="stat-grid">
        <div className="stat-card"><div className="stat-num">{stats.totalSnippets}</div><div className="stat-label">Snippets</div></div>
        <div className="stat-card"><div className="stat-num">{stats.totalInserts}</div><div className="stat-label">Total inserts</div></div>
        <div className="stat-card"><div className="stat-num">{stats.unusedCount}</div><div className="stat-label">Unused</div></div>
        <div className="stat-card"><div className="stat-num">{stats.tagFrequency.size}</div><div className="stat-label">Tags</div></div>
      </div>
      <div className="stat-cols">
        <section>
          <h2>Most used</h2>
          <ol>{stats.mostUsed.map(s => <li key={s.id}><span>{s.title}</span><b>{s.insertCount}</b></li>)}</ol>
          {stats.mostUsed.length === 0 && <p className="muted">No inserts yet.</p>}
        </section>
        <section>
          <h2>Recently used</h2>
          <ol>{stats.recentlyUsed.map(s => <li key={s.id}><span>{s.title}</span><b>{s.lastUsedAt ? new Date(s.lastUsedAt).toLocaleDateString() : ''}</b></li>)}</ol>
          {stats.recentlyUsed.length === 0 && <p className="muted">Nothing used yet.</p>}
        </section>
      </div>
      <section>
        <h2>Tag frequency</h2>
        <div className="tag-freq">
          {[...stats.tagFrequency.entries()].sort((a, b) => b[1] - a[1]).map(([t, n]) => (
            <span key={t} className="tag">{t} <b>{n}</b></span>
          ))}
          {stats.tagFrequency.size === 0 && <p className="muted">No tags yet.</p>}
        </div>
      </section>
    </div>
  );
}

function SnippetForm({ title, initial, onSubmit, onCancel }: {
  title: string;
  initial?: Snippet;
  onSubmit: (input: { title: string; body: string; tags: string[]; folder: string }) => void;
  onCancel: () => void;
}) {
  const [t, setT] = useState(initial?.title ?? '');
  const [b, setB] = useState(initial?.body ?? '');
  const [tags, setTags] = useState(initial?.tags.join(', ') ?? '');
  const [folder, setFolder] = useState(initial?.folder ?? '');
  const valid = t.trim().length > 0 && b.trim().length > 0;
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>{title}</h2>
        <label>Title<input value={t} onChange={e => setT(e.target.value)} autoFocus /></label>
        <label>Body<textarea rows={8} value={b} onChange={e => setB(e.target.value)} placeholder="Use <name> and <name=default> placeholders" /></label>
        <label>Tags (comma separated)<input value={tags} onChange={e => setTags(e.target.value)} /></label>
        <label>Folder<input value={folder} onChange={e => setFolder(e.target.value)} /></label>
        <div className="modal-actions">
          <button className="primary" disabled={!valid} onClick={() => onSubmit({ title: t, body: b, tags: parseTagInput(tags), folder })}>Save</button>
          <button onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

function InsertModal({ snippet, onSubmit, onCancel }: {
  snippet: Snippet;
  onSubmit: (values: Record<string, string>) => void;
  onCancel: () => void;
}) {
  const placeholders = useMemo(() => uniquePlaceholders(snippet.body), [snippet.body]);
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {};
    for (const p of placeholders) v[p.name] = p.defaultValue ?? '';
    return v;
  });
  const [error, setError] = useState('');
  const submit = () => {
    try {
      renderSnippet(snippet.body, values);
      onSubmit(values);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid values');
    }
  };
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>Insert: {snippet.title}</h2>
        {placeholders.length === 0 && <p className="muted">No placeholders — will copy as-is.</p>}
        {placeholders.map(p => (
          <label key={p.name}>
            {p.name}{p.defaultValue === null && <span className="req"> required</span>}
            <input value={values[p.name] ?? ''} onChange={e => setValues(v => ({ ...v, [p.name]: e.target.value }))} />
          </label>
        ))}
        {error && <p className="error">{error}</p>}
        <div className="modal-actions">
          <button className="primary" onClick={submit}>Copy to clipboard</button>
          <button onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
