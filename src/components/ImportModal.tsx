import { ExternalLink, FileMusic, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { CatalogEntry, ExternalSource } from '../types/music';
import { convertMidiBufferToMusicXml } from '../utils/midiToMusicXml';
import { saveImportedScore } from '../services/scoreStorage';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  externalSources: ExternalSource[];
  onImported: (entry: CatalogEntry) => void;
}

export function ImportModal({ open, onClose, externalSources, onImported }: ImportModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleFile = async (file: File) => {
    setError(null);
    setBusy(true);
    try {
      const lower = file.name.toLowerCase();
      const baseTitle = file.name.replace(/\.(musicxml|xml|mxl|mid|midi)$/i, '').replace(/[_-]+/g, ' ').trim();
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
      role="dialog"
      aria-modal="true"
      aria-label="Importar partituras gratuitas"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
              Añadir partituras gratis
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Importa cualquier archivo <code className="rounded bg-slate-100 px-1 text-slate-700">.musicxml</code>,{' '}
              <code className="rounded bg-slate-100 px-1 text-slate-700">.mxl</code> o{' '}
              <code className="rounded bg-slate-100 px-1 text-slate-700">.mid</code> y se guardará en el iPad de Camy.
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
            Los archivos MIDI se convierten automáticamente a pentagrama
          </p>
        </div>

        {error && (
          <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
            {error}
          </div>
        )}

        <div className="mt-6">
          <h3 className="mb-3 text-sm font-bold text-slate-800">
            Bibliotecas gratuitas y legales para descargar más canciones
          </h3>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {externalSources.map((src) => (
              <a
                key={src.name}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 transition-all hover:border-sky-300 hover:bg-sky-50/50 hover:shadow-xs"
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
    </div>
  );
}
