import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import {
  TRAP_STATUS_LABELS,
  TRAP_TYPE_LABELS,
  ZONE_CATEGORY_LABELS,
  ZONE_CRITICALITY_LABELS,
  type EnrichedReading,
  type InsectGroupConfig,
  type Site,
  type Trap,
  type TrapStatus,
  type TrapType,
  type Zone,
  type ZoneCategory,
  type ZoneCriticality,
} from '../types/domain';

interface ZonesTrapsViewProps {
  site: Site | null;
  zones: Zone[];
  traps: Trap[];
  insectGroups: InsectGroupConfig[];
  enrichedReadings: EnrichedReading[];
  onCreateZone: (zone: Omit<Zone, 'id' | 'ownerId' | 'siteId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteZone: (zoneId: string) => Promise<void>;
  onCreateTrap: (trap: Omit<Trap, 'id' | 'ownerId' | 'siteId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteTrap: (trapId: string) => Promise<void>;
}

export function ZonesTrapsView({
  site,
  zones,
  traps,
  insectGroups,
  enrichedReadings,
  onCreateZone,
  onDeleteZone,
  onCreateTrap,
  onDeleteTrap,
}: ZonesTrapsViewProps) {
  const [zoneName, setZoneName] = useState('');
  const [zoneCategory, setZoneCategory] = useState<ZoneCategory>('production');
  const [zoneCrit, setZoneCrit] = useState<ZoneCriticality>('high');
  const [zoneMult, setZoneMult] = useState('0.9');
  const [zoneDesc, setZoneDesc] = useState('');

  const [trapCode, setTrapCode] = useState('');
  const [trapZoneId, setTrapZoneId] = useState(zones[0]?.id ?? '');
  const [trapType, setTrapType] = useState<TrapType>('deiv');
  const [trapTarget, setTrapTarget] = useState(insectGroups[0]?.id ?? 'mouches');
  const [trapStatus, setTrapStatus] = useState<TrapStatus>('active');
  const [trapNote, setTrapNote] = useState('');
  const [pendingDelete, setPendingDelete] = useState<
    { kind: 'zone' | 'trap'; id: string; label: string } | null
  >(null);

  const trapStats = useMemo(() => {
    const map = new Map<string, { total: number; count: number; abnormal: number }>();
    for (const r of enrichedReadings) {
      const curr = map.get(r.trapCode.toLowerCase()) ?? { total: 0, count: 0, abnormal: 0 };
      curr.total += r.count;
      curr.count += 1;
      if (r.classification === 'abnormal') curr.abnormal += 1;
      map.set(r.trapCode.toLowerCase(), curr);
    }
    return map;
  }, [enrichedReadings]);

  const handleAddZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!site || !zoneName.trim()) return;
    await onCreateZone({
      name: zoneName.trim(),
      category: zoneCategory,
      criticality: zoneCrit,
      thresholdMultiplier: Math.max(0.2, Math.min(5, Number(zoneMult) || 1)),
      description: zoneDesc.trim() || undefined,
    });
    setZoneName('');
    setZoneDesc('');
  };

