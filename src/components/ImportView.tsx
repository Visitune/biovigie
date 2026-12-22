import { useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import { todayISO, toLocalISO } from '../lib/date';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Save,
  Upload,
} from 'lucide-react';
import type {
  DateFormatOption,
  ImportProfile,
  InsectGroupConfig,
  Reading,
  Site,
  Zone,
} from '../types/domain';
import { formatLongDate } from '../lib/analyticsEngine';

interface ImportViewProps {
  site: Site | null;
  zones: Zone[];
  insectGroups: InsectGroupConfig[];
  importProfiles: ImportProfile[];
  onImportReadings: (
    rows: Omit<Reading, 'id' | 'ownerId' | 'siteId' | 'createdAt'>[]
  ) => Promise<void>;
  onSaveProfile: (
    profile: Omit<ImportProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
}

type RawRow = Record<string, unknown>;

function normalizeDate(raw: unknown, fmt: DateFormatOption): string | null {
  if (raw === null || raw === undefined || raw === '') return null;

  // Handle Excel serial date number
  if (typeof raw === 'number' && raw > 25000 && raw < 75000) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    excelEpoch.setUTCDate(excelEpoch.getUTCDate() + Math.floor(raw));
    return excelEpoch.toISOString().slice(0, 10);
  }

  const s = String(raw).trim().slice(0, 20);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);

  const slashMatch = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (slashMatch) {
    const [, a, b] = slashMatch;
    let y = slashMatch[3];
    if (y.length === 2) y = `20${y}`;
    const ai = Number(a);
    const bi = Number(b);
    let day = ai;
    let month = bi;
    if (fmt === 'MM/DD/YYYY' || (fmt === 'auto' && bi > 12 && ai <= 12)) {
      month = ai;
      day = bi;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return toLocalISO(parsed);
  }
  return null;
}

