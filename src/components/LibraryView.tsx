import {
  Bluetooth,
  CheckCircle2,
  Clock,
  Heart,
  Mic,
  Music,
  Piano,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CatalogEntry, ConnectionStatus, ScoreProgressRecord } from '../types/music';
import { formatDuration } from '../utils/noteNames';

interface LibraryViewProps {
  scores: CatalogEntry[];
  importedScores: CatalogEntry[];
  favorites: Set<string>;
  progress: Record<string, ScoreProgressRecord>;
  connection: ConnectionStatus;
  onOpenScore: (entry: CatalogEntry) => void;
  onToggleFavorite: (scoreId: string) => void;
  onDeleteImported: (scoreId: string) => void;
  onOpenConnect: () => void;
  onOpenImport: () => void;
}

const CATEGORIES = ['Todas', 'Ejercicios', 'Populares', 'Clásicas', 'Favoritas', 'Importadas'] as const;
const DIFFICULTIES: Array<{ value: number | 'all'; label: string }> = [
  { value: 'all', label: 'Todos los niveles' },
  { value: 0, label: 'Muy fácil' },
  { value: 1, label: 'Inicial' },
  { value: 2, label: 'Básico' },
];

export function LibraryView({
  scores,
  importedScores,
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

  const allScores = useMemo(() => [...importedScores, ...scores], [importedScores, scores]);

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
        className: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
        icon: Bluetooth,
      }
    : connection.micActive
      ? {
          label: 'Micrófono activo',
          className: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
          icon: Mic,
        }
      : {
          label: 'Conectar Roland FP-10',
          className: 'border-sky-500/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25',
          icon: Bluetooth,
        };
  const ConnIcon = connBadge.icon;

  return (
    <div
      className="flex min-h-full flex-col bg-slate-950"
      style={{
        paddingTop: 'max(0.75rem, var(--safe-top))',
        paddingBottom: 'max(1.5rem, var(--safe-bottom))',
        paddingLeft: 'max(1rem, var(--safe-left))',
        paddingRight: 'max(1rem, var(--safe-right))',
      }}
    >
      {/* Header */}
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-900/40">
            <Piano className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              Piano Coach
            </h1>
            <p className="text-xs text-slate-400">
              Biblioteca gratuita · Aprende paso a paso en tu iPad con Roland FP-10
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenImport}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            <span>Importar partitura</span>
          </button>
          <button
            type="button"
            onClick={onOpenConnect}
            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${connBadge.className}`}
          >
            <ConnIcon className="h-4 w-4" />
            <span>{connBadge.label}</span>
          </button>
        </div>
      </header>

      {/* Search & Filters */}
      <div className="mx-auto mt-2 w-full max-w-6xl space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar canción, compositor o tonalidad…"
              className="w-full rounded-xl border border-slate-700/90 bg-slate-900 py-2.5 pr-3 pl-10 text-sm text-white placeholder-slate-400 outline-none transition-colors focus:border-sky-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {DIFFICULTIES.map((d) => (
              <button
                key={String(d.value)}
                type="button"
                onClick={() => setDifficulty(d.value)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                  difficulty === d.value
                    ? 'bg-sky-500 text-slate-950'
                    : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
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
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                category === cat
                  ? 'bg-white text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {cat}
              {cat === 'Importadas' && importedScores.length > 0 ? ` (${importedScores.length})` : ''}
              {cat === 'Favoritas' && favorites.size > 0 ? ` (${favorites.size})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Song Grid */}
      <main className="mx-auto mt-4 w-full max-w-6xl flex-1">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-16 text-center">
            <Music className="mb-3 h-10 w-10 text-slate-600" />
            <p className="font-semibold text-slate-200">No encontramos partituras con ese filtro</p>
            <p className="mt-1 text-xs text-slate-400">
              Prueba limpiando la búsqueda o importa un archivo `.musicxml`, `.mxl` o `.mid` gratuito.
            </p>
          </div>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((entry) => {
              const isFav = favorites.has(entry.id);
              const rec = progress[entry.id];
              const diffColor =
                entry.difficulty === 0
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : entry.difficulty === 1
                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30';

              return (
                <article
                  key={entry.id}
                  onClick={() => onOpenScore(entry)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenScore(entry);
                    }
                  }}
                  className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition-all hover:border-sky-500/60 hover:bg-slate-900 active:scale-[0.99]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${diffColor}`}>
                        {entry.difficultyLabel}
                      </span>
                      <div className="flex items-center gap-1">
                        {entry.isImported && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteImported(entry.id);
                            }}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                            aria-label="Eliminar partitura importada"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(entry.id);
                          }}
                          className={`rounded-lg p-1.5 transition-colors ${
                            isFav ? 'text-rose-400' : 'text-slate-500 hover:text-slate-300'
                          }`}
                          aria-label={isFav ? 'Quitar de favoritas' : 'Añadir a favoritas'}
                        >
                          <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <h2 className="mt-2.5 text-base font-bold text-white group-hover:text-sky-200">
                      {entry.title}
                    </h2>
                    <p className="text-xs font-medium text-slate-400">{entry.composer}</p>
                    <p className="mt-2 line-clamp-2 text-xs text-slate-300/90">{entry.description}</p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
                    <div className="flex items-center gap-2.5">
                      <span>{entry.key}</span>
                      <span>·</span>
                      <span>{entry.hands === 'both' ? '2 manos' : '1 mano'}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDuration(entry.durationSec)}
                      </span>
                    </div>

                    {rec ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {rec.bestAccuracy}%
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-sky-400">
                        <Sparkles className="h-3 w-3" />
                        Tocar
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
