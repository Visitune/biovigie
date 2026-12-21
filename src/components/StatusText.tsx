import {
  AlertTriangle,
  CheckCircle2,
  CloudSun,
  ShieldAlert,
} from 'lucide-react';
import {
  ALERT_STATUS_LABELS,
  CAPA_STATUS_LABELS,
  CLASSIFICATION_LABELS,
  type AlertStatus,
  type AnomalyClassification,
  type CapaStatus,
} from '../types/domain';

export function ClassificationText({ value }: { value: AnomalyClassification }) {
  if (value === 'abnormal') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        {CLASSIFICATION_LABELS[value]}
      </span>
    );
  }
  if (value === 'warning') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        {CLASSIFICATION_LABELS[value]}
      </span>
    );
  }
  if (value === 'meteo_expected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0369A1] whitespace-nowrap">
        <CloudSun className="w-3.5 h-3.5 shrink-0" />
        {CLASSIFICATION_LABELS[value]}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D] whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      {CLASSIFICATION_LABELS[value]}
    </span>
  );
}

export function AlertStatusText({ value }: { value: AlertStatus }) {
  const color =
    value === 'open'
      ? 'text-[#B91C1C]'
      : value === 'investigating'
      ? 'text-[#B45309]'
      : value === 'capa_linked'
      ? 'text-[#0369A1]'
      : 'text-[#15803D]';
  return <span className={`text-xs font-medium whitespace-nowrap ${color}`}>{ALERT_STATUS_LABELS[value]}</span>;
}

export function CapaStatusText({ value }: { value: CapaStatus }) {
  const color =
    value === 'open'
      ? 'text-[#B91C1C]'
      : value === 'in_progress'
      ? 'text-[#B45309]'
      : value === 'verified'
      ? 'text-[#0369A1]'
      : 'text-[#15803D]';
  return <span className={`text-xs font-medium whitespace-nowrap ${color}`}>{CAPA_STATUS_LABELS[value]}</span>;
}
