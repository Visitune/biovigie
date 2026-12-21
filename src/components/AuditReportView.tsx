import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import {
  buildWeeklyTrendSeries,
  computeLagCorrelationMatrix,
  computeTrendSlopePercent,
  formatLongDate,
} from '../lib/analyticsEngine';
import {
  ALERT_STATUS_LABELS,
  CAPA_STATUS_LABELS,
  STANDARD_CLAUSE_MAP,
  type AlertRecord,
  type CapaAction,
  type EnrichedReading,
  type FoodSafetyStandard,
  type Site,
  type WeatherDay,
} from '../types/domain';

interface AuditReportViewProps {
  site: Site | null;
  enrichedReadings: EnrichedReading[];
  weatherDays: WeatherDay[];
  alerts: AlertRecord[];
  capas: CapaAction[];
}

export function AuditReportView({
  site,
  enrichedReadings,
  weatherDays,
  alerts,
  capas,
}: AuditReportViewProps) {
  const [selectedStandard, setSelectedStandard] = useState<FoodSafetyStandard>(
    site?.primaryStandard ?? 'BRCGS v9'
  );
  const [auditorNote, setAuditorNote] = useState(
    'Revue de tendance périodique réalisée en intégrant les paramètres météorologiques locaux (température, humidité, précipitations, vent) afin de distinguer les variations saisonnières attendues des écarts nécessitant investigation.'
  );

  const series = useMemo(() => buildWeeklyTrendSeries(enrichedReadings), [enrichedReadings]);
  const trendPct = useMemo(() => computeTrendSlopePercent(series), [series]);
  const matrix = useMemo(
    () => computeLagCorrelationMatrix(enrichedReadings, weatherDays, 12, [0, 7, 14, 21, 28]),
    [enrichedReadings, weatherDays]
  );

  const stats = useMemo(() => {
    const total = enrichedReadings.length;
    const totalCaptures = enrichedReadings.reduce((s, r) => s + r.count, 0);
    const abnormal = enrichedReadings.filter((r) => r.classification === 'abnormal').length;
    const meteoExpected = enrichedReadings.filter((r) => r.classification === 'meteo_expected').length;
    const closedCapas = capas.filter((c) => c.status === 'closed' || c.status === 'verified').length;
    const capaRate = capas.length > 0 ? Math.round((closedCapas / capas.length) * 100) : 100;
    const complianceRate = total > 0 ? Math.round(((total - abnormal) / total) * 100) : 100;
    return { total, totalCaptures, abnormal, meteoExpected, closedCapas, capaRate, complianceRate };
  }, [enrichedReadings, capas]);

  const bestLag = useMemo(() => {
    if (matrix.length === 0) return null;
    return [...matrix].sort((a, b) => b.compositeScore - a.compositeScore)[0];
  }, [matrix]);

  const exportAuditCsv = () => {
    const lines = [
      `Rapport d'audit BioVigie;${site?.name ?? ''};${STANDARD_CLAUSE_MAP[selectedStandard]}`,
      `Généré le;${new Date().toISOString().slice(0, 10)}`,
      `Relevés analysés;${stats.total};Captures;${stats.totalCaptures};Pics anormaux;${stats.abnormal};Conformité;${stats.complianceRate}%`,
      '',
      'ACTIONS CORRECTIVES (CAPA)',
      'Titre;Type;Zone;Responsable;Echeance;Statut;Preuve',
      ...capas.map((c) =>
        [
          `"${c.title.replace(/"/g, '""')}"`,
          c.actionType,
          `"${(c.zoneName ?? '').replace(/"/g, '""')}"`,
          `"${c.responsibleName.replace(/"/g, '""')}"`,
          c.dueDate,
          CAPA_STATUS_LABELS[c.status],
          `"${(c.evidenceNote ?? '').replace(/"/g, '""')}"`,
        ].join(';')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rapport_audit_${site?.code || 'site'}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!site) {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-10 text-center text-sm text-[#667085]">
        Sélectionnez un site pour générer le rapport d’audit.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toolbar (hidden when printing) */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Rapport d’analyse de tendance pour audit
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            Document structuré et imprimable en PDF, prêt à présenter lors des audits BRCGS, IFS Food, FSSC 22000 ou ISO 22000.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={selectedStandard}
            onChange={(e) => setSelectedStandard(e.target.value as FoodSafetyStandard)}
            aria-label="Référentiel d'audit"
            className="bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] text-[#111827] cursor-pointer"
          >
            {(Object.keys(STANDARD_CLAUSE_MAP) as FoodSafetyStandard[]).map((std) => (
              <option key={std} value={std}>{std}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={exportAuditCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-[13px] font-medium bg-white border border-[#D0D5DD] text-[#344054] rounded-md hover:bg-[#F9FAFB] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Imprimer / PDF
          </button>
        </div>
      </div>

      {/* Printable A4 Audit Sheet */}
      <article className="bg-white border border-[#E4E7EC] rounded-lg p-8 space-y-7 max-w-5xl print:border-0 print:p-0">
        {/* Audit Header */}
        <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-6 border-b border-[#E4E7EC]">
          <div>
            <p className="text-xs font-medium text-[#0F766E]">
              {STANDARD_CLAUSE_MAP[selectedStandard]}
            </p>
            <h2 className="text-xl font-bold text-[#111827] mt-1">
              Analyse de tendance — Surveillance des insectes & contexte météo
            </h2>
            <p className="text-xs text-[#475467] mt-1.5">
              Site : <strong>{site.name}</strong>
              {site.code ? ` (${site.code})` : ''}
              <span className="mx-2">·</span>
              {site.city}{site.country ? `, ${site.country}` : ''}
              <span className="mx-2">·</span>
              Prestataire 3D : {site.providerName || 'Non renseigné'}
            </p>
          </div>
          <div className="text-left sm:text-right text-xs text-[#667085] font-mono tabular-nums shrink-0">
            <div>Édité le {formatLongDate(new Date().toISOString().slice(0, 10))}</div>
            <div className="mt-1">BioVigie Food Safety</div>
          </div>
        </header>

        {/* Editable Auditor Synthesis */}
        <section className="print-avoid-break">
          <h3 className="text-sm font-semibold text-[#111827] mb-2">1. Synthèse & méthodologie</h3>
          <textarea
            rows={3}
            value={auditorNote}
            onChange={(e) => setAuditorNote(e.target.value)}
            className="w-full text-[13px] text-[#344054] leading-relaxed border border-[#E4E7EC] rounded-md p-3 print:border-0 print:p-0 print:resize-none"
          />
          {bestLag && (
            <p className="text-xs text-[#475467] mt-2">
              Décalage climatique optimal mesuré sur le site :{' '}
              <strong className="font-mono tabular-nums">J-{bestLag.lagDays}</strong> (score de corrélation max{' '}
              <span className="font-mono tabular-nums">|r| = {bestLag.compositeScore.toFixed(2)}</span> sur {bestLag.sampleSize} semaines).
            </p>
          )}
        </section>

        {/* Quantitative Summary */}
        <section className="grid grid-cols-2 sm:grid-cols-4 border border-[#E4E7EC] rounded-md divide-y sm:divide-y-0 sm:divide-x divide-[#E4E7EC] print-avoid-break">
          <div className="p-4">
            <p className="text-[11px] text-[#667085]">Relevés analysés</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#111827] mt-1">{stats.total}</p>
            <p className="text-[11px] text-[#667085]">{stats.totalCaptures} captures</p>
          </div>
          <div className="p-4">
            <p className="text-[11px] text-[#667085]">Taux de conformité</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#15803D] mt-1">{stats.complianceRate}%</p>
            <p className="text-[11px] text-[#667085]">
              {trendPct !== null ? `Tendance : ${trendPct > 0 ? '+' : ''}${trendPct}%` : 'Série courte'}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] text-[#667085]">Pics anormaux</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#B91C1C] mt-1">{stats.abnormal}</p>
            <p className="text-[11px] text-[#667085]">{stats.meteoExpected} expliqués météo</p>
          </div>
          <div className="p-4">
            <p className="text-[11px] text-[#667085]">Clôture CAPA</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F766E] mt-1">{stats.capaRate}%</p>
            <p className="text-[11px] text-[#667085]">{stats.closedCapas} / {capas.length} vérifiées</p>
          </div>
        </section>

        {/* Trend Chart */}
        <section className="print-avoid-break">
          <h3 className="text-sm font-semibold text-[#111827] mb-3">
            2. Évolution des captures vs niveau attendu météo
          </h3>
          <div className="h-[240px] w-full border border-[#EAECF0] rounded-md p-3">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#667085' }} />
                <YAxis tick={{ fontSize: 10, fill: '#667085' }} />
                <Area
                  type="monotone"
                  dataKey="expected"
                  fill="#0F766E"
                  fillOpacity={0.1}
                  stroke="#0F766E"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                />
                <Bar dataKey="observed" fill="#1E293B" barSize={14} radius={[2, 2, 0, 0]} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Alerts & Root Causes */}
        <section className="print-avoid-break">
          <h3 className="text-sm font-semibold text-[#111827] mb-3">
            3. Registre des écarts qualifiés ({alerts.length})
          </h3>
          {alerts.length === 0 ? (
            <p className="text-xs text-[#667085]">Aucun écart enregistré dans le registre pour cette période.</p>
          ) : (
            <table className="w-full text-left border-collapse text-xs border border-[#E4E7EC]">
              <thead>
                <tr className="bg-[#F9FAFB] border-b border-[#E4E7EC] text-[#475467]">
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Piège / Zone</th>
                  <th className="py-2 px-3 text-right">Obs. / Att.</th>
                  <th className="py-2 px-3">Analyse / Cause racine</th>
                  <th className="py-2 px-3">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECF0]">
                {alerts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">{formatLongDate(a.date)}</td>
                    <td className="py-2 px-3">
                      <span className="font-mono font-semibold">{a.trapCode}</span> · {a.zoneName || '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {a.observedCount} / {a.expectedCount}
                    </td>
                    <td className="py-2 px-3 text-[#344054]">{a.rootCause || '—'}</td>
                    <td className="py-2 px-3 whitespace-nowrap">{ALERT_STATUS_LABELS[a.status]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* CAPA Table */}
        <section className="print-avoid-break">
          <h3 className="text-sm font-semibold text-[#111827] mb-3">
            4. Suivi des actions correctives et préventives (CAPA)
          </h3>
          {capas.length === 0 ? (
            <p className="text-xs text-[#667085]">Aucune action corrective enregistrée.</p>
          ) : (
            <table className="w-full text-left border-collapse text-xs border border-[#E4E7EC]">
              <thead>
                <tr className="bg-[#F9FAFB] border-b border-[#E4E7EC] text-[#475467]">
                  <th className="py-2 px-3">Action</th>
                  <th className="py-2 px-3">Responsable</th>
                  <th className="py-2 px-3">Échéance</th>
                  <th className="py-2 px-3">Statut</th>
                  <th className="py-2 px-3">Preuve & efficacité</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECF0]">
                {capas.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 px-3 font-medium text-[#111827]">{c.title}</td>
                    <td className="py-2 px-3 text-[#475467]">{c.responsibleName}</td>
                    <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">{formatLongDate(c.dueDate)}</td>
                    <td className="py-2 px-3 whitespace-nowrap">{CAPA_STATUS_LABELS[c.status]}</td>
                    <td className="py-2 px-3 text-[#475467]">{c.evidenceNote || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Sign-off Block */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[#E4E7EC] print-avoid-break">
          <div className="border border-[#E4E7EC] rounded-md p-4 h-28 flex flex-col justify-between">
            <span className="text-xs font-medium text-[#475467]">Visa Responsable Qualité / Site</span>
            <span className="text-[11px] text-[#98A2B3]">Nom, date et signature</span>
          </div>
          <div className="border border-[#E4E7EC] rounded-md p-4 h-28 flex flex-col justify-between">
            <span className="text-xs font-medium text-[#475467]">Visa Prestataire de lutte antiparasitaire</span>
            <span className="text-[11px] text-[#98A2B3]">{site.providerName || 'Prestataire 3D'} · Nom, date et signature</span>
          </div>
        </section>
      </article>
    </div>
  );
}
