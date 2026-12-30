'use client';

import { useCallback, useEffect, useId, useMemo, useState, type ChangeEvent, type DragEvent } from 'react';
import { DEFAULT_VISIBILITY, parseProfile, toSheet, type HarnessProfile, type ParseResult } from '@harness-craft/sheet';
import { CharacterSheet } from '@harness-craft/sheet-ui';
import { readmeLine, validateShareName } from 'harness-craft/src/shareFormat.ts';

import sampleJson from '@/data/sample-profile.json';
import { cardPng, cardSvg, download, sheetHtml } from '@/lib/exports';
import { DEFAULT_SETTINGS, buildPublication, hideGroups, type Publication, type PublishSettings } from '@/lib/publication';
import { loadSettings, storeSettings } from '@/lib/savedSettings';
import { parseProfileText, readProfileFile } from '@/lib/readProfile';

import { StarLink } from '@/components/site/StarLink';

import { CardStage } from './CardStage';
import { SettingsPanel } from './SettingsPanel';
import styles from './studio.module.css';

function loadSample(): HarnessProfile {
  const result = parseProfile(sampleJson);
  if (!result.ok) throw new Error(`샘플 프로필이 스키마와 맞지 않습니다: ${result.errors.join(', ')}`);
  return result.profile;
}

const SAMPLE_PROFILE = loadSample();
const COMMAND = 'npx harness-craft';
const COPY_COMMAND = 'npx harness-craft --json | pbcopy';
const README_LINE = readmeLine('harness-card.svg');

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

interface Loaded {
  profile: HarnessProfile;
  /** null while the sample is shown. */
  name: string | null;
}

