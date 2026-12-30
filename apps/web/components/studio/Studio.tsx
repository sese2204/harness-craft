'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { DEFAULT_VISIBILITY, nextQuests, parseProfile, toSheet, type HarnessProfile, type ParseResult } from '@harness-craft/sheet';
import { CharacterSheet } from '@harness-craft/sheet-ui';
import { OPEN_HASH, readmeLine, validateShareName } from 'harness-craft/src/shareFormat.ts';

import sampleJson from '@/data/sample-profile.json';
import { cardPng, cardSvg, download, sheetHtml } from '@/lib/exports';
import { DEFAULT_SETTINGS, buildPublication, hideGroups, type Publication, type PublishSettings } from '@/lib/publication';
import { profileRepo } from '@/lib/github';
import { readOpenLink } from '@/lib/openLink';
import { loadSettings, storeSettings } from '@/lib/savedSettings';
import { parseProfileText, readProfileFile } from '@/lib/readProfile';

import { StarLink } from '@/components/site/StarLink';

import { CardStage } from './CardStage';
import { CopyLine } from './CopyLine';
import { NamePrompt } from './NamePrompt';
import { SettingsPanel } from './SettingsPanel';
import { COMMAND, StartPanel } from './StartPanel';
import styles from './studio.module.css';

function loadSample(): HarnessProfile {
  const result = parseProfile(sampleJson);
  if (!result.ok) throw new Error(`샘플 프로필이 스키마와 맞지 않습니다: ${result.errors.join(', ')}`);
  return result.profile;
}

const SAMPLE_PROFILE = loadSample();
const README_LINE = readmeLine('harness-card.svg');

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

interface Loaded {
  profile: HarnessProfile;
  /** null while the sample is shown. */
  name: string | null;
  /** Opened from the CLI's link, which has no MCP names to show. */
  fromLink: boolean;
}

const SAMPLE: Loaded = { profile: SAMPLE_PROFILE, name: null, fromLink: false };
/** The open record outlives this page within the site: going to the landing page and back does not lose it. */
let kept: Loaded = SAMPLE;

type View = 'sheet' | 'card';

/** Object URL of the card for the current publication, kept from the last one until the next is ready. */
function useCardUrl(publication: Publication, onError: (message: string) => void): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    cardSvg(publication).then(
      (blob) => !cancelled && setUrl(URL.createObjectURL(blob)),
      (error: unknown) => !cancelled && onError(messageOf(error, '카드를 그리지 못했습니다.')),
    );
    return () => {
      cancelled = true;
    };
  }, [publication, onError]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return url;
}

