import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileMusic,
  Loader2,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildExternalSearchLinks,
  downloadAndImportOnlineScore,
  fetchOnlineCatalog,
  isLikelyCopyrightedQuery,
  searchOnlineItems,
  type OnlineScoreItem,
} from '../services/onlineLibrary';
import { saveImportedScore } from '../services/scoreStorage';
import type { CatalogEntry, ExternalSource } from '../types/music';
import { convertMidiBufferToMusicXml } from '../utils/midiToMusicXml';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  externalSources: ExternalSource[];
  importedIds: Set<string>;
  onImported: (entry: CatalogEntry) => void;
}

const QUICK_CHIPS = [
  'Easy',
  'Happy Birthday',
  'Canon',
  'Fur Elise',
  'Gymnopedie',
  'Greensleeves',
  'River Flows in You',
];

export function ImportModal({ open, onClose, externalSources, importedIds, onImported }: ImportModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<'search' | 'upload'>('search');
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Online search state
  const [searchQuery, setSearchQuery] = useState('');
  const [onlineItems, setOnlineItems] = useState<OnlineScoreItem[]>([]);
  const [loadingOnline, setLoadingOnline] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const fetchedOnlineRef = useRef(false);

  // Clear stale error when reopening or switching tabs
  useEffect(() => {
    if (open) setError(null);
  }, [open, tab]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || tab !== 'search') return;
    if (fetchedOnlineRef.current && retryCount === 0) return;
    let cancelled = false;
    setLoadingOnline(true);
    setOnlineError(null);
    fetchOnlineCatalog(retryCount > 0)
      .then((items) => {
        if (!cancelled) {
          fetchedOnlineRef.current = true;
          setOnlineItems(items);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setOnlineError(err instanceof Error ? err.message : 'No se pudo cargar el catálogo online.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingOnline(false);
      });
    return () => {
      cancelled = true;
      setLoadingOnline(false);
    };
  }, [open, tab, retryCount]);

  const results = useMemo(() => searchOnlineItems(onlineItems, searchQuery), [onlineItems, searchQuery]);
  const copyrightHint = useMemo(() => isLikelyCopyrightedQuery(searchQuery), [searchQuery]);
  const externalLinks = useMemo(() => buildExternalSearchLinks(searchQuery), [searchQuery]);

  if (!open) return null;

  const handleDownloadOnline = async (item: OnlineScoreItem) => {
    setError(null);
    setDownloadingId(item.id);
    try {
      const entry = await downloadAndImportOnlineScore(item);
      onImported(entry);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo descargar la partitura.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleFile = async (file: File) => {
    setError(null);
    setBusy(true);
    try {
      const lower = file.name.toLowerCase();
      const baseTitle = file.name
        .replace(/\.(musicxml|xml|mxl|mid|midi)$/i, '')
        .replace(/[_-]+/g, ' ')
        .trim();
      const id = `import-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      if (lower.endsWith('.mid') || lower.endsWith('.midi')) {
        const buffer = await file.arrayBuffer();
        const converted = convertMidiBufferToMusicXml(buffer, baseTitle);
        const entry: CatalogEntry = {
          id,
          title: converted.title || baseTitle,
          composer: 'Archivo MIDI importado',
          category: 'Importadas',
          difficulty: 2,
          difficultyLabel: 'Importada',
          key: 'Variable',
          timeSignature: converted.timeSignature,
          tempo: converted.tempo,
          description: 'Convertida automáticamente a partitura desde MIDI en tu iPad.',
          file: `idb://${id}`,
          license: 'Archivo del usuario',
          source: 'Importación local',
          tags: ['importada', 'midi'],
          measures: converted.measures,
          noteCount: converted.noteCount,
          rhNoteCount: converted.rhNoteCount,
          lhNoteCount: converted.lhNoteCount,
          minMidi: converted.minMidi,
          maxMidi: converted.maxMidi,
          durationSec: converted.durationSec,
          hands: converted.hands,
          isImported: true,
          importedAt: Date.now(),
        };
        await saveImportedScore({ entry, content: converted.musicXml, format: 'musicxml' });
        onImported(entry);
        onClose();
      } else if (lower.endsWith('.mxl')) {
        const buffer = await file.arrayBuffer();
        const entry: CatalogEntry = {
          id,
          title: baseTitle || 'Partitura MXL',
          composer: 'Importada (MXL)',
          category: 'Importadas',
          difficulty: 2,
          difficultyLabel: 'Importada',
          key: 'Variable',
          timeSignature: '—',
          tempo: 90,
          description: 'Partitura MusicXML comprimida guardada localmente en tu iPad.',
          file: `idb://${id}`,
          license: 'Archivo del usuario',
          source: 'Importación local',
          tags: ['importada', 'mxl'],
          measures: 0,
          noteCount: 0,
          rhNoteCount: 0,
          lhNoteCount: 0,
          minMidi: 48,
          maxMidi: 79,
          durationSec: 60,
          hands: 'both',
          isImported: true,
          importedAt: Date.now(),
        };
        await saveImportedScore({ entry, content: buffer, format: 'mxl' });
        onImported(entry);
        onClose();
      } else if (lower.endsWith('.musicxml') || lower.endsWith('.xml')) {
        const text = await file.text();
        if (!text.includes('<score-partwise') && !text.includes('<score-timewise')) {
          throw new Error('El archivo XML no parece ser una partitura MusicXML válida.');
        }
        const titleMatch = text.match(/<work-title>([^<]+)<\/work-title>/i);
        const composerMatch = text.match(/<creator[^>]*type="composer"[^>]*>([^<]+)<\/creator>/i);
        const hasTwoStaves = /<staves>\s*2\s*<\/staves>/i.test(text);
        const entry: CatalogEntry = {
          id,
          title: titleMatch?.[1]?.trim() || baseTitle || 'Partitura MusicXML',
          composer: composerMatch?.[1]?.trim() || 'Importada (MusicXML)',
          category: 'Importadas',
          difficulty: 2,
          difficultyLabel: 'Importada',
          key: 'Variable',
          timeSignature: '—',
          tempo: 90,
          description: 'Partitura MusicXML guardada localmente en tu iPad.',
          file: `idb://${id}`,
          license: 'Archivo del usuario',
          source: 'Importación local',
          tags: ['importada', 'musicxml'],
          measures: (text.match(/<measure\b/gi) ?? []).length,
          noteCount: (text.match(/<pitch>/gi) ?? []).length,
          rhNoteCount: 0,
          lhNoteCount: 0,
          minMidi: 48,
          maxMidi: 79,
          durationSec: 60,
          hands: hasTwoStaves ? 'both' : 'right',
          isImported: true,
          importedAt: Date.now(),
        };
        await saveImportedScore({ entry, content: text, format: 'musicxml' });
        onImported(entry);
        onClose();
      } else {
        throw new Error('Formato no soportado. Usa .musicxml, .mxl, .xml o .mid.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo importar la partitura.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      style={{
        paddingTop: 'max(1rem, var(--safe-top))',
        paddingBottom: 'max(1rem, var(--safe-bottom))',
        paddingLeft: 'max(1rem, var(--safe-left))',
        paddingRight: 'max(1rem, var(--safe-right))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Buscar o importar partituras gratis"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5 pb-4 sm:px-7">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
              Buscar y añadir canciones
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              Añade partituras gratis en 1 toque o importa cualquier archivo{' '}
              <code className="rounded bg-slate-100 px-1 text-slate-700">.mxl</code>,{' '}
              <code className="rounded bg-slate-100 px-1 text-slate-700">.musicxml</code> o{' '}
              <code className="rounded bg-slate-100 px-1 text-slate-700">.mid</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="flex gap-1.5 border-b border-slate-100 bg-slate-50/80 px-5 py-2.5 sm:px-7">
          <button
            type="button"
            onClick={() => setTab('search')}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all sm:text-sm ${
              tab === 'search'
                ? 'bg-white text-sky-700 shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Search className="h-4 w-4" />
            <span>Buscar online gratis</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('upload')}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all sm:text-sm ${
              tab === 'upload'
                ? 'bg-white text-sky-700 shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="h-4 w-4" />
            <span>Subir archivo</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:px-7 sm:py-5">
          {error && (
            <div className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
              {error}
            </div>
          )}

          {tab === 'search' ? (
            <div className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Escribe una canción (ej. Canon, Fur Elise, River Flows in You)…"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setSearchQuery(chip)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      searchQuery.toLowerCase() === chip.toLowerCase()
                        ? 'bg-sky-500 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {loadingOnline && (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-100 bg-slate-50 py-8 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
                  <span>Buscando en biblioteca online gratuita…</span>
                </div>
              )}

              {onlineError && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">
                  <span>{onlineError}</span>
                  <button
                    type="button"
                    onClick={() => setRetryCount((c) => c + 1)}
                    className="rounded-lg bg-amber-200/80 px-2.5 py-1 font-bold text-amber-900 hover:bg-amber-300"
                  >
                    Reintentar
                  </button>
                </div>
              )}

              {!loadingOnline && results.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>
                      {searchQuery.trim()
                        ? `${results.length} resultado(s) para descarga directa en 1 toque`
                        : `${onlineItems.length} partituras gratis listas para añadir`}
                    </span>
                    <span className="inline-flex items-center gap-1 text-sky-600">
                      <Sparkles className="h-3 w-3" />
                      .mxl
                    </span>
                  </div>
                  <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                    {results.map((item) => {
                      const isAdding = downloadingId === item.id;
                      const isAdded = importedIds.has(`online-saved-${item.id}`);
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3 transition-colors hover:border-sky-300 hover:bg-sky-50/30"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900">{item.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {item.difficultyLabel} · {Math.max(1, Math.round(item.sizeBytes / 1024))} KB · {item.sourceName}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={isAdding || isAdded}
                            onClick={() => void handleDownloadOnline(item)}
                            className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                              isAdded
                                ? 'bg-emerald-500 text-white'
                                : 'bg-sky-500 text-white hover:bg-sky-600 disabled:opacity-60'
                            }`}
                          >
                            {isAdding ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Añadiendo…</span>
                              </>
                            ) : isAdded ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Añadida</span>
                              </>
                            ) : (
                              <>
                                <Download className="h-3.5 w-3.5" />
                                <span>Añadir</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Copyrighted or not-found helper */}
              {!loadingOnline && (results.length === 0 || copyrightHint) && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                  <p className="text-sm font-bold text-amber-900">
                    {copyrightHint
                      ? `"${searchQuery}" tiene derechos de autor`
                      : `No está "${searchQuery}" en el catálogo automático libre`}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-800">
                    Por copyright no podemos descargarla automáticamente dentro de la web pública. Puedes buscarla en 1 toque aquí, descargar su archivo <strong>.mxl</strong>, <strong>.musicxml</strong> o <strong>.mid</strong>, y subirlo en la pestaña <em>Subir archivo</em>:
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {externalLinks.map((lnk) => (
                      <a
                        key={lnk.name}
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group rounded-xl border border-amber-200 bg-white p-3 transition-colors hover:border-sky-400 hover:bg-sky-50/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-sky-700">{lnk.name}</span>
                          <ExternalLink className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-500" />
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-slate-500">{lnk.note}</p>
                      </a>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('upload')}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Ya tengo el archivo (.mxl / .mid)</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const f = e.dataTransfer.files[0];
                  if (f) void handleFile(f);
                }}
                onClick={() => inputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
                  dragging
                    ? 'border-sky-500 bg-sky-50'
                    : 'border-slate-300 bg-slate-50/70 hover:border-sky-400 hover:bg-sky-50/40'
                }`}
              >
                <input
                  ref={inputRef}
                  type="file"
                  accept=".musicxml,.xml,.mxl,.mid,.midi"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFile(f);
                    e.target.value = '';
                  }}
                />
                <div className="mb-3 rounded-2xl bg-sky-100 p-3.5 text-sky-600 shadow-xs">
                  {busy ? <FileMusic className="h-7 w-7 animate-pulse" /> : <Upload className="h-7 w-7" />}
                </div>
                <p className="text-sm font-bold text-slate-900">
                  {busy ? 'Procesando partitura…' : 'Toca aquí o arrastra un archivo de partitura'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Admite `.musicxml`, `.mxl`, `.xml` y `.mid` (conversión automática a pentagrama)
                </p>
              </div>

              <div className="mt-6">
                <h3 className="mb-3 text-sm font-bold text-slate-800">
                  Bibliotecas gratuitas y legales recomendadas
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {externalSources.map((src) => (
                    <a
                      key={src.name}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 transition-all hover:border-sky-300 hover:bg-sky-50/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-sky-700 group-hover:text-sky-600">
                          {src.name}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-500" />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{src.description}</p>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