function CopyLine({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failed');
    }
  };
  return (
    <div className={styles.copyLine}>
      <code>{text}</code>
      <button type="button" className={styles.smallButton} onClick={() => void copy()} aria-label={`${label} 복사`}>
        {state === 'copied' ? '복사됨' : state === 'failed' ? '직접 복사하세요' : '복사'}
      </button>
    </div>
  );
}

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
  const [loaded, setLoaded] = useState<Loaded>({ profile: SAMPLE_PROFILE, name: null });
  const [settings, setSettings] = useState<PublishSettings>(DEFAULT_SETTINGS);
  const [view, setView] = useState<'card' | 'sheet'>('card');
  const [summonKey, setSummonKey] = useState(0);
  const [loadErrors, setLoadErrors] = useState<string[] | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<'카드' | '시트' | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const checkedName = validateShareName(settings.handle);
  const handle = checkedName.ok ? checkedName.name : DEFAULT_SETTINGS.handle;
  const { hidden, featured, mcpNames, plan } = settings;
  const publication = useMemo(() => buildPublication(loaded.profile, { handle, hidden, featured, mcpNames, plan }), [loaded.profile, handle, hidden, featured, mcpNames, plan]);
  const model = useMemo(() => toSheet(publication.profile, { ...DEFAULT_VISIBILITY, handle, featured: publication.featured }), [publication, handle]);
  const groups = useMemo(() => hideGroups(loaded.profile), [loaded.profile]);
  const cardUrl = useCardUrl(publication, setExportError);

  const accept = useCallback((result: ParseResult, name: string) => {
    if (!result.ok) {
      setLoadErrors(result.errors);
      return;
    }
    setLoaded({ profile: result.profile, name });
    // What was hidden last time stays hidden; showing MCP names has to be chosen again.
    setSettings(loadSettings());
    setLoadErrors(null);
    setView('card');
    setSummonKey((k) => k + 1);
  }, []);

  const openFile = async (file: File) => {
    try {
      accept(await readProfileFile(file), file.name);
    } catch (error: unknown) {
      setLoadErrors([messageOf(error, '파일을 읽지 못했습니다.')]);
    }
  };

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
          <StarLink label="옛다, 별" />
        </>
      )}
    </div>
  );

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
      <section className={styles.loader} aria-label="기록 불러오기">
        <div className={styles.loaderMain}>
          <label htmlFor={fileId} className={styles.fileButton}>파일 열기</label>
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
          <p className={styles.status} aria-live="polite">
            {loaded.name ? (
              <>
                <strong>{loaded.name}</strong>{' '}
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => {
                    setLoaded({ profile: SAMPLE_PROFILE, name: null });
                    setSettings(DEFAULT_SETTINGS);
                    setSummonKey(0);
                  }}
                >
                  샘플로 되돌리기
                </button>
              </>
            ) : (
              <>
                <span className={styles.badge}>샘플</span> 내 기록을 열거나, 끌어다 놓거나, 붙여 넣으세요
              </>
            )}
          </p>
          <p className={styles.privacy}>기록은 브라우저 밖으로 나가지 않습니다</p>
        </div>
        {!loaded.name && (
          <div className={styles.howto}>
            <div>
              <p>터미널에서 실행하면 <code>harness-profile.json</code> 이 생깁니다</p>
              <CopyLine text={COMMAND} label="명령" />
            </div>
            <div>
              <p>맥에서는 파일 없이 복사한 뒤 여기서 ⌘V</p>
              <CopyLine text={COPY_COMMAND} label="맥용 명령" />
            </div>
          </div>
        )}
      </section>

      {loadErrors && (
        <div role="alert" className={styles.error}>
          <p>이 기록으로는 카드를 그릴 수 없습니다. <code>{COMMAND}</code> 가 만든 파일인지 확인해 주세요.</p>
          <ul>{loadErrors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}
      {exportError && <div role="alert" className={styles.error}><p>{exportError}</p></div>}

      <div className={styles.views} role="group" aria-label="보기">
        <button type="button" aria-pressed={view === 'card'} onClick={() => setView('card')}>프로필 카드</button>
        <button type="button" aria-pressed={view === 'sheet'} onClick={() => setView('sheet')}>전체 시트</button>
      </div>

      <div className={styles.layout} data-view={view}>
        <div className={styles.preview}>
          {view === 'card' ? (
            <>
              <CardStage src={cardUrl} alt={`@${model.handle} 카드, 레벨 ${model.level.level}`} rank={model.hero.rank} summonKey={summonKey} />
              <div className={styles.actions}>
                <button type="button" className={styles.primary} disabled={busy} onClick={() => void save(cardSvg, 'harness-card.svg')}>움직이는 SVG 받기</button>
                <button type="button" className={styles.secondary} disabled={busy} onClick={() => void save(cardPng, 'harness-card.png')}>PNG 받기</button>
                <button type="button" className={styles.secondary} onClick={() => setSummonKey((k) => k + 1)}>소환 다시 보기</button>
              </div>
              {savedNote}
              <div className={styles.readme}>
                <h2>GitHub 프로필에 걸기</h2>
                <ol>
                  <li>움직이는 SVG 를 받습니다.</li>
                  <li>내 아이디와 이름이 같은 저장소의 README.md 옆에 파일을 올립니다.</li>
                  <li>README.md 에 이 줄을 넣습니다.</li>
                </ol>
                <CopyLine text={README_LINE} label="README 줄" />
              </div>
            </>
          ) : (
            <>
              <div className={styles.actions}>
                <button type="button" className={styles.primary} disabled={busy} onClick={() => void save(sheetHtml, 'harness-sheet.html')}>시트 HTML 받기</button>
                <span className={styles.hint}>혼자 열리는 파일 한 장입니다. 그대로 보내면 됩니다.</span>
              </div>
              {savedNote}
              <CharacterSheet model={model} scanlines={false} share={null} />
            </>
          )}
        </div>
        <SettingsPanel settings={settings} groups={groups} onChange={(patch) => change({ ...settings, ...patch })} onReset={() => change(DEFAULT_SETTINGS)} />
      </div>

      <details className={styles.raw}>
        <summary>파일에 담기는 내용 그대로 보기</summary>
        <pre tabIndex={0}>{JSON.stringify(publication, null, 2)}</pre>
      </details>
    </div>
  );
}
