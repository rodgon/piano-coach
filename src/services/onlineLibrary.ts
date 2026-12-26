import type { CatalogEntry } from '../types/music';
import { saveImportedScore } from './scoreStorage';

export interface OnlineScoreItem {
  id: string;
  title: string;
  rawName: string;
  downloadUrl: string;
  sizeBytes: number;
  sourceName: string;
  difficultyGuess: number;
  difficultyLabel: string;
  tags: string[];
}

const CACHE_KEY = 'camy-piano-online-index-v1';
const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12h
const GITHUB_API_URL = 'https://api.github.com/repos/musetrainer/library/contents/scores';

interface GitHubContentItem {
  name: string;
  download_url: string | null;
  size: number;
  type: string;
}

function isSafeHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidZipHeader(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 4) return false;
  const view = new Uint8Array(buffer, 0, 4);
  return view[0] === 0x50 && view[1] === 0x4b; // "PK"
}

function prettifyScoreName(filename: string): {
  title: string;
  difficultyGuess: number;
  difficultyLabel: string;
  tags: string[];
} {
  const stem = filename
    .replace(/\.(mxl|musicxml|xml)$/i, '')
    .replace(/_+/g, ' ')
    .replace(/\s+-\s+/g, ' — ')
    .replace(/\s+/g, ' ')
    .trim();

  const lower = stem.toLowerCase();
  const tags: string[] = ['online', 'mxl'];
  let difficultyGuess = 2;
  let difficultyLabel = 'Intermedio';

  if (/(easy|beginner|facil|fácil|simple|happy birthday|ode to joy|minuet)/i.test(lower)) {
    difficultyGuess = 1;
    difficultyLabel = 'Inicial';
    tags.push('fácil');
  } else if (/(ballade|campanella|bumblebee|moonlight.*3rd|toccata|hungarian dance|symphony)/i.test(lower)) {
    difficultyGuess = 3;
    difficultyLabel = 'Avanzado';
    tags.push('avanzado');
  }

  return { title: stem, difficultyGuess, difficultyLabel, tags };
}

const COPYRIGHTED_TITLES_HINT = [
  'river flows in you',
  'yiruma',
  'nuvole bianche',
  'einaudi',
  'disney',
  'frozen',
  'let it go',
  'harry potter',
  'pirates of the caribbean',
  'interstellar',
  'studio ghibli',
  'totoro',
  'spirited away',
  'coldplay',
  'taylor swift',
  'billie eilish',
  'adele',
  'mario',
  'zelda',
];

export function isLikelyCopyrightedQuery(query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  return COPYRIGHTED_TITLES_HINT.some((term) => q.includes(term));
}