  const handleAddTrap = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedZoneId = trapZoneId || zones[0]?.id || '';
    if (!site || !trapCode.trim() || !resolvedZoneId) return;
    await onCreateTrap({
      zoneId: resolvedZoneId,
      code: trapCode.trim(),
      trapType,
      targetGroup: trapTarget,
      locationNote: trapNote.trim() || undefined,
      status: trapStatus,
    });
    setTrapCode('');
    setTrapNote('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
          Zones d’hygiène & parc de pièges
        </h1>
        <p className="text-[13px] text-[#667085] mt-1">
          Adaptez les multiplicateurs de seuils par zone (ex. 0,6 en zone propre haute maîtrise, 1,5 en quai extérieur) et affectez chaque piège.
        </p>
      </div>

      {/* Zones Section */}
      <section className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC]">
          <h2 className="text-base font-semibold text-[#111827]">Zones surveillées ({zones.length})</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F9FAFB] text-xs font-medium text-[#667085]">
                <th className="py-2.5 px-5">Zone</th>
                <th className="py-2.5 px-4">Type d’atelier</th>
                <th className="py-2.5 px-4">Criticité</th>
                <th className="py-2.5 px-4 text-right">Coeff. seuil</th>
                <th className="py-2.5 px-4 text-right">Pièges</th>
                <th className="py-2.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAECF0]">
              {zones.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs text-[#667085]">
                    Aucune zone configurée pour ce site.
                  </td>
                </tr>
              ) : (
                zones.map((z) => {
                  const trapCount = traps.filter((t) => t.zoneId === z.id).length;
                  return (
                    <tr key={z.id} className="hover:bg-[#F9FAFB]">
                      <td className="py-3 px-5">
                        <div className="font-medium text-[#111827]">{z.name}</div>
                        {z.description && <div className="text-xs text-[#667085]">{z.description}</div>}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#475467]">{ZONE_CATEGORY_LABELS[z.category]}</td>
                      <td className="py-3 px-4 text-xs font-medium text-[#344054]">
                        {ZONE_CRITICALITY_LABELS[z.criticality]}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                        ×{z.thresholdMultiplier.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">{trapCount}</td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => setPendingDelete({ kind: 'zone', id: z.id, label: z.name })}
                          aria-label={`Supprimer ${z.name}`}
                          className="p-1.5 text-[#667085] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleAddZone} className="p-5 bg-[#F9FAFB] border-t border-[#E4E7EC] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-[#344054] mb-1">Nouvelle zone *</label>
            <input
              type="text"
              required
              value={zoneName}
              onChange={(e) => setZoneName(e.target.value)}
              placeholder="ex. Atelier conditionnement sec"
              className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Type</label>
            <select
              value={zoneCategory}
              onChange={(e) => setZoneCategory(e.target.value as ZoneCategory)}
              className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] cursor-pointer"
            >
              {(Object.entries(ZONE_CATEGORY_LABELS) as [ZoneCategory, string][]).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">Criticité</label>
              <select
                value={zoneCrit}
                onChange={(e) => setZoneCrit(e.target.value as ZoneCriticality)}
                className="w-full bg-white border border-[#D0D5DD] rounded-md px-2 py-2 text-xs cursor-pointer"
              >
                {(Object.entries(ZONE_CRITICALITY_LABELS) as [ZoneCriticality, string][]).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">Coeff.</label>
              <input
                type="number"
                step="0.05"
                min={0.2}
                max={5}
                value={zoneMult}
                onChange={(e) => setZoneMult(e.target.value)}
                className="w-full bg-white border border-[#D0D5DD] rounded-md px-2 py-2 text-xs font-mono tabular-nums"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={!site}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ajouter
          </button>
        </form>
      </section>

      {/* Traps Section */}
      <section className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC]">
          <h2 className="text-base font-semibold text-[#111827]">Pièges installés ({traps.length})</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F9FAFB] text-xs font-medium text-[#667085]">
                <th className="py-2.5 px-5">Code</th>
                <th className="py-2.5 px-4">Zone</th>
                <th className="py-2.5 px-4">Technologie</th>
                <th className="py-2.5 px-4">Cible</th>
                <th className="py-2.5 px-4 text-right">Captures</th>
                <th className="py-2.5 px-4">État</th>
                <th className="py-2.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAECF0]">
              {traps.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-xs text-[#667085]">
                    Aucun piège enregistré. Ajoutez-en ci-dessous.
                  </td>
                </tr>
              ) : (
                traps.map((t) => {
                  const zone = zones.find((z) => z.id === t.zoneId);
                  const stat = trapStats.get(t.code.toLowerCase());
                  const grp = insectGroups.find((g) => g.id === t.targetGroup);
                  return (
                    <tr key={t.id} className="hover:bg-[#F9FAFB]">
                      <td className="py-3 px-5">
                        <div className="font-mono font-semibold text-[#111827]">{t.code}</div>
                        {t.locationNote && <div className="text-xs text-[#667085]">{t.locationNote}</div>}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#475467]">{zone?.name ?? '—'}</td>
                      <td className="py-3 px-4 text-xs text-[#475467]">{TRAP_TYPE_LABELS[t.trapType]}</td>
                      <td className="py-3 px-4 text-xs text-[#344054]">{grp?.name.split(' ')[0] ?? t.targetGroup}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                        {stat ? stat.total : 0}
                        {stat && stat.abnormal > 0 && (
                          <span className="text-[#B91C1C] ml-1.5">· {stat.abnormal} pic</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#344054]">{TRAP_STATUS_LABELS[t.status]}</td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => setPendingDelete({ kind: 'trap', id: t.id, label: t.code })}
                          aria-label={`Supprimer ${t.code}`}
                          className="p-1.5 text-[#667085] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleAddTrap} className="p-5 bg-[#F9FAFB] border-t border-[#E4E7EC] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Code piège *</label>
            <input
              type="text"
              required
              value={trapCode}
              onChange={(e) => setTrapCode(e.target.value)}
              placeholder="DEIV-04"
              className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Zone *</label>
            <select
              value={trapZoneId || zones[0]?.id || ''}
              onChange={(e) => setTrapZoneId(e.target.value)}
              className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] cursor-pointer"
            >
              {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Type</label>
            <select
              value={trapType}
              onChange={(e) => setTrapType(e.target.value as TrapType)}
              className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] cursor-pointer"
            >
              {(Object.entries(TRAP_TYPE_LABELS) as [TrapType, string][]).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Groupe cible</label>
            <select
              value={trapTarget}
              onChange={(e) => setTrapTarget(e.target.value)}
              className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] cursor-pointer"
            >
              {insectGroups.map((g) => <option key={g.id} value={g.id}>{g.name.split(' ')[0]}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Statut</label>
            <select
              value={trapStatus}
              onChange={(e) => setTrapStatus(e.target.value as TrapStatus)}
              className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] cursor-pointer"
            >
              {(Object.entries(TRAP_STATUS_LABELS) as [TrapStatus, string][]).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={!site || zones.length === 0}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ajouter
          </button>
          <div className="sm:col-span-2 lg:col-span-6">
            <input
              type="text"
              value={trapNote}
              onChange={(e) => setTrapNote(e.target.value)}
              placeholder="Emplacement précis (ex. À droite de la porte sectionnelle n°2, hauteur 1,9m)"
              className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
            />
          </div>
        </form>
      </section>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={
          pendingDelete?.kind === 'zone'
            ? `Supprimer la zone « ${pendingDelete.label} » ?`
            : `Supprimer le piège « ${pendingDelete?.label ?? ''} » ?`
        }
        message={
          pendingDelete
            ? pendingDelete.kind === 'zone'
              ? (() => {
                  const codes = traps
                    .filter((t) => t.zoneId === pendingDelete.id)
                    .map((t) => t.code);
                  const nReadings = enrichedReadings.filter((r) => codes.includes(r.trapCode)).length;
                  return `La zone et ses ${codes.length} piège(s) seront supprimés, ainsi que ${nReadings} relevé(s) associés. Vous pourrez annuler pendant 30 secondes.`;
                })()
              : (() => {
                  const trap = traps.find((t) => t.id === pendingDelete.id);
                  const nReadings = enrichedReadings.filter(
                    (r) => trap !== undefined && r.trapCode === trap.code
                  ).length;
                  return `Le piège sera supprimé avec ses ${nReadings} relevé(s). Vous pourrez annuler pendant 30 secondes.`;
                })()
            : ''
        }
        confirmLabel="Supprimer"
        onConfirm={() => {
          if (!pendingDelete) return;
          if (pendingDelete.kind === 'zone') void onDeleteZone(pendingDelete.id);
          else void onDeleteTrap(pendingDelete.id);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
