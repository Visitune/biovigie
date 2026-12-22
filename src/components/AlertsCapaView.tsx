import { useMemo, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { addDaysLocalISO, todayISO } from '../lib/date';
import {
  ALERT_STATUS_LABELS,
  CAPA_CATEGORY_LABELS,
  CAPA_STATUS_LABELS,
  CAPA_TYPE_LABELS,
  STANDARD_CLAUSE_MAP,
  type AlertRecord,
  type AlertStatus,
  type CapaAction,
  type CapaActionType,
  type CapaCategory,
  type CapaStatus,
  type EnrichedReading,
  type Site,
  type Zone,
} from '../types/domain';
import { formatLongDate } from '../lib/analyticsEngine';
import { AlertStatusText, CapaStatusText, ClassificationText } from './StatusText';

interface AlertsCapaViewProps {
  site: Site | null;
  zones: Zone[];
  enrichedReadings: EnrichedReading[];
  alerts: AlertRecord[];
  capas: CapaAction[];
  pendingAnomaly: EnrichedReading | null;
  onClearPendingAnomaly: () => void;
  onCreateAlert: (alert: Omit<AlertRecord, 'id' | 'ownerId' | 'siteId' | 'createdAt' | 'updatedAt'>) => Promise<AlertRecord>;
  onUpdateAlert: (alertId: string, patch: Partial<Pick<AlertRecord, 'status' | 'rootCause' | 'resolutionNote'>>) => Promise<void>;
  onCreateCapa: (capa: Omit<CapaAction, 'id' | 'ownerId' | 'siteId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateCapa: (capaId: string, patch: Partial<Omit<CapaAction, 'id' | 'ownerId' | 'siteId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  onDeleteCapa: (capaId: string) => Promise<void>;
}

export function AlertsCapaView({
  site,
  zones,
  enrichedReadings,
  alerts,
  capas,
  pendingAnomaly,
  onClearPendingAnomaly,
  onCreateAlert,
  onUpdateAlert,
  onCreateCapa,
  onUpdateCapa,
  onDeleteCapa,
}: AlertsCapaViewProps) {
  const [tab, setTab] = useState<'alerts' | 'capas'>('alerts');
  const [filterMode, setFilterMode] = useState<'all' | 'abnormal' | 'warning'>('all');

  // Pending anomaly qualification draft
  const [draftRootCause, setDraftRootCause] = useState('');
  const [createLinkedCapa, setCreateLinkedCapa] = useState(true);
  const [draftCapaTitle, setDraftCapaTitle] = useState('');
  const [draftResponsible, setDraftResponsible] = useState('Responsable Qualité');
  const [draftDueDate, setDraftDueDate] = useState(() => addDaysLocalISO(todayISO(), 14));

  // New standalone CAPA form
  const [capaTitle, setCapaTitle] = useState('');
  const [capaDesc, setCapaDesc] = useState('');
  const [capaType, setCapaType] = useState<CapaActionType>('corrective');
  const [capaCategory, setCapaCategory] = useState<CapaCategory>('proofing');
  const [capaZone, setCapaZone] = useState(zones[0]?.name ?? '');
  const [capaOwner, setCapaOwner] = useState('');
  const [capaDue, setCapaDue] = useState(() => addDaysLocalISO(todayISO(), 21));
  const [capaEvidence, setCapaEvidence] = useState('');

  const [alertNotesEdit, setAlertNotesEdit] = useState<Record<string, string>>({});
  const [pendingDeleteCapa, setPendingDeleteCapa] = useState<{ id: string; title: string } | null>(null);
  const [capaEvidenceEdit, setCapaEvidenceEdit] = useState<Record<string, string>>({});

  const alertKeys = useMemo(() => new Set(alerts.map((a) => a.readingKey)), [alerts]);

  const unqualifiedAnomalies = useMemo(() => {
    return enrichedReadings.filter((r) => {
      if (r.classification !== 'abnormal' && r.classification !== 'warning') return false;
      if (filterMode !== 'all' && r.classification !== filterMode) return false;
      return !alertKeys.has(r.readingKey);
    });
  }, [enrichedReadings, filterMode, alertKeys]);

  const handleQualifyPending = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!site || !pendingAnomaly) return;
    const savedAlert = await onCreateAlert({
      readingKey: pendingAnomaly.readingKey,
      trapCode: pendingAnomaly.trapCode,
      zoneName: pendingAnomaly.resolvedZoneName,
      date: pendingAnomaly.date,
      insectGroup: pendingAnomaly.insectGroup,
      observedCount: pendingAnomaly.count,
      expectedCount: pendingAnomaly.expectedCount,
      severity: pendingAnomaly.classification === 'abnormal' ? 'critical' : 'warning',
      status: createLinkedCapa ? 'capa_linked' : 'investigating',
      rootCause: draftRootCause.trim() || pendingAnomaly.hypothesis,
    });

    if (createLinkedCapa) {
      await onCreateCapa({
        alertId: savedAlert.id,
        title:
          draftCapaTitle.trim() ||
          `Investigation et correction ${pendingAnomaly.trapCode} (${pendingAnomaly.resolvedZoneName})`,
        description: draftRootCause.trim() || pendingAnomaly.hypothesis,
        actionType: 'corrective',
        category:
          pendingAnomaly.insectGroup === 'mites' || pendingAnomaly.insectGroup === 'coleopteres'
            ? 'raw_material'
            : pendingAnomaly.insectGroup === 'moucherons_drains' || pendingAnomaly.insectGroup === 'drosophiles'
            ? 'hygiene'
            : 'proofing',
        zoneName: pendingAnomaly.resolvedZoneName,
        responsibleName: draftResponsible.trim() || 'Responsable Qualité',
        dueDate: draftDueDate,
        status: 'open',
        standardRef: STANDARD_CLAUSE_MAP[site.primaryStandard],
        effectivenessVerified: false,
      });
    }

    setDraftRootCause('');
    setDraftCapaTitle('');
    onClearPendingAnomaly();
  };

  const handleQuickQualify = async (r: EnrichedReading) => {
    if (!site) return;
    await onCreateAlert({
      readingKey: r.readingKey,
      trapCode: r.trapCode,
      zoneName: r.resolvedZoneName,
      date: r.date,
      insectGroup: r.insectGroup,
      observedCount: r.count,
      expectedCount: r.expectedCount,
      severity: r.classification === 'abnormal' ? 'critical' : 'warning',
      status: 'investigating',
      rootCause: r.hypothesis,
    });
  };

  const handleAddCapa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!site || !capaTitle.trim()) return;
    await onCreateCapa({
      title: capaTitle.trim(),
      description: capaDesc.trim() || undefined,
      actionType: capaType,
      category: capaCategory,
      zoneName: capaZone || undefined,
      responsibleName: capaOwner.trim() || 'Responsable Qualité',
      dueDate: capaDue,
      status: 'open',
      standardRef: STANDARD_CLAUSE_MAP[site.primaryStandard],
      evidenceNote: capaEvidence.trim() || undefined,
      effectivenessVerified: false,
    });
    setCapaTitle('');
    setCapaDesc('');
    setCapaEvidence('');
  };

  const openAlertsCount = alerts.filter((a) => a.status !== 'closed').length;
  const openCapasCount = capas.filter((c) => c.status !== 'closed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Alertes, investigations & actions correctives (CAPA)
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            Documentez chaque écart significatif, rattachez la cause racine et suivez la vérification d’efficacité pour l’audit.
          </p>
        </div>

        <div className="inline-flex items-center p-0.5 bg-[#E9ECEF] rounded-md self-start md:self-auto">
          <button
            type="button"
            onClick={() => setTab('alerts')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'alerts' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#475467] hover:text-[#111827]'
            }`}
          >
            Alertes ({openAlertsCount} ouverte{openAlertsCount > 1 ? 's' : ''})
          </button>
          <button
            type="button"
            onClick={() => setTab('capas')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'capas' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#475467] hover:text-[#111827]'
            }`}
          >
            Plan CAPA ({openCapasCount} active{openCapasCount > 1 ? 's' : ''})
          </button>
        </div>
      </div>

      {/* Qualification Drawer Panel when clicking "Qualifier" from Dashboard */}
      {pendingAnomaly && (
        <section className="bg-white border border-[#0F766E]/40 rounded-lg p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#0F766E]">Qualification d’écart</p>
              <h2 className="text-base font-semibold text-[#111827] mt-0.5">
                {pendingAnomaly.trapCode} · {pendingAnomaly.resolvedZoneName} · {formatLongDate(pendingAnomaly.date)}
              </h2>
              <p className="text-xs text-[#475467] mt-1 font-mono tabular-nums">
                Observé : <strong>{pendingAnomaly.count}</strong> · Attendu météo : {pendingAnomaly.expectedCount} · Ratio ×{pendingAnomaly.anomalyRatio}
              </p>
            </div>
            <button
              type="button"
              onClick={onClearPendingAnomaly}
              className="text-xs text-[#667085] hover:text-[#111827] cursor-pointer"
            >
              Annuler
            </button>
          </div>
          <form onSubmit={handleQualifyPending} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">
                Cause racine / analyse contextuelle
              </label>
              <textarea
                rows={2}
                value={draftRootCause}
                onChange={(e) => setDraftRootCause(e.target.value)}
                placeholder={pendingAnomaly.hypothesis}
                className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111827] cursor-pointer">
              <input
                type="checkbox"
                checked={createLinkedCapa}
                onChange={(e) => setCreateLinkedCapa(e.target.checked)}
                className="rounded border-[#D0D5DD] text-[#0F766E]"
              />
              Ouvrir immédiatement une action corrective (CAPA) liée
            </label>

            {createLinkedCapa && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#F9FAFB] border border-[#EAECF0] rounded-md p-4">
                <div className="md:col-span-3">
                  <label className="block text-xs font-medium text-[#344054] mb-1">Intitulé CAPA</label>
                  <input
                    type="text"
                    value={draftCapaTitle}
                    onChange={(e) => setDraftCapaTitle(e.target.value)}
                    placeholder={`Correction ${pendingAnomaly.trapCode} — ${pendingAnomaly.resolvedZoneName}`}
                    className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#344054] mb-1">Responsable</label>
                  <input
                    type="text"
                    value={draftResponsible}
                    onChange={(e) => setDraftResponsible(e.target.value)}
                    className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#344054] mb-1">Échéance</label>
                  <input
                    type="date"
                    value={draftDueDate}
                    onChange={(e) => setDraftDueDate(e.target.value)}
                    className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] font-mono"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Enregistrer la qualification
              </button>
            </div>
          </form>
        </section>
      )}

      {tab === 'alerts' && (
        <div className="space-y-6">
          {/* Qualified Alerts */}
          <section className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E7EC]">
              <h2 className="text-base font-semibold text-[#111827]">
                Alertes enregistrées & suivies ({alerts.length})
              </h2>
            </div>

            {alerts.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#667085]">
                Aucune alerte encore enregistrée. Qualifiez un écart détecté ci-dessous.
              </div>
            ) : (
              <div className="divide-y divide-[#EAECF0]">
                {alerts.map((a) => {
                  const locked = a.status === 'closed';
                  return (
                    <div key={a.id} className="p-5 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      <div className="space-y-1.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-[#111827]">{a.trapCode}</span>
                          <span className="text-[#98A2B3]">·</span>
                          <span className="text-[#475467]">{a.zoneName || 'Zone'}</span>
                          <span className="text-[#98A2B3]">·</span>
                          <span className="font-mono tabular-nums text-[#667085]">{formatLongDate(a.date)}</span>
                          <span className="text-[#98A2B3]">·</span>
                          <AlertStatusText value={a.status} />
                        </div>
                        <p className="text-xs font-mono tabular-nums text-[#475467]">
                          Captures observées : <strong className="text-[#111827]">{a.observedCount}</strong> / Attendu météo : {a.expectedCount}
                        </p>
                        {locked ? (
                          <p className="text-[13px] text-[#344054]">{a.rootCause || '—'}</p>
                        ) : (
                          <textarea
                            rows={2}
                            value={alertNotesEdit[a.id] ?? a.rootCause ?? ''}
                            onChange={(e) => setAlertNotesEdit((p) => ({ ...p, [a.id]: e.target.value }))}
                            onBlur={() => {
                              const next = alertNotesEdit[a.id];
                              if (next !== undefined && next !== (a.rootCause ?? '')) {
                                onUpdateAlert(a.id, { rootCause: next });
                              }
                            }}
                            placeholder="Documentez la cause racine…"
                            className="w-full border border-[#D0D5DD] rounded-md px-3 py-1.5 text-[13px] mt-1"
                          />
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          disabled={locked}
                          value={a.status}
                          onChange={(e) => onUpdateAlert(a.id, { status: e.target.value as AlertStatus })}
                          className="bg-white border border-[#D0D5DD] rounded-md px-3 py-1.5 text-xs font-medium text-[#111827] disabled:opacity-60 cursor-pointer"
                        >
                          {(Object.entries(ALERT_STATUS_LABELS) as [AlertStatus, string][]).map(([k, v]) => (
                            <option key={k} value={k}>{v}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Detected Unqualified Anomalies */}
          <section className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#111827]">
                  Nouveaux écarts détectés ({unqualifiedAnomalies.length})
                </h2>
                <p className="text-xs text-[#667085] mt-0.5">
                  Relevés classés « Pic anormal » ou « À surveiller » non encore qualifiés.
                </p>
              </div>
              <div className="inline-flex items-center p-0.5 bg-[#F2F4F7] rounded-md">
                {(['all', 'abnormal', 'warning'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setFilterMode(m)}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                      filterMode === m ? 'bg-white text-[#111827] shadow-xs' : 'text-[#667085]'
                    }`}
                  >
                    {m === 'all' ? 'Tous' : m === 'abnormal' ? 'Anormaux' : 'À surveiller'}
                  </button>
                ))}
              </div>
            </div>

            {unqualifiedAnomalies.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#15803D]">
                Tous les écarts détectés ont été traités ou aucun écart n’est présent sur cette période.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#E4E7EC] text-xs font-medium text-[#667085]">
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Piège / Zone</th>
                      <th className="py-2.5 px-4 text-right">Obs. / Att.</th>
                      <th className="py-2.5 px-4">Diagnostic</th>
                      <th className="py-2.5 px-4">Piste d’investigation</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECF0]">
                    {unqualifiedAnomalies.slice(0, 20).map((r) => (
                      <tr key={r.id} className="hover:bg-[#F9FAFB]">
                        <td className="py-3 px-4 font-mono tabular-nums text-xs whitespace-nowrap">{formatLongDate(r.date)}</td>
                        <td className="py-3 px-4">
                          <div className="font-mono font-semibold text-xs">{r.trapCode}</div>
                          <div className="text-xs text-[#667085]">{r.resolvedZoneName}</div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <strong>{r.count}</strong> / {r.expectedCount}
                        </td>
                        <td className="py-3 px-4"><ClassificationText value={r.classification} /></td>
                        <td className="py-3 px-4 text-xs text-[#475467] max-w-xs">{r.hypothesis}</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleQuickQualify(r)}
                            className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer whitespace-nowrap"
                          >
                            Ouvrir l’alerte
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'capas' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E7EC]">
              <h2 className="text-base font-semibold text-[#111827]">
                Plan d’actions correctives et préventives ({capas.length})
              </h2>
            </div>

            {capas.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#667085]">
                Aucune action CAPA enregistrée pour ce site.
              </div>
            ) : (
              <div className="divide-y divide-[#EAECF0]">
                {capas.map((c) => {
                  const locked = c.status === 'closed';
                  return (
                    <div key={c.id} className="p-5 space-y-3">
                      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                        <div className="space-y-1 max-w-2xl">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085]">
                            <span>{CAPA_TYPE_LABELS[c.actionType]}</span>
                            <span>·</span>
                            <span>{CAPA_CATEGORY_LABELS[c.category]}</span>
                            {c.standardRef && (
                              <>
                                <span>·</span>
                                <span>{c.standardRef}</span>
                              </>
                            )}
                            <span>·</span>
                            <CapaStatusText value={c.status} />
                          </div>
                          <h3 className="text-sm font-semibold text-[#111827]">{c.title}</h3>
                          {c.description && <p className="text-xs text-[#475467]">{c.description}</p>}
                          <p className="text-xs text-[#667085] font-mono tabular-nums">
                            {c.zoneName ? `${c.zoneName} · ` : ''}
                            Responsable : {c.responsibleName} · Échéance : {formatLongDate(c.dueDate)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            disabled={locked}
                            value={c.status}
                            onChange={(e) =>
                              onUpdateCapa(c.id, {
                                status: e.target.value as CapaStatus,
                                effectivenessVerified: e.target.value === 'verified' || e.target.value === 'closed' ? true : c.effectivenessVerified,
                              })
                            }
                            className="bg-white border border-[#D0D5DD] rounded-md px-3 py-1.5 text-xs font-medium text-[#111827] disabled:opacity-60 cursor-pointer"
                          >
                            {(Object.entries(CAPA_STATUS_LABELS) as [CapaStatus, string][]).map(([k, v]) => (
                              <option key={k} value={k}>{v}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteCapa({ id: c.id, title: c.title })}
                            aria-label={`Supprimer ${c.title}`}
                            className="p-1.5 text-[#667085] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {locked ? (
                        <p className="text-xs text-[#344054] bg-[#F9FAFB] border border-[#EAECF0] rounded px-3 py-2">
                          Preuve / vérification d’efficacité : {c.evidenceNote || 'Clôturée et vérifiée.'}
                        </p>
                      ) : (
                        <input
                          type="text"
                          value={capaEvidenceEdit[c.id] ?? c.evidenceNote ?? ''}
                          onChange={(e) => setCapaEvidenceEdit((p) => ({ ...p, [c.id]: e.target.value }))}
                          onBlur={() => {
                            const next = capaEvidenceEdit[c.id];
                            if (next !== undefined && next !== (c.evidenceNote ?? '')) {
                              onUpdateCapa(c.id, { evidenceNote: next });
                            }
                          }}
                          placeholder="Preuve de réalisation / réf. bon d’intervention / vérification d’efficacité…"
                          className="w-full border border-[#D0D5DD] rounded-md px-3 py-1.5 text-xs"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Add CAPA Form */}
          <section className="bg-white border border-[#E4E7EC] rounded-lg p-6">
            <h2 className="text-base font-semibold text-[#111827] mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#0F766E]" />
              Nouvelle action corrective ou préventive
            </h2>
            <form onSubmit={handleAddCapa} className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#344054] mb-1">Intitulé de l’action *</label>
                <input
                  type="text"
                  required
                  value={capaTitle}
                  onChange={(e) => setCapaTitle(e.target.value)}
                  placeholder="ex. Remplacement brosse bas de porte quai n°1"
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">Type d’action</label>
                <select
                  value={capaType}
                  onChange={(e) => setCapaType(e.target.value as CapaActionType)}
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                >
                  {(Object.entries(CAPA_TYPE_LABELS) as [CapaActionType, string][]).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">Catégorie</label>
                <select
                  value={capaCategory}
                  onChange={(e) => setCapaCategory(e.target.value as CapaCategory)}
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                >
                  {(Object.entries(CAPA_CATEGORY_LABELS) as [CapaCategory, string][]).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">Zone concernée</label>
                <select
                  value={capaZone}
                  onChange={(e) => setCapaZone(e.target.value)}
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                >
                  <option value="">Tout le site</option>
                  {zones.map((z) => <option key={z.id} value={z.name}>{z.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">Responsable *</label>
                <input
                  type="text"
                  required
                  value={capaOwner}
                  onChange={(e) => setCapaOwner(e.target.value)}
                  placeholder="ex. Responsable Maintenance"
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">Échéance *</label>
                <input
                  type="date"
                  required
                  value={capaDue}
                  onChange={(e) => setCapaDue(e.target.value)}
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#344054] mb-1">Description / Détail</label>
                <input
                  type="text"
                  value={capaDesc}
                  onChange={(e) => setCapaDesc(e.target.value)}
                  placeholder="Actions précises attendues et critères d’acceptation"
                  className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
                />
              </div>
              <div className="md:col-span-3 flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <input
                  type="text"
                  value={capaEvidence}
                  onChange={(e) => setCapaEvidence(e.target.value)}
                  placeholder="Référence preuve / bon de travaux (optionnel)"
                  className="flex-1 border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
                />
                <button
                  type="submit"
                  disabled={!site}
                  className="px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  Créer l’action CAPA
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={pendingDeleteCapa !== null}
        title={`Supprimer la CAPA « ${pendingDeleteCapa?.title ?? ''} » ?`}
        message="L’action corrective/préventive et son suivi d’effectivité seront supprimés. Vous pourrez annuler pendant 30 secondes."
        confirmLabel="Supprimer la CAPA"
        onConfirm={() => {
          if (pendingDeleteCapa) onDeleteCapa(pendingDeleteCapa.id);
          setPendingDeleteCapa(null);
        }}
        onCancel={() => setPendingDeleteCapa(null)}
      />
    </div>
  );
}
