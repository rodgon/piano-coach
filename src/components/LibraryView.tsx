import {
  Award,
  Bluetooth,
  CheckCircle2,
  Clock,
  Heart,
  Mic,
  Music,
  Music2,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { memo, useEffect, useMemo, useState } from 'react';
import type { CatalogEntry, ConnectionStatus, ScoreProgressRecord } from '../types/music';
import { formatDuration, formatMidiNote } from '../utils/noteNames';

interface LibraryViewProps {
  scores: CatalogEntry[];
  importedScores: CatalogEntry[];
  catalogError: string | null;
  onRetryCatalog: () => void;
  favorites: Set<string>;
  progress: Record<string, ScoreProgressRecord>;
  connection: ConnectionStatus;
  onOpenScore: (entry: CatalogEntry) => void;
  onToggleFavorite: (scoreId: string) => void;
  onDeleteImported: (scoreId: string) => void;
  onOpenConnect: () => void;
  onOpenImport: () => void;
}

const PAGE_SIZE = 24;

const CATEGORIES = ['Todas', 'Ejercicios', 'Populares', 'Clásicas', 'Favoritas', 'Importadas'] as const;
const DIFFICULTIES: Array<{ value: number | 'all'; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 0, label: 'Muy fácil' },
  { value: 1, label: 'Inicial' },
  { value: 2, label: 'Básico' },
];

