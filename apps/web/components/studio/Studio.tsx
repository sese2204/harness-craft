'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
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
  const [view, setView] = useState<'sheet' | 'card'>('sheet');
  const [summonKey, setSummonKey] = useState(0);
  const summoned = useRef(false);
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
  const show = (next: 'sheet' | 'card') => {
    setView(next);
    setSaved(null);
    // The first look at the card is a summon; coming back to it is not.
    if (next !== 'card') return;
    setSummonKey(summoned.current ? 0 : 1);
    summoned.current = true;
  };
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

  const panel = <SettingsPanel settings={settings} groups={groups} onChange={(patch) => change({ ...settings, ...patch })} onReset={() => change(DEFAULT_SETTINGS)} />;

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
          <section className={styles.start} aria-label="시작하기">
            <h2 className={styles.title}>내 캐릭터 만들기</h2>
            <ol className={styles.startSteps}>
              <li>
                <h3><span className={styles.no}>1</span>터미널에서 실행하세요</h3>
                <CopyLine text={COMMAND} label="명령" />
                <p className={styles.hint}>실행한 폴더에 <code>harness-profile.json</code> 파일이 생깁니다.</p>
              </li>
              <li>
                <h3><span className={styles.no}>2</span>생긴 파일을 여기에 놓으세요</h3>
                <label htmlFor={fileId} className={styles.drop}>
                  <span className={styles.fileButton}>파일 고르기</span>
                  <span>또는 끌어다 놓기</span>
                </label>
                <p className={styles.privacy}>기록은 브라우저 밖으로 나가지 않습니다</p>
              </li>
            </ol>
            <details className={styles.alternative}>
              <summary>맥이라면 파일 없이 붙여 넣기</summary>
              <CopyLine text={COPY_COMMAND} label="맥용 명령" />
              <p className={styles.hint}>실행하면 기록이 복사됩니다. 이 화면에서 ⌘V 를 누르세요.</p>
            </details>
          </section>
          <section className={styles.sample} aria-label="예시">
            <p className={styles.sampleTitle}><span className={styles.badge}>예시</span> 이런 캐릭터 시트가 나옵니다</p>
            <CharacterSheet model={model} scanlines={false} share={null} />
          </section>
        </>
      ) : (
        <>
          <div className={styles.head}>
            <div>
              {view === 'card' && <button type="button" className={styles.linkButton} onClick={() => show('sheet')}>◂ 전체 시트로</button>}
              <h2 ref={titleRef} tabIndex={-1} className={styles.title}>{view === 'sheet' ? '내 캐릭터 시트' : 'GitHub 프로필 카드'}</h2>
            </div>
            <p className={styles.source}>
              {loaded.name} · <label htmlFor={fileId} className={styles.fileLink}>다른 기록 열기</label>
            </p>
          </div>

          {view === 'sheet' ? (
            <>
              <div className={styles.actions}>
                <button type="button" className={styles.primary} disabled={busy} onClick={() => void save(sheetHtml, 'harness-sheet.html')}>시트 저장하기</button>
                <button type="button" className={styles.secondary} onClick={() => show('card')}>GitHub 프로필 카드 소환하기 ▸</button>
              </div>
              {savedNote}
              <details className={styles.settings}>
                <summary>
                  이름·공개 설정 <span>@{model.handle} · {hidden.length > 0 ? `${hidden.length}개 숨김` : '숨긴 이름 없음'} · MCP 이름 {mcpNames ? '보임' : '가림'}</span>
                </summary>
                {panel}
              </details>
              <CharacterSheet model={model} scanlines={false} share={null} />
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
                    <li>내 아이디와 이름이 같은 저장소의 README.md 옆에 파일을 올립니다.</li>
                    <li>README.md 에 이 줄을 넣습니다.</li>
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
