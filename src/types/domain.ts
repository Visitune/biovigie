export type ProfileType = 'quality_manager' | 'pest_provider' | 'consultant';

export type FoodSafetyStandard =
  | 'BRCGS v9'
  | 'IFS Food v8'
  | 'FSSC 22000 v6'
  | 'ISO 22000:2018'
  | 'AIB International';

export type SensitivityMode = 'strict' | 'balanced' | 'permissive';

export type ZoneCategory =
  | 'high_care'
  | 'production'
  | 'storage_raw'
  | 'storage_packaging'
  | 'reception'
  | 'expedition'
  | 'utility'
  | 'exterior';

export type ZoneCriticality = 'critical' | 'high' | 'medium' | 'low';

export type TrapType =
  | 'deiv'
  | 'pheromone'
  | 'sticky'
  | 'drain_trap'
  | 'food_bait'
  | 'monitoring';

export type TrapStatus = 'active' | 'maintenance' | 'inactive';

export type AnomalyClassification =
  | 'normal'
  | 'meteo_expected'
  | 'warning'
  | 'abnormal';

export type AlertSeverity = 'warning' | 'critical';
export type AlertStatus = 'open' | 'investigating' | 'capa_linked' | 'closed';

export type CapaActionType = 'immediate' | 'corrective' | 'preventive';
export type CapaCategory =
  | 'proofing'
  | 'hygiene'
  | 'raw_material'
  | 'trap_layout'
  | 'provider_treatment'
  | 'training'
  | 'other';
export type CapaStatus = 'open' | 'in_progress' | 'verified' | 'closed';

export type DateFormatOption = 'auto' | 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';