const CATEGORY_ACCENT: Record<string, { bar: string; iconBg: string; iconText: string; badge: string }> = {
  Ejercicios: {
    bar: 'from-emerald-400 to-teal-400',
    iconBg: 'bg-emerald-50 ring-1 ring-emerald-200/80',
    iconText: 'text-emerald-600',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  Populares: {
    bar: 'from-sky-400 to-cyan-400',
    iconBg: 'bg-sky-50 ring-1 ring-sky-200/80',
    iconText: 'text-sky-600',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  Clásicas: {
    bar: 'from-amber-400 to-orange-400',
    iconBg: 'bg-amber-50 ring-1 ring-amber-200/80',
    iconText: 'text-amber-600',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  Importadas: {
    bar: 'from-violet-400 to-indigo-400',
    iconBg: 'bg-violet-50 ring-1 ring-violet-200/80',
    iconText: 'text-violet-600',
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
  },
};

function DifficultyDots({ level }: { level: number }) {
  const filled = Math.max(1, Math.min(3, level + 1));
  const color = level === 0 ? 'bg-emerald-500' : level === 1 ? 'bg-sky-500' : 'bg-amber-500';
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {[1, 2, 3].map((dot) => (
        <span
          key={dot}
          className={`h-1.5 w-1.5 rounded-full ${dot <= filled ? color : 'bg-slate-200'}`}
        />
      ))}
    </span>
  );
}

export const LibraryView = memo(function LibraryView({
  scores,
  importedScores,
  catalogError,
  onRetryCatalog,
  favorites,
  progress,
  connection,
  onOpenScore,
  onToggleFavorite,
  onDeleteImported,
  onOpenConnect,
  onOpenImport,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Todas');
  const [difficulty, setDifficulty] = useState<number | 'all'>('all');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [query, category, difficulty]);

  const allScores = useMemo(() => [...importedScores, ...scores], [importedScores, scores]);
  const allScoreIds = useMemo(() => new Set(allScores.map((s) => s.id)), [allScores]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Todas: allScores.length, Favoritas: favorites.size, Importadas: importedScores.length };
    for (const s of allScores) {
      if (s.category !== 'Importadas') {
        counts[s.category] = (counts[s.category] ?? 0) + 1;
      }
    }
    return counts;
  }, [allScores, favorites.size, importedScores.length]);

  const completedCount = useMemo(
    () => Object.keys(progress).filter((id) => allScoreIds.has(id)).length,
    [allScoreIds, progress],
  );
  const avgAccuracy = useMemo(() => {
    const vals = Object.values(progress).map((p) => p.bestAccuracy);
    if (vals.length === 0) return null;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }, [progress]);

  const suggestedScore = useMemo(() => {
    return allScores.find((s) => !progress[s.id]) ?? allScores[0] ?? null;
  }, [allScores, progress]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allScores.filter((entry) => {
      if (category === 'Favoritas' && !favorites.has(entry.id)) return false;
      if (category === 'Importadas' && !entry.isImported) return false;
      if (
        category !== 'Todas' &&
        category !== 'Favoritas' &&
        category !== 'Importadas' &&
        entry.category !== category
      ) {
        return false;
      }
      if (difficulty !== 'all' && entry.difficulty !== difficulty) return false;
      if (q) {
        const hay = `${entry.title} ${entry.composer} ${entry.key} ${entry.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allScores, category, difficulty, favorites, query]);

  const connBadge = connection.midiConnected
    ? {
        label: `MIDI: ${connection.midiDevices[0] ?? 'FP-10'}`,
        className: 'border-emerald-300 bg-emerald-50 text-emerald-700',
        icon: Bluetooth,
      }
    : connection.micActive
      ? {
          label: 'Micrófono activo',
          className: 'border-emerald-300 bg-emerald-50 text-emerald-700',
          icon: Mic,
        }
      : {
          label: 'Conectar FP-10',
          className: 'border-sky-300 bg-sky-500 text-white shadow-sm shadow-sky-200 hover:bg-sky-600',
          icon: Bluetooth,
        };
  const ConnIcon = connBadge.icon;

  return (
    <div
      className="studio-bg flex min-h-full flex-col"
      style={{
        paddingTop: 'max(0.5rem, var(--safe-top))',
        paddingBottom: 'max(2rem, var(--safe-bottom))',
        paddingLeft: 'max(1rem, var(--safe-left))',
        paddingRight: 'max(1rem, var(--safe-right))',
      }}
    >
      {/* Top Frosted Navigation Bar */}
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 py-2.5">
        <div className="flex items-center gap-3">
          <img
            src="./icons/camy-icon.png"
            alt="Camy Piano"
            className="h-11 w-11 rounded-2xl object-cover shadow-md shadow-sky-900/10 ring-1 ring-white"
          />
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
              Camy Piano
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Tu estudio interactivo · iPad &amp; Roland FP-10
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenImport}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-all hover:border-slate-300 hover:bg-white"
          >
            <Plus className="h-4 w-4 text-sky-500" />
            <span>Buscar / Importar</span>
          </button>
          <button
            type="button"
            onClick={onOpenConnect}
            className={`flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-bold transition-all ${connBadge.className}`}
          >
            <ConnIcon className="h-4 w-4" />
            <span>{connBadge.label}</span>
          </button>
        </div>
      </header>

      {/* Hero Artwork Card */}
      <section className="mx-auto mt-2 w-full max-w-6xl">
        <div className="relative overflow-hidden rounded-3xl border border-white/80 bg-white shadow-[0_14px_40px_rgba(15,23,42,0.08)]">
          <div className="grid items-stretch md:grid-cols-[1.35fr_1fr]">
            {/* Generated Camy Piano illustration */}
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-sky-50 via-white to-emerald-50 md:aspect-auto md:min-h-[210px]">
              <img
                src="./images/camy-piano-hero.jpg"
                alt="Camy Piano — ilustración fresca de piano y notas musicales"
                className="h-full w-full object-cover object-center"
              />
            </div>

            {/* Fresh studio summary & CTA */}
            <div className="flex flex-col justify-between gap-4 bg-white/95 p-5 sm:p-6">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-[11px] font-bold text-sky-700 ring-1 ring-sky-200/80">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Biblioteca gratis · Nivel inicial</span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  Toca cada nota en tu <strong>Roland FP-10</strong> y la partitura te avisará en{' '}
                  <span className="font-bold text-emerald-600">verde</span> cuando aciertes y en{' '}
                  <span className="font-bold text-rose-500">rojo</span> si toca corregir.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-slate-50 px-3 py-2 text-center ring-1 ring-slate-100">
                  <p className="text-lg font-extrabold text-slate-900">{allScores.length}</p>
                  <p className="text-[11px] font-medium text-slate-500">Partituras</p>
                </div>
                <div className="rounded-2xl bg-emerald-50/80 px-3 py-2 text-center ring-1 ring-emerald-100">
                  <p className="text-lg font-extrabold text-emerald-700">{completedCount}</p>
                  <p className="text-[11px] font-medium text-emerald-600">Completadas</p>
                </div>
                <div className="rounded-2xl bg-amber-50/80 px-3 py-2 text-center ring-1 ring-amber-100">
                  <p className="text-lg font-extrabold text-amber-700">
                    {avgAccuracy !== null ? `${avgAccuracy}%` : '—'}
                  </p>
                  <p className="text-[11px] font-medium text-amber-600">Precisión</p>
                </div>
              </div>

              {suggestedScore && (
                <button
                  type="button"
                  onClick={() => onOpenScore(suggestedScore)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-teal-500 px-4 py-3 text-sm font-bold text-white shadow-md shadow-sky-200/80 transition-all hover:from-sky-600 hover:to-teal-600 active:scale-[0.99]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span className="truncate">
                    {completedCount > 0 ? 'Continuar: ' : 'Empezar con: '}
                    {suggestedScore.title}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Search & Filters */}
      <div className="mx-auto mt-5 w-full max-w-6xl space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar canción, compositor o tonalidad…"
              className="w-full rounded-2xl border border-slate-200 bg-white/95 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder-slate-400 shadow-xs outline-none transition-all focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-white/90 p-1 shadow-xs">
            {DIFFICULTIES.map((d) => (
              <button
                key={String(d.value)}
                type="button"
                onClick={() => setDifficulty(d.value)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  difficulty === d.value
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                category === cat
                  ? 'bg-sky-500 text-white shadow-sm shadow-sky-200'
                  : 'border border-slate-200/90 bg-white/85 text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              {cat}
              {(categoryCounts[cat] ?? 0) > 0 ? ` (${categoryCounts[cat]})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Song Grid */}
      <main className="mx-auto mt-4 w-full max-w-6xl flex-1">
        {catalogError && scores.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-rose-200 bg-rose-50/80 px-6 py-12 text-center">
            <p className="font-bold text-rose-800">No se pudo cargar la biblioteca</p>
            <p className="mt-1 text-xs text-rose-700">{catalogError}</p>
            <button
              type="button"
              onClick={onRetryCatalog}
              className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
            >
              Reintentar
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 py-16 text-center">
            <Music className="mb-3 h-10 w-10 text-slate-300" />
            <p className="font-bold text-slate-800">No encontramos partituras con ese filtro</p>
            <p className="mt-1 text-xs text-slate-500">
              Prueba limpiando la búsqueda o importa un archivo `.musicxml`, `.mxl` o `.mid` gratuito.
            </p>
          </div>
        ) : (
          <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, visibleLimit).map((entry) => {
              const isFav = favorites.has(entry.id);
              const rec = progress[entry.id];
              const accent = CATEGORY_ACCENT[entry.category] ?? CATEGORY_ACCENT.Populares;

              return (
                <article
                  key={entry.id}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_4px_18px_rgba(15,23,42,0.05)] transition-all duration-150 hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-[0_12px_28px_rgba(14,165,233,0.14)] active:translate-y-0"
                >
                  {/* Subtle top color ribbon */}
                  <div className={`h-1.5 w-full bg-gradient-to-r ${accent.bar}`} />

                  <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${accent.iconBg} ${accent.iconText}`}>
                            <Music2 className="h-4.5 w-4.5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${accent.badge}`}>
                                {entry.difficultyLabel}
                              </span>
                              <DifficultyDots level={entry.difficulty} />
                            </div>
                          </div>
                        </div>

                        <div className="relative z-10 flex items-center gap-0.5">
                          {entry.isImported && (
                            <button
                              type="button"
                              onClick={() => onDeleteImported(entry.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                              aria-label="Eliminar partitura importada"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(entry.id)}
                            className={`rounded-lg p-1.5 transition-colors ${
                              isFav ? 'text-rose-500' : 'text-slate-300 hover:text-rose-400'
                            }`}
                            aria-label={isFav ? 'Quitar de favoritas' : 'Añadir a favoritas'}
                          >
                            <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenScore(entry)}
                        className="mt-3 block w-full text-left after:absolute after:inset-0 after:content-['']"
                      >
                        <h2 className="text-base font-extrabold tracking-tight text-slate-900 group-hover:text-sky-700">
                          {entry.title}
                        </h2>
                        <p className="text-xs font-semibold text-slate-500">{entry.composer}</p>
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {entry.description}
                        </p>
                      </button>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-500">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold text-slate-700">{entry.key}</span>
                        <span>·</span>
                        <span>{entry.hands === 'both' ? '2 manos' : '1 mano'}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-slate-400" />
                          {formatDuration(entry.durationSec)}
                        </span>
                        <span className="hidden sm:inline">·</span>
                        <span className="hidden text-slate-400 sm:inline">
                          {formatMidiNote(entry.minMidi, 'solfege', true)}–{formatMidiNote(entry.maxMidi, 'solfege', true)}
                        </span>
                      </div>

                      {rec ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700 ring-1 ring-emerald-200">
                          <Award className="h-3 w-3" />
                          {rec.bestAccuracy}%
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-bold text-sky-600 transition-transform group-hover:translate-x-0.5">
                          <CheckCircle2 className="-ml-4 h-3.5 w-3.5 opacity-0 transition-all group-hover:ml-0 group-hover:opacity-100" />
                          Tocar →
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {filtered.length > visibleLimit && (
            <div className="mt-6 flex flex-col items-center gap-2">
              <p className="text-xs font-medium text-slate-500">
                Mostrando {Math.min(visibleLimit, filtered.length)} de {filtered.length} partituras
              </p>
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => v + PAGE_SIZE)}
                className="rounded-2xl border border-slate-200 bg-white px-6 py-2.5 text-sm font-bold text-sky-700 shadow-xs transition-all hover:border-sky-300 hover:bg-sky-50"
              >
                Mostrar más canciones
              </button>
            </div>
          )}
          </>
        )}
      </main>
    </div>
  );
});