function guessColumn(headers: string[], keywords: string[]): string {
  const lower = headers.map((h) => ({ raw: h, norm: h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') }));
  for (const kw of keywords) {
    const hit = lower.find((h) => h.norm.includes(kw));
    if (hit) return hit.raw;
  }
  return '';
}

function mapInsectGroupLabel(raw: string, groups: InsectGroupConfig[], fallbackId: string): string {
  if (!raw.trim()) return fallbackId;
  const norm = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const exact = groups.find(
    (g) =>
      g.id.toLowerCase() === norm ||
      g.shortCode.toLowerCase() === norm ||
      g.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(norm)
  );
  if (exact) return exact.id;
  if (norm.includes('mite') || norm.includes('pyrale') || norm.includes('ephestia') || norm.includes('moth')) return 'mites';
  if (norm.includes('drosophil') || norm.includes('fruit')) return 'drosophiles';
  if (norm.includes('drain') || norm.includes('psychod') || norm.includes('moucheron')) return 'moucherons_drains';
  if (norm.includes('coleop') || norm.includes('tribol') || norm.includes('charan')) return 'coleopteres';
  if (norm.includes('guep') || norm.includes('frelon') || norm.includes('wasp')) return 'guepes';
  if (norm.includes('moustiq') || norm.includes('mosquito')) return 'moustiques';
  if (norm.includes('blatt') || norm.includes('cafard') || norm.includes('rampant')) return 'rampants';
  if (norm.includes('mouch') || norm.includes('fly') || norm.includes('dipt')) return 'mouches';
  return fallbackId;
}

export function ImportView({
  site,
  zones,
  insectGroups,
  importProfiles,
  onImportReadings,
  onSaveProfile,
}: ImportViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rawRows, setRawRows] = useState<RawRow[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [delimiter, setDelimiter] = useState<string>(';');
  const [dateFormat, setDateFormat] = useState<DateFormatOption>('auto');
  const [providerName, setProviderName] = useState<string>(site?.providerName ?? '');
  const [defaultGroup, setDefaultGroup] = useState<string>(insectGroups[0]?.id ?? 'mouches');

  const [trapCodeCol, setTrapCodeCol] = useState('');
  const [dateCol, setDateCol] = useState('');
  const [countCol, setCountCol] = useState('');
  const [zoneCol, setZoneCol] = useState('');
  const [insectGroupCol, setInsectGroupCol] = useState('');
  const [notesCol, setNotesCol] = useState('');

  const [profileName, setProfileName] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Manual entry state
  const [manualTrap, setManualTrap] = useState('');
  const [manualZone, setManualZone] = useState(zones[0]?.name ?? '');
  const [manualDate, setManualDate] = useState(todayISO());
  const [manualGroup, setManualGroup] = useState(insectGroups[0]?.id ?? 'mouches');
  const [manualCount, setManualCount] = useState('0');
  const [manualNotes, setManualNotes] = useState('');

  const applyHeadersAutoMap = (cols: string[]) => {
    setTrapCodeCol(guessColumn(cols, ['piege', 'trap', 'station', 'deiv', 'code', 'id']));
    setDateCol(guessColumn(cols, ['date', 'visite', 'releve', 'service']));
    setCountCol(guessColumn(cols, ['capture', 'count', 'nb', 'nombre', 'quantite', 'total', 'qte']));
    setZoneCol(guessColumn(cols, ['zone', 'area', 'local', 'atelier', 'secteur']));
    setInsectGroupCol(guessColumn(cols, ['groupe', 'espece', 'insect', 'pest', 'type', 'nuisible']));
    setNotesCol(guessColumn(cols, ['note', 'observ', 'comment', 'remarq']));
  };

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setFeedback(null);
    setFileName(file.name);
    const ext = file.name.toLowerCase().split('.').pop();

    try {
      if (ext === 'xlsx' || ext === 'xls') {
        // Lecteur Excel chargé à la demande : hors du bundle d'ouverture (~300 Ko de moins)
        const XLSX = await import('xlsx');
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });
        const sheetName = wb.SheetNames[0];
        if (!sheetName) throw new Error('Le classeur Excel ne contient aucune feuille.');
        const rows = XLSX.utils.sheet_to_json<RawRow>(wb.Sheets[sheetName], { defval: '' });
        if (rows.length === 0) throw new Error('La feuille Excel est vide.');
        const cols = Object.keys(rows[0]);
        setHeaders(cols);
        setRawRows(rows.slice(0, 500));
        applyHeadersAutoMap(cols);
      } else {
        Papa.parse<RawRow>(file, {
          header: true,
          skipEmptyLines: true,
          complete: (result) => {
            if (!result.data || result.data.length === 0) {
              setErrorMsg('Le fichier CSV ne contient aucune ligne exploitable.');
              return;
            }
            const cols = result.meta.fields ?? Object.keys(result.data[0] ?? {});
            if (result.meta.delimiter) setDelimiter(result.meta.delimiter);
            setHeaders(cols);
            setRawRows(result.data.slice(0, 500));
            applyHeadersAutoMap(cols);
          },
          error: (err) => setErrorMsg(`Lecture CSV impossible : ${err.message}`),
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la lecture du fichier.');
    }
  };

  const applyProfile = (profile: ImportProfile) => {
    setProviderName(profile.providerName);
    setDelimiter(profile.delimiter);
    setDateFormat(profile.dateFormat);
    setDefaultGroup(profile.defaultInsectGroup);
    if (headers.includes(profile.trapCodeCol)) setTrapCodeCol(profile.trapCodeCol);
    if (headers.includes(profile.dateCol)) setDateCol(profile.dateCol);
    if (headers.includes(profile.countCol)) setCountCol(profile.countCol);
    if (profile.zoneCol && headers.includes(profile.zoneCol)) setZoneCol(profile.zoneCol);
    if (profile.insectGroupCol && headers.includes(profile.insectGroupCol)) setInsectGroupCol(profile.insectGroupCol);
    if (profile.notesCol && headers.includes(profile.notesCol)) setNotesCol(profile.notesCol);
    setFeedback(`Profil « ${profile.name} » appliqué.`);
  };

  const parsedPreview = useMemo(() => {
    if (!trapCodeCol || !dateCol || !countCol || rawRows.length === 0) {
      return { valid: [], invalidCount: 0 };
    }
    const valid: Omit<Reading, 'id' | 'ownerId' | 'siteId' | 'createdAt'>[] = [];
    let invalidCount = 0;

    for (const row of rawRows) {
      const trap = String(row[trapCodeCol] ?? '').trim();
      const isoDate = normalizeDate(row[dateCol], dateFormat);
      const countRaw = String(row[countCol] ?? '').replace(',', '.').trim();
      const countNum = Number(countRaw);

      if (!trap || !isoDate || Number.isNaN(countNum) || countNum < 0) {
        invalidCount++;
        continue;
      }

      const rawGroup = insectGroupCol ? String(row[insectGroupCol] ?? '') : '';
      const rawZone = zoneCol ? String(row[zoneCol] ?? '').trim() : '';
      const matchedZone = zones.find(
        (z) => z.name.toLowerCase() === rawZone.toLowerCase()
      );

      valid.push({
        trapCode: trap.slice(0, 48),
        date: isoDate,
        count: Math.round(countNum),
        insectGroup: mapInsectGroupLabel(rawGroup, insectGroups, defaultGroup),
        zoneId: matchedZone?.id,
        zoneName: rawZone || matchedZone?.name || undefined,
        providerName: providerName || site?.providerName || undefined,
        notes: notesCol ? String(row[notesCol] ?? '').trim().slice(0, 400) || undefined : undefined,
      });
    }

    return { valid, invalidCount };
  }, [rawRows, trapCodeCol, dateCol, countCol, zoneCol, insectGroupCol, notesCol, dateFormat, defaultGroup, insectGroups, zones, providerName, site]);

  const handleCommitImport = async () => {
    if (!site || parsedPreview.valid.length === 0) return;
    setIsImporting(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await onImportReadings(parsedPreview.valid);
      setFeedback(`${parsedPreview.valid.length} relevé(s) importé(s) et relié(s) à l’analyse météo.`);
      setRawRows([]);
      setHeaders([]);
      setFileName('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’import.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleSaveCurrentProfile = async () => {
    if (!profileName.trim() || !trapCodeCol || !dateCol || !countCol) return;
    setErrorMsg(null);
    try {
      await onSaveProfile({
        name: profileName.trim(),
        providerName: providerName.trim() || 'Prestataire',
        delimiter,
        dateFormat,
        trapCodeCol,
        dateCol,
        countCol,
        zoneCol: zoneCol || undefined,
        insectGroupCol: insectGroupCol || undefined,
        notesCol: notesCol || undefined,
        defaultInsectGroup: defaultGroup,
      });
      setFeedback(`Profil prestataire « ${profileName.trim()} » enregistré pour vos prochains imports.`);
      setProfileName('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible d’enregistrer le profil.');
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!site || !manualTrap.trim() || !manualDate) return;
    setIsImporting(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const matchedZone = zones.find((z) => z.name === manualZone);
      await onImportReadings([
        {
          trapCode: manualTrap.trim().slice(0, 48),
          zoneId: matchedZone?.id,
          zoneName: manualZone || undefined,
          date: manualDate,
          count: Math.max(0, Math.round(Number(manualCount) || 0)),
          insectGroup: manualGroup,
          providerName: providerName || site.providerName || undefined,
          notes: manualNotes.trim() || undefined,
        },
      ]);
      setFeedback(`Relevé ${manualTrap.trim()} du ${formatLongDate(manualDate)} ajouté.`);
      setManualCount('0');
      setManualNotes('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’ajout manuel.');
    } finally {
      setIsImporting(false);
    }
  };

  const downloadTemplate = () => {
    const csv = [
      'code_piege;date;captures;zone;groupe_insectes;observations',
      'DEIV-01;2026-12-11;4;Salle refroidissement;mouches;RAS',
      'PHER-01;2026-12-11;2;Stockage farines;mites;Plaque remplacée',
      'DEIV-03;2026-12-11;14;Quais réception;mouches;Porte ouverte lors livraison',
    ].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modele_releves_biovigie.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Import universel des relevés
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            Chargez les exports CSV ou Excel de n’importe quel prestataire de lutte antiparasitaire, associez ses colonnes une seule fois et réutilisez le profil.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadTemplate}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-[13px] font-medium bg-white border border-[#D0D5DD] text-[#344054] rounded-md hover:bg-[#F9FAFB] cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Modèle CSV
        </button>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 bg-[#F0FDFA] border border-[#99F6E4] rounded-md px-4 py-3 text-[13px] text-[#0F766E]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-md px-4 py-3 text-[13px] text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {/* Upload Dropzone + Saved Profiles */}
      <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#0F766E]" />
            <h2 className="text-base font-semibold text-[#111827]">
              Importer un fichier prestataire (.csv, .tsv, .xlsx, .xls)
            </h2>
          </div>
          {importProfiles.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#667085]">Appliquer un profil :</span>
              <select
                defaultValue=""
                onChange={(e) => {
                  const p = importProfiles.find((x) => x.id === e.target.value);
                  if (p) applyProfile(p);
                }}
                className="bg-white border border-[#D0D5DD] rounded-md px-2.5 py-1.5 text-xs text-[#111827] cursor-pointer"
              >
                <option value="" disabled>Choisir…</option>
                {importProfiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.providerName})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
          className="border border-dashed border-[#CBD5E1] rounded-lg p-8 text-center bg-[#F9FAFB]"
        >
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.tsv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
          <Upload className="w-6 h-6 text-[#667085] mx-auto mb-2.5" />
          <p className="text-sm font-medium text-[#111827]">
            {fileName ? `Fichier chargé : ${fileName}` : 'Glissez-déposez un relevé ici ou sélectionnez un fichier'}
          </p>
          <p className="text-xs text-[#667085] mt-1 mb-4">
            Détection automatique du séparateur, des dates (FR / ISO / Excel) et des libellés d’insectes.
          </p>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-4 py-2 text-[13px] font-medium bg-white border border-[#D0D5DD] text-[#111827] rounded-md hover:bg-[#F2F4F7] cursor-pointer"
          >
            Parcourir les fichiers
          </button>
        </div>

        {/* Interactive Column Mapping */}
        {headers.length > 0 && (
          <div className="space-y-5 pt-3 border-t border-[#EAECF0]">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  Colonne Code piège *
                </label>
                <select
                  value={trapCodeCol}
                  onChange={(e) => setTrapCodeCol(e.target.value)}
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                >
                  <option value="">Sélectionner…</option>
                  {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  Colonne Date *
                </label>
                <select
                  value={dateCol}
                  onChange={(e) => setDateCol(e.target.value)}
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                >
                  <option value="">Sélectionner…</option>
                  {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  Colonne Captures (nb) *
                </label>
                <select
                  value={countCol}
                  onChange={(e) => setCountCol(e.target.value)}
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                >
                  <option value="">Sélectionner…</option>
                  {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  Colonne Zone (optionnel)
                </label>
                <select
                  value={zoneCol}
                  onChange={(e) => setZoneCol(e.target.value)}
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                >
                  <option value="">— Aucune —</option>
                  {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  Colonne Groupe / Espèce (optionnel)
                </label>
                <select
                  value={insectGroupCol}
                  onChange={(e) => setInsectGroupCol(e.target.value)}
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                >
                  <option value="">— Utiliser le groupe par défaut —</option>
                  {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  Format des dates
                </label>
                <select
                  value={dateFormat}
                  onChange={(e) => setDateFormat(e.target.value as DateFormatOption)}
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                >
                  <option value="auto">Détection automatique</option>
                  <option value="DD/MM/YYYY">JJ/MM/AAAA (FR)</option>
                  <option value="YYYY-MM-DD">AAAA-MM-JJ (ISO)</option>
                  <option value="MM/DD/YYYY">MM/JJ/AAAA (US)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  Groupe d’insectes par défaut
                </label>
                <select
                  value={defaultGroup}
                  onChange={(e) => setDefaultGroup(e.target.value)}
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                >
                  {insectGroups.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  Nom du prestataire
                </label>
                <input
                  type="text"
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  placeholder="ex. Rentokil, Anticimex…"
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">
                  Colonne Observations (optionnel)
                </label>
                <select
                  value={notesCol}
                  onChange={(e) => setNotesCol(e.target.value)}
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                >
                  <option value="">— Aucune —</option>
                  {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
            </div>

            {/* Save mapping profile */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-[#F9FAFB] border border-[#EAECF0] rounded-md p-3">
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Nom du profil réutilisable (ex. Format mensuel Prestataire X)"
                className="flex-1 bg-white border border-[#D0D5DD] rounded-md px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleSaveCurrentProfile}
                disabled={!profileName.trim() || !trapCodeCol || !dateCol || !countCol}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#D0D5DD] text-[#111827] rounded-md hover:bg-[#F2F4F7] disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                Enregistrer ce profil
              </button>
            </div>

            {/* Dry-run Preview */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p className="text-xs text-[#475467]">
                  Aperçu avant import :{' '}
                  <strong className="font-mono tabular-nums text-[#15803D]">
                    {parsedPreview.valid.length} lignes valides
                  </strong>
                  {parsedPreview.invalidCount > 0 && (
                    <span className="font-mono tabular-nums text-[#B45309] ml-2">
                      · {parsedPreview.invalidCount} ignorée(s)
                    </span>
                  )}
                </p>
                <button
                  type="button"
                  onClick={handleCommitImport}
                  disabled={!site || parsedPreview.valid.length === 0 || isImporting}
                  className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  {isImporting ? 'Import en cours…' : `Importer ${parsedPreview.valid.length} relevé(s)`}
                </button>
              </div>
              <div className="overflow-x-auto border border-[#E4E7EC] rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#E4E7EC] text-[#667085]">
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Piège</th>
                      <th className="py-2 px-3">Zone</th>
                      <th className="py-2 px-3">Groupe</th>
                      <th className="py-2 px-3 text-right">Captures</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECF0]">
                    {parsedPreview.valid.slice(0, 6).map((row, i) => (
                      <tr key={i}>
                        <td className="py-2 px-3 font-mono tabular-nums">{row.date}</td>
                        <td className="py-2 px-3 font-mono font-medium">{row.trapCode}</td>
                        <td className="py-2 px-3 text-[#475467]">{row.zoneName || '—'}</td>
                        <td className="py-2 px-3 text-[#475467]">{row.insectGroup}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Manual Single Entry */}
      <section className="bg-white border border-[#E4E7EC] rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Plus className="w-4 h-4 text-[#0F766E]" />
          <h2 className="text-base font-semibold text-[#111827]">
            Saisie rapide d’un relevé unitaire
          </h2>
        </div>
        <form onSubmit={handleManualSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Code piège *</label>
            <input
              type="text"
              required
              value={manualTrap}
              onChange={(e) => setManualTrap(e.target.value)}
              placeholder="DEIV-01"
              className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Zone</label>
            <select
              value={manualZone}
              onChange={(e) => setManualZone(e.target.value)}
              className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
            >
              <option value="">Non précisée</option>
              {zones.map((z) => <option key={z.id} value={z.name}>{z.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Date *</label>
            <input
              type="date"
              required
              value={manualDate}
              onChange={(e) => setManualDate(e.target.value)}
              className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Groupe</label>
            <select
              value={manualGroup}
              onChange={(e) => setManualGroup(e.target.value)}
              className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
            >
              {insectGroups.map((g) => <option key={g.id} value={g.id}>{g.name.split(' ')[0]}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Captures *</label>
            <input
              type="number"
              min={0}
              max={100000}
              required
              value={manualCount}
              onChange={(e) => setManualCount(e.target.value)}
              className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] font-mono tabular-nums"
            />
          </div>
          <button
            type="submit"
            disabled={!site || isImporting}
            className="w-full px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            Ajouter le relevé
          </button>
          <div className="sm:col-span-2 lg:col-span-6">
            <input
              type="text"
              value={manualNotes}
              onChange={(e) => setManualNotes(e.target.value)}
              placeholder="Observation facultative (ex. porte restée ouverte, plaque changée, lot réceptionné…)"
              className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
            />
          </div>
        </form>
      </section>
    </div>
  );
}