export type ViewId =
  | 'overview'
  | 'correlation'
  | 'import'
  | 'zones'
  | 'alerts'
  | 'audit'
  | 'guide'
  | 'settings';

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  profileType: ProfileType;
  companyName?: string;
  defaultStandard: FoodSafetyStandard;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Site {
  id: string;
  ownerId: string;
  name: string;
  code?: string;
  activityPresetId: string;
  activityLabel?: string;
  city: string;
  country?: string;
  latitude: number;
  longitude: number;
  primaryStandard: FoodSafetyStandard;
  providerName?: string;
  sensitivity: SensitivityMode;
  baselineWindowWeeks: number;
  defaultLagDays: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Zone {
  id: string;
  ownerId: string;
  siteId: string;
  name: string;
  category: ZoneCategory;
  criticality: ZoneCriticality;
  thresholdMultiplier: number;
  description?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Trap {
  id: string;
  ownerId: string;
  siteId: string;
  zoneId: string;
  code: string;
  trapType: TrapType;
  targetGroup: string;
  locationNote?: string;
  status: TrapStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reading {
  id: string;
  ownerId: string;
  siteId: string;
  trapCode: string;
  zoneId?: string;
  zoneName?: string;
  date: string; // YYYY-MM-DD
  count: number;
  insectGroup: string;
  providerName?: string;
  notes?: string;
  createdAt?: unknown;
}

export interface WeatherDay {
  date: string; // YYYY-MM-DD
  ownerId?: string;
  siteId?: string;
  tempMeanC: number;
  tempMaxC: number;
  tempMinC: number;
  humidityPct: number;
  precipMm: number;
  windKmh: number;
  updatedAt?: unknown;
}

export interface InsectGroupConfig {
  id: string;
  ownerId: string;
  name: string;
  shortCode: string;
  color: string;
  baseTempC: number;
  optTempMin: number;
  optTempMax: number;
  humiditySensitivity: number; // -2 to 3
  rainSensitivity: number; // -2 to 3
  windSensitivity: number; // -3 to 2
  typicalLagDays: number; // 0 to 42
  warningThreshold: number;
  criticalThreshold: number;
  updatedAt?: unknown;
}

export interface AlertRecord {
  id: string;
  ownerId: string;
  siteId: string;
  readingKey: string;
  trapCode: string;
  zoneName?: string;
  date: string;
  insectGroup: string;
  observedCount: number;
  expectedCount: number;
  severity: AlertSeverity;
  status: AlertStatus;
  rootCause?: string;
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CapaAction {
  id: string;
  ownerId: string;
  siteId: string;
  alertId?: string;
  title: string;
  description?: string;
  actionType: CapaActionType;
  category: CapaCategory;
  zoneName?: string;
  responsibleName: string;
  dueDate: string;
  status: CapaStatus;
  standardRef?: string;
  evidenceNote?: string;
  effectivenessVerified?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ImportProfile {
  id: string;
  ownerId: string;
  name: string;
  providerName: string;
  delimiter: string;
  dateFormat: DateFormatOption;
  trapCodeCol: string;
  dateCol: string;
  countCol: string;
  zoneCol?: string;
  insectGroupCol?: string;
  notesCol?: string;
  defaultInsectGroup: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EnrichedReading extends Reading {
  resolvedZoneName: string;
  zoneCategory: ZoneCategory;
  zoneCriticality: ZoneCriticality;
  insectGroupName: string;
  insectGroupColor: string;
  expectedCount: number;
  anomalyRatio: number;
  warningThresholdAdj: number;
  criticalThresholdAdj: number;
  classification: AnomalyClassification;
  lagDaysUsed: number;
  weatherAtLag: {
    tempMeanC: number | null;
    humidityPct: number | null;
    precipMm: number | null;
    windKmh: number | null;
    gddSum: number | null;
  };
  weatherAtDate: WeatherDay | null;
  hypothesis: string;
  readingKey: string;
}

export interface LagCorrelationRow {
  lagDays: number;
  sampleSize: number;
  tempCorr: number | null;
  humidityCorr: number | null;
  rainCorr: number | null;
  windCorr: number | null;
  gddCorr: number | null;
  compositeScore: number;
}

export type ForecastRisk = 'low' | 'medium' | 'high';

/** Projection d'activité insectes pour un jour de prévision météo (7 jours). */
export interface ActivityForecastDay {
  date: string; // YYYY-MM-DD
  label: string; // date courte affichable
  predicted: number; // captures totales attendues (tous groupes)
  baseline: number; // niveau habituel (médiane observée)
  warningRef: number; // seuil d'alerte agrégé (site)
  criticalRef: number; // seuil critique agrégé (site)
  risk: ForecastRisk;
  bioIndex: number; // indice biologique moyen (1 = neutre)
  driverGroup: string; // groupe dominant ce jour-là
  driverLagDays: number; // décalage biologique retenu pour ce groupe
  tempMeanC: number | null;
  precipMm: number | null;
  humidityPct: number | null;
  /** Nombre de relevés retenus pour calibrer le modèle (fenêtre glissante du site). */
  historyReadings: number;
  /** Niveau de confiance indicatif selon le volume d'historique exploité. */
  confidence: 'faible' | 'moyen' | 'élevé';
}

export interface ActivityPreset {
  id: string;
  label: string;
  description: string;
  defaultStandard: FoodSafetyStandard;
  defaultSensitivity: SensitivityMode;
  recommendedGroups: string[];
  defaultZones: {
    name: string;
    category: ZoneCategory;
    criticality: ZoneCriticality;
    thresholdMultiplier: number;
    description: string;
  }[];
}

export const PROFILE_TYPE_LABELS: Record<ProfileType, string> = {
  quality_manager: 'Responsable Qualité',
  pest_provider: 'Prestataire 3D',
  consultant: 'Consultant / Auditeur',
};

export const STANDARD_CLAUSE_MAP: Record<FoodSafetyStandard, string> = {
  'BRCGS v9': 'BRCGS Food v9 · Clause 4.14',
  'IFS Food v8': 'IFS Food v8 · Exigence 4.13',
  'FSSC 22000 v6': 'FSSC 22000 v6 · ISO/TS 22002-1 §12',
  'ISO 22000:2018': 'ISO 22000:2018 · PRP §8.2.4',
  'AIB International': 'AIB Consolidated · Catégorie 4',
};

export const ZONE_CATEGORY_LABELS: Record<ZoneCategory, string> = {
  high_care: 'Haute maîtrise / Zone propre',
  production: 'Production / Transformation',
  storage_raw: 'Stockage matières premières',
  storage_packaging: 'Stockage emballages',
  reception: 'Quais & Réception',
  expedition: 'Expédition & Logistique',
  utility: 'Locaux techniques / Drains',
  exterior: 'Périmètre extérieur',
};

export const ZONE_CRITICALITY_LABELS: Record<ZoneCriticality, string> = {
  critical: 'Critique',
  high: 'Élevée',
  medium: 'Modérée',
  low: 'Faible',
};

export const TRAP_TYPE_LABELS: Record<TrapType, string> = {
  deiv: 'DEIV (UV / Glue)',
  pheromone: 'Piège à phéromone',
  sticky: 'Plaque collante / Monitoring',
  drain_trap: 'Piège de drain / siphon',
  food_bait: 'Appât alimentaire / Attractif',
  monitoring: 'Témoin de détection',
};

export const TRAP_STATUS_LABELS: Record<TrapStatus, string> = {
  active: 'Actif',
  maintenance: 'Maintenance',
  inactive: 'Inactif',
};

export const CLASSIFICATION_LABELS: Record<AnomalyClassification, string> = {
  normal: 'Conforme',
  meteo_expected: 'Attendu (météo)',
  warning: 'À surveiller',
  abnormal: 'Pic anormal',
};

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  open: 'Ouverte',
  investigating: 'En investigation',
  capa_linked: 'CAPA liée',
  closed: 'Clôturée',
};

export const CAPA_TYPE_LABELS: Record<CapaActionType, string> = {
  immediate: 'Correction immédiate',
  corrective: 'Action corrective',
  preventive: 'Action préventive',
};

export const CAPA_CATEGORY_LABELS: Record<CapaCategory, string> = {
  proofing: 'Étanchéité / Proofing',
  hygiene: 'Hygiène & Nettoyage',
  raw_material: 'Contrôle matière première',
  trap_layout: 'Implantation pièges',
  provider_treatment: 'Intervention prestataire',
  training: 'Formation / Bonnes pratiques',
  other: 'Autre',
};

export const CAPA_STATUS_LABELS: Record<CapaStatus, string> = {
  open: 'Ouverte',
  in_progress: 'En cours',
  verified: 'Vérifiée',
  closed: 'Clôturée',
};

export const SENSITIVITY_LABELS: Record<SensitivityMode, string> = {
  strict: 'Strict (audits sensibles)',
  balanced: 'Équilibré (recommandé)',
  permissive: 'Souple (zones extérieures)',
};

export const BLUEPRINT_LIMITS = {
  siteNameMax: 140,
  zoneNameMax: 100,
  trapCodeMax: 48,
  notesMax: 400,
  rootCauseMax: 600,
  capaTitleMax: 160,
  capaDescMax: 1000,
  evidenceMax: 800,
  groupNameMax: 80,
  profileNameMax: 100,
} as const;