export function Studio() {
  const fileId = useId();
  const [loaded, setLoaded] = useState<Loaded>(() => kept);
  const [settings, setSettings] = useState<PublishSettings>(() => (kept.name ? loadSettings() : DEFAULT_SETTINGS));
  const [view, setView] = useState<View>('sheet');
  const [summonKey, setSummonKey] = useState(0);
  const summoned = useRef(false);
  const [loadErrors, setLoadErrors] = useState<string[] | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<'카드' | '시트' | null>(null);
  const [askName, setAskName] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const checkedName = validateShareName(settings.handle);
  const handle = checkedName.ok ? checkedName.name : DEFAULT_SETTINGS.handle;
  const { hidden, featured, mcpNames, plan } = settings;
  const publication = useMemo(() => buildPublication(loaded.profile, { handle, hidden, featured, mcpNames, plan }), [loaded.profile, handle, hidden, featured, mcpNames, plan]);
  const model = useMemo(() => toSheet(publication.profile, { ...DEFAULT_VISIBILITY, handle, featured: publication.featured }), [publication, handle]);
  const groups = useMemo(() => hideGroups(loaded.profile), [loaded.profile]);
  const cardUrl = useCardUrl(publication, setExportError);

  const accept = useCallback((result: ParseResult, name: string, link: { name: string | null; featured: string[] } | null = null) => {
    if (!result.ok) {
      setLoadErrors(result.errors);
      return;
    }
    kept = { profile: result.profile, name, fromLink: link !== null };
    setLoaded(kept);
    // What was hidden last time stays hidden; showing MCP names has to be chosen again.
    const before = loadSettings();
    const next = {
      ...before,
      ...(link?.name ? { handle: link.name } : {}),
      ...(link && link.featured.length > 0 ? { featured: link.featured } : {}),
    };
    setSettings(next);
    setAskName(next.handle === DEFAULT_SETTINGS.handle);
    setLoadErrors(null);
    // A card opened before is another character's: its place in the history becomes this sheet.
    if (window.history.state?.view) window.history.replaceState({ view: 'sheet' }, '');
    setView('sheet');
    summoned.current = false;
    setSaved(null);
  }, []);

  const openFile = async (file: File) => {
    try {
      accept(await readProfileFile(file), file.name);
    } catch (error: unknown) {
      setLoadErrors([messageOf(error, '파일을 읽지 못했습니다.')]);
    }
  };

  useEffect(() => {
    const { hash, pathname, search } = window.location;
    void readOpenLink(hash).then((link) => {
      if (link) accept(link.result, '터미널에서 가져온 기록', link);
    });
    // Out of the address bar, so a copied address does not carry the record along.
    // The state stays: the router keeps its own there, and reloads the page on Back or Forward when it is gone.
    if (hash) window.history.replaceState(window.history.state, '', pathname + search);
    // A link put into a tab that is already here only changes the hash, so load the page again to read it.
    const onHash = () => {
      if (window.location.hash.startsWith(OPEN_HASH)) window.location.reload();
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [accept]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const text = e.clipboardData?.getData('text/plain') ?? '';
      // Ignore everyday clipboard text; only something meant as a profile gets a result or an error.
      if (text.trimStart().startsWith('{')) accept(parseProfileText(text), '붙여 넣은 기록');
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [accept]);

  const change = (next: PublishSettings) => {
    setSettings(next);
    // Playing with the sample must not overwrite the choices for the real file.
    if (loaded.name) storeSettings(next);
  };

  const titleRef = useRef<HTMLHeadingElement>(null);
  const enter = useCallback((next: View) => {
    setView(next);
    setSaved(null);
    // The first look at the card is a summon; coming back to it is not.
    if (next !== 'card') return;
    setSummonKey(summoned.current ? 0 : 1);
    summoned.current = true;
  }, []);
  // The card is a step forward in the browser's history, so Back returns to the sheet instead of leaving the page.
  const openCard = () => {
    window.history.pushState({ view: 'card' }, '');
    enter('card');
  };
  useEffect(() => {
    const onPop = (e: PopStateEvent) => enter((e.state as { view?: unknown } | null)?.view === 'card' ? 'card' : 'sheet');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [enter]);
  useEffect(() => {
    // The page changes as if it were a new one, so start it at its title. Not on arrival, when nothing was pressed yet.
    if (!loaded.name) return;
    titleRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [view, loaded]);

  const save = async (make: (p: Publication) => Promise<Blob>, fileName: string) => {
    setBusy(true);
    setExportError(null);
    try {
      download(await make(publication), fileName);
      setSaved(fileName.endsWith('.html') ? '시트' : '카드');
    } catch (error: unknown) {
      setExportError(messageOf(error, '파일을 만들지 못했습니다.'));
    } finally {
      setBusy(false);
    }
  };

  const drop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void openFile(file);
  };

  const savedNote = (
    <div role="status" className={saved ? styles.saved : 'visually-hidden'}>
      {saved && (
        <>
          <p>{saved} 획득! 지나가던 모험가님, 별 하나만 던져주세요</p>
          <StarLink label="옜다, 별" />
        </>
      )}
    </div>
  );

  const nothingFound = !loaded.profile.claudeCode && !loaded.profile.codex && !loaded.profile.pi;
  const repo = profileRepo(handle, DEFAULT_SETTINGS.handle);
  const panelId = `${fileId}-settings`;
  const panel = <SettingsPanel settings={settings} groups={groups} mcpLocked={loaded.fromLink} onChange={(patch) => change({ ...settings, ...patch })} onReset={() => change(DEFAULT_SETTINGS)} />;

  return (
    <div
      className={styles.studio}
      data-dragging={isDragging}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDragging(false);
      }}
      onDrop={drop}
    >
      <input
        id={fileId}
        type="file"
        accept=".json,application/json"
        className="visually-hidden"
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const file = e.target.files?.[0];
          if (file) void openFile(file);
          e.target.value = '';
        }}
      />

      {loadErrors && (
        <div role="alert" className={styles.error}>
          <p>이 기록으로는 캐릭터를 만들 수 없습니다. <code>{COMMAND}</code> 가 만든 파일인지 확인해 주세요.</p>
          <ul>{loadErrors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}
      {exportError && <div role="alert" className={styles.error}><p>{exportError}</p></div>}

      {!loaded.name ? (
        <>
          <StartPanel fileId={fileId} />
          <section className={styles.sample} aria-label="예시">
            <p className={styles.sampleTitle}><span className={styles.badge}>예시</span> 이런 캐릭터 시트가 나옵니다</p>
            <CharacterSheet model={model} scanlines={false} share={null} />
          </section>
        </>
      ) : (
        <>
          <div className={styles.head}>
            <div>
              {view === 'card' && <button type="button" className={styles.linkButton} onClick={() => window.history.back()}>◂ 전체 시트로</button>}
              <h2 ref={titleRef} tabIndex={-1} className={styles.title}>{view === 'sheet' ? '내 캐릭터 시트' : 'GitHub 프로필 카드'}</h2>
            </div>
            <p className={styles.source}>
              {loaded.name} · <label htmlFor={fileId} className={styles.fileLink}>다른 기록 열기</label>
            </p>
          </div>

          {nothingFound && (
            <div role="alert" className={styles.error}>
              <p>이 기록에는 Claude Code·Codex·Pi 가 없어 빈 캐릭터가 나왔습니다. 하나라도 쓴 컴퓨터에서 <code>{COMMAND}</code> 를 다시 실행해 주세요.</p>
            </div>
          )}
          {askName && !nothingFound && (
            <NamePrompt
              onName={(name) => {
                change({ ...settings, handle: name });
                setAskName(false);
              }}
              onSkip={() => setAskName(false)}
            />
          )}

          {view === 'sheet' ? (
            <>
              <div className={styles.actions}>
                <button type="button" className={styles.primary} disabled={busy} onClick={() => void save(sheetHtml, 'harness-sheet.html')}>시트 저장하기</button>
                <button type="button" className={styles.secondary} onClick={openCard}>GitHub 프로필 카드 소환하기 ▸</button>
              </div>
              {savedNote}
              <button type="button" className={styles.settingsToggle} aria-expanded={settingsOpen} aria-controls={panelId} onClick={() => setSettingsOpen((o) => !o)}>
                <span aria-hidden="true">{settingsOpen ? '▾' : '▸'}</span> 이름·공개 설정{' '}
                <small>@{model.handle} · {hidden.length > 0 ? `${hidden.length}개 숨김` : '숨긴 이름 없음'} · MCP 이름 {mcpNames ? '보임' : '가림'}</small>
              </button>
              <div className={styles.sheetLayout} data-open={settingsOpen}>
                <div id={panelId} className={styles.sidePanel} hidden={!settingsOpen}>{panel}</div>
                <CharacterSheet model={model} scanlines={false} share={null} quests={nextQuests(model)} />
              </div>
            </>
          ) : (
            <div className={styles.layout}>
              <div className={styles.preview}>
                <CardStage src={cardUrl} alt={`@${model.handle} 카드, 레벨 ${model.level.level}`} rank={model.hero.rank} summonKey={summonKey} />
                <div className={styles.actions}>
                  <button type="button" className={styles.primary} disabled={busy} onClick={() => void save(cardSvg, 'harness-card.svg')}>카드 저장하기</button>
                  <button type="button" className={styles.linkButton} disabled={busy} onClick={() => void save(cardPng, 'harness-card.png')}>멈춘 그림(PNG)으로 저장</button>
                  <button type="button" className={styles.linkButton} onClick={() => setSummonKey((k) => k + 1)}>다시 소환</button>
                </div>
                {savedNote}
                <div className={styles.readme}>
                  <h3>GitHub 프로필에 거는 법</h3>
                  <ol>
                    <li>위에서 카드를 저장합니다.</li>
                    {repo ? (
                      <>
                        <li>
                          <a href={repo.upload} target="_blank" rel="noopener">{handle}/{handle} 저장소에 올리기 ▸</a>{' '}
                          <small>(없다면 <a href={repo.create} target="_blank" rel="noopener">먼저 만들기</a>. 공개 저장소로, README 를 넣어서)</small>
                        </li>
                        <li><a href={repo.readme} target="_blank" rel="noopener">README.md 고치기 ▸</a> 에서 이 줄을 넣습니다.</li>
                      </>
                    ) : (
                      <>
                        <li>내 아이디와 이름이 같은 저장소의 README.md 옆에 파일을 올립니다. <small>(이름에 GitHub 아이디를 적으면 바로 가는 링크가 나옵니다)</small></li>
                        <li>README.md 에 이 줄을 넣습니다.</li>
                      </>
                    )}
                  </ol>
                  <CopyLine text={README_LINE} label="README 줄" />
                </div>
              </div>
              {panel}
            </div>
          )}

          <details className={styles.raw}>
            <summary>파일에 담기는 내용 그대로 보기</summary>
            <pre tabIndex={0}>{JSON.stringify(publication, null, 2)}</pre>
          </details>
        </>
      )}
    </div>
  );
}