function readCachedCatalog(): { savedAt: number; items: OnlineScoreItem[] } | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: unknown; items?: unknown };
    if (typeof parsed.savedAt === 'number' && Array.isArray(parsed.items)) {
      const items = parsed.items.filter(
        (x): x is OnlineScoreItem =>
          Boolean(x) &&
          typeof (x as OnlineScoreItem).id === 'string' &&
          typeof (x as OnlineScoreItem).downloadUrl === 'string' &&
          isSafeHttpsUrl((x as OnlineScoreItem).downloadUrl),
      );
      return { savedAt: parsed.savedAt, items };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export async function fetchOnlineCatalog(forceRefresh = false): Promise<OnlineScoreItem[]> {
  const cached = readCachedCatalog();
  if (!forceRefresh && cached && cached.items.length > 0 && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.items;
  }

  try {
    const res = await fetch(GITHUB_API_URL, {
      headers: { Accept: 'application/vnd.github.v3+json' },
    });
    if (!res.ok) {
      if (cached && cached.items.length > 0) return cached.items;
      throw new Error(`No se pudo consultar el catálogo online (${res.status}).`);
    }

    const data: unknown = await res.json();
    if (!Array.isArray(data)) {
      if (cached && cached.items.length > 0) return cached.items;
      throw new Error('Respuesta inesperada del catálogo online.');
    }

    const items: OnlineScoreItem[] = (data as GitHubContentItem[])
      .filter(
        (f) =>
          f &&
          f.type === 'file' &&
          typeof f.name === 'string' &&
          /\.(mxl|musicxml|xml)$/i.test(f.name) &&
          typeof f.download_url === 'string' &&
          isSafeHttpsUrl(f.download_url),
      )
      .map((f) => {
        const meta = prettifyScoreName(f.name);
        return {
          id: `online-${f.name.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
          title: meta.title,
          rawName: f.name,
          downloadUrl: f.download_url!,
          sizeBytes: f.size,
          sourceName: 'GitHub · musetrainer/library',
          difficultyGuess: meta.difficultyGuess,
          difficultyLabel: meta.difficultyLabel,
          tags: meta.tags,
        };
      })
      .sort((a, b) => a.difficultyGuess - b.difficultyGuess || a.title.localeCompare(b.title));

    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), items }));
    } catch {
      // ignore quota errors
    }

    return items;
  } catch (err) {
    if (cached && cached.items.length > 0) {
      return cached.items;
    }
    throw err instanceof Error ? err : new Error('No se pudo cargar el catálogo online.');
  }
}

export function searchOnlineItems(items: OnlineScoreItem[], query: string): OnlineScoreItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items.slice(0, 30);
  const terms = q.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const hay = `${item.title} ${item.rawName} ${item.tags.join(' ')}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}

export async function downloadAndImportOnlineScore(item: OnlineScoreItem): Promise<CatalogEntry> {
  if (!isSafeHttpsUrl(item.downloadUrl)) {
    throw new Error('Enlace de descarga no válido.');
  }
  const res = await fetch(item.downloadUrl);
  if (!res.ok) {
    throw new Error(`Error al descargar "${item.title}" (${res.status}).`);
  }

  const isMxl = /\.mxl$/i.test(item.rawName);
  let content: ArrayBuffer | string;
  if (isMxl) {
    const buf = await res.arrayBuffer();
    if (!isValidZipHeader(buf)) {
      throw new Error(`El archivo descargado para "${item.title}" no es un .mxl válido.`);
    }
    content = buf;
  } else {
    const txt = await res.text();
    if (!txt.includes('<score-partwise') && !txt.includes('<score-timewise')) {
      throw new Error(`El archivo descargado para "${item.title}" no es un MusicXML válido.`);
    }
    content = txt;
  }

  // Deterministic ID prevents duplicate IndexedDB copies on repeated taps
  const id = `online-saved-${item.id}`;

  const entry: CatalogEntry = {
    id,
    title: item.title,
    composer: 'Biblioteca online (MXL)',
    category: 'Importadas',
    difficulty: Math.min(2, item.difficultyGuess),
    difficultyLabel: item.difficultyLabel,
    key: 'Variable',
    timeSignature: '—',
    tempo: 90,
    description: `Descargada desde ${item.sourceName} y guardada localmente en el iPad de Camy.`,
    file: `idb://${id}`,
    license: 'Dominio público / repositorio comunitario',
    source: item.sourceName,
    tags: item.tags,
    measures: 0,
    noteCount: 0,
    rhNoteCount: 0,
    lhNoteCount: 0,
    minMidi: 36,
    maxMidi: 88,
    durationSec: 90,
    hands: 'both',
    isImported: true,
    importedAt: Date.now(),
  };

  await saveImportedScore({
    entry,
    content,
    format: isMxl ? 'mxl' : 'musicxml',
  });

  return entry;
}

export function buildExternalSearchLinks(query: string): Array<{ name: string; url: string; note: string }> {
  const q = encodeURIComponent(query.trim() || 'River Flows in You');
  return [
    {
      name: 'Buscar en MuseScore (Piano)',
      url: `https://musescore.com/sheetmusic?text=${q}&instrumentation=114`,
      note: 'Ideal para canciones modernas (como River Flows in You). Descarga en .mxl/.musicxml/.mid y súbela aquí.',
    },
    {
      name: 'Buscar MIDI gratis (BitMidi)',
      url: `https://bitmidi.com/search?q=${q}`,
      note: 'Descarga el archivo .mid y Camy Piano lo convierte en partitura automáticamente.',
    },
    {
      name: 'Buscar en KernScores (Clásicas)',
      url: `https://kern.humdrum.org/`,
      note: 'Obras clásicas de dominio público exportables a MusicXML.',
    },
  ];
}
