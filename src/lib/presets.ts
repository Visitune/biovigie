import type {
  ActivityPreset,
  AlertRecord,
  CapaAction,
  ImportProfile,
  InsectGroupConfig,
  Reading,
  Site,
  Trap,
  WeatherDay,
  Zone,
} from '../types/domain';

export const DEFAULT_INSECT_GROUPS: InsectGroupConfig[] = [
  {
    id: 'mouches',
    ownerId: 'demo',
    name: 'Mouches domestiques & Diptères',
    shortCode: 'MOU',
    color: '#0F766E',
    baseTempC: 12,
    optTempMin: 20,
    optTempMax: 30,
    humiditySensitivity: 0.65,
    rainSensitivity: 0.25,
    windSensitivity: -0.45,
    typicalLagDays: 14,
    warningThreshold: 12,
    criticalThreshold: 25,
  },
  {
    id: 'mites',
    ownerId: 'demo',
    name: 'Mites alimentaires (Lépidoptères)',
    shortCode: 'MIT',
    color: '#B45309',
    baseTempC: 14,
    optTempMin: 22,
    optTempMax: 29,
    humiditySensitivity: 0.55,
    rainSensitivity: 0.05,
    windSensitivity: -0.1,
    typicalLagDays: 21,
    warningThreshold: 4,
    criticalThreshold: 8,
  },
  {
    id: 'drosophiles',
    ownerId: 'demo',
    name: 'Drosophiles & Mouches des fruits',
    shortCode: 'DRO',
    color: '#9333EA',
    baseTempC: 11,
    optTempMin: 19,
    optTempMax: 27,
    humiditySensitivity: 0.85,
    rainSensitivity: 0.45,
    windSensitivity: -0.35,
    typicalLagDays: 7,
    warningThreshold: 8,
    criticalThreshold: 18,
  },
  {
    id: 'moucherons_drains',
    ownerId: 'demo',
    name: 'Moucherons des drains (Psychodidés)',
    shortCode: 'PSY',
    color: '#0369A1',
    baseTempC: 10,
    optTempMin: 18,
    optTempMax: 26,
    humiditySensitivity: 0.9,
    rainSensitivity: 0.5,
    windSensitivity: -0.15,
    typicalLagDays: 7,
    warningThreshold: 6,
    criticalThreshold: 15,
  },
  {
    id: 'coleopteres',
    ownerId: 'demo',
    name: 'Coléoptères de denrées stockées',
    shortCode: 'COL',
    color: '#7C2D12',
    baseTempC: 15,
    optTempMin: 23,
    optTempMax: 32,
    humiditySensitivity: 0.4,
    rainSensitivity: 0.05,
    windSensitivity: -0.05,
    typicalLagDays: 28,
    warningThreshold: 3,
    criticalThreshold: 6,
  },
  {
    id: 'guepes',
    ownerId: 'demo',
    name: 'Guêpes & Frelons',
    shortCode: 'GUE',
    color: '#DC2626',
    baseTempC: 13,
    optTempMin: 22,
    optTempMax: 33,
    humiditySensitivity: -0.1,
    rainSensitivity: -0.35,
    windSensitivity: -0.4,
    typicalLagDays: 7,
    warningThreshold: 3,
    criticalThreshold: 7,
  },
  {
    id: 'moustiques',
    ownerId: 'demo',
    name: 'Moustiques & Insectes crépusculaires',
    shortCode: 'MST',
    color: '#475569',
    baseTempC: 10,
    optTempMin: 18,
    optTempMax: 28,
    humiditySensitivity: 0.9,
    rainSensitivity: 0.85,
    windSensitivity: -0.6,
    typicalLagDays: 14,
    warningThreshold: 10,
    criticalThreshold: 22,
  },
  {
    id: 'rampants',
    ownerId: 'demo',
    name: 'Blattes & Insectes rampants',
    shortCode: 'RAM',
    color: '#1E293B',
    baseTempC: 15,
    optTempMin: 22,
    optTempMax: 30,
    humiditySensitivity: 0.7,
    rainSensitivity: 0.2,
    windSensitivity: 0,
    typicalLagDays: 21,
    warningThreshold: 1,
    criticalThreshold: 3,
  },
];

export const ACTIVITY_PRESETS: ActivityPreset[] = [
  {
    id: 'bakery_milling',
    label: 'Boulangerie, Pâtisserie & Meunerie',
    description: 'Surveillance renforcée des mites alimentaires, coléoptères de silos et mouches autour des lignes de cuisson.',
    defaultStandard: 'BRCGS v9',
    defaultSensitivity: 'strict',
    recommendedGroups: ['mites', 'coleopteres', 'mouches', 'guepes'],
    defaultZones: [
      { name: 'Salle blanche refroidissement', category: 'high_care', criticality: 'critical', thresholdMultiplier: 0.6, description: 'Zone produit nu après cuisson — tolérance très stricte.' },
      { name: 'Ligne pétrissage & façonnage', category: 'production', criticality: 'high', thresholdMultiplier: 0.85, description: 'Ateliers de transformation farine et pâtes.' },
      { name: 'Silos & stockage farines', category: 'storage_raw', criticality: 'high', thresholdMultiplier: 0.8, description: 'Matières premières sèches sensibles aux pyrales et triboliums.' },
      { name: 'Quais réception MP', category: 'reception', criticality: 'medium', thresholdMultiplier: 1.35, description: 'Interface extérieur / intérieur, portes sectionnelles.' },
      { name: 'Stockage emballages', category: 'storage_packaging', criticality: 'medium', thresholdMultiplier: 1.1, description: 'Cartons et films alimentaires.' },
    ],
  },
  {
    id: 'dairy',
    label: 'Produits laitiers & Fromagerie',
    description: 'Vigilance forte sur les moucherons des drains, drosophiles et diptères en milieux humides.',
    defaultStandard: 'IFS Food v8',
    defaultSensitivity: 'strict',
    recommendedGroups: ['moucherons_drains', 'drosophiles', 'mouches'],
    defaultZones: [
      { name: 'Zone conditionnement frais', category: 'high_care', criticality: 'critical', thresholdMultiplier: 0.55, description: 'Zone haute maîtrise à température dirigée.' },
      { name: 'Atelier fabrication / caillage', category: 'production', criticality: 'high', thresholdMultiplier: 0.8, description: 'Humidité élevée et présence de caniveaux.' },
      { name: 'Zone lavage CIP & drains', category: 'utility', criticality: 'medium', thresholdMultiplier: 1.2, description: 'Surveillance des psychodidés.' },
      { name: 'Quais expédition réfrigérés', category: 'expedition', criticality: 'medium', thresholdMultiplier: 1.3, description: 'SAS de chargement.' },
    ],
  },
  {
    id: 'meat_deli',
    label: 'Viandes, Volailles & Salaisons',
    description: 'Tolérance zéro diptères en zones nues et contrôle strict des SAS réception/déchets.',
    defaultStandard: 'BRCGS v9',
    defaultSensitivity: 'strict',
    recommendedGroups: ['mouches', 'moucherons_drains', 'guepes', 'rampants'],
    defaultZones: [
      { name: 'Salle de tranchage', category: 'high_care', criticality: 'critical', thresholdMultiplier: 0.5, description: 'Zone prête à consommer.' },
      { name: 'Atelier découpe & préparation', category: 'production', criticality: 'high', thresholdMultiplier: 0.75, description: 'Zone froide sous maîtrise continue.' },
      { name: 'Local déchets & sous-produits', category: 'exterior', criticality: 'low', thresholdMultiplier: 1.8, description: 'Zone tampon extérieure réfrigérée.' },
      { name: 'Réception carcasses & MP', category: 'reception', criticality: 'medium', thresholdMultiplier: 1.25, description: 'Sas d’entrée.' },
    ],
  },
  {
    id: 'beverages',
    label: 'Boissons, Brasseries & Embouteillage',
    description: 'Suivi prioritaire des drosophiles, guêpes attirées par le sucre et moucherons.',
    defaultStandard: 'FSSC 22000 v6',
    defaultSensitivity: 'balanced',
    recommendedGroups: ['drosophiles', 'guepes', 'mouches', 'moustiques'],
    defaultZones: [
      { name: 'Salle d’embouteillage', category: 'high_care', criticality: 'critical', thresholdMultiplier: 0.65, description: 'Zone remplissage protégée.' },
      { name: 'Siroperie & mélange', category: 'production', criticality: 'high', thresholdMultiplier: 0.85, description: 'Fort attrait sucré pour drosophiles et guêpes.' },
      { name: 'Hall fûts & consignes', category: 'reception', criticality: 'medium', thresholdMultiplier: 1.5, description: 'Zone exposée aux résidus sucrés.' },
    ],
  },
  {
    id: 'dry_logistics',
    label: 'Logistique & Entreposage sec',
    description: 'Surveillance des insectes des denrées stockées (mites, coléoptères) et des entrées quais.',
    defaultStandard: 'IFS Food v8',
    defaultSensitivity: 'balanced',
    recommendedGroups: ['mites', 'coleopteres', 'mouches', 'rampants'],
    defaultZones: [
      { name: 'Cellule vrac & matières sèches', category: 'storage_raw', criticality: 'high', thresholdMultiplier: 0.85, description: 'Suivi phéromone hebdomadaire.' },
      { name: 'Allées préparation commandes', category: 'expedition', criticality: 'medium', thresholdMultiplier: 1.2, description: 'Circulation chariots.' },
      { name: 'Quais poids lourds', category: 'reception', criticality: 'medium', thresholdMultiplier: 1.5, description: 'Éclairages et ouvertures fréquentes.' },
    ],
  },
  {
    id: 'fresh_produce',
    label: 'Fruits & Légumes (IVe gamme)',
    description: 'Forte sensibilité saisonnière aux drosophiles, moucherons et mouches extérieures.',
    defaultStandard: 'FSSC 22000 v6',
    defaultSensitivity: 'balanced',
    recommendedGroups: ['drosophiles', 'mouches', 'moucherons_drains', 'moustiques'],
    defaultZones: [
      { name: 'Ligne lavage & essorage', category: 'high_care', criticality: 'critical', thresholdMultiplier: 0.7, description: 'Produit prêt à l’emploi.' },
      { name: 'Parage & découpe', category: 'production', criticality: 'high', thresholdMultiplier: 0.9, description: 'Présence d’effluves végétaux attractifs.' },
      { name: 'Réception palettes agricoles', category: 'reception', criticality: 'low', thresholdMultiplier: 1.8, description: 'Charge entrante dépendante des conditions météo.' },
    ],
  },
  {
    id: 'catering_ready_meals',
    label: 'Plats cuisinés & Traiteur industriel',
    description: 'Double contrôle zone chaude/froide, drains et matières premières diverses.',
    defaultStandard: 'IFS Food v8',
    defaultSensitivity: 'strict',
    recommendedGroups: ['mouches', 'drosophiles', 'moucherons_drains', 'mites', 'rampants'],
    defaultZones: [
      { name: 'Zone d’assemblage à froid', category: 'high_care', criticality: 'critical', thresholdMultiplier: 0.55, description: 'Haute maîtrise microbiologique et corps étrangers.' },
      { name: 'Cuisine centrale & cuisson', category: 'production', criticality: 'high', thresholdMultiplier: 0.9, description: 'Flux chaleur/vapeur.' },
      { name: 'Réserve sèche & épices', category: 'storage_raw', criticality: 'high', thresholdMultiplier: 0.85, description: 'Risque pyrales et lasiodermes.' },
      { name: 'Laverie bacs', category: 'utility', criticality: 'medium', thresholdMultiplier: 1.25, description: 'Humidité permanente.' },
    ],
  },
  {
    id: 'confectionery',
    label: 'Chocolaterie, Confiserie & Biscuiterie',
    description: 'Surveillance critique de la mite du cacao (Ephestia), guêpes et fourmis.',
    defaultStandard: 'BRCGS v9',
    defaultSensitivity: 'strict',
    recommendedGroups: ['mites', 'coleopteres', 'guepes', 'mouches'],
    defaultZones: [
      { name: 'Salle tempérage & moulage', category: 'high_care', criticality: 'critical', thresholdMultiplier: 0.6, description: 'Environnement sec contrôlé.' },
      { name: 'Stockage fèves, fruits secs & cacao', category: 'storage_raw', criticality: 'critical', thresholdMultiplier: 0.65, description: 'Risque majeur d’infestation matière première.' },
      { name: 'Conditionnement primaire', category: 'production', criticality: 'high', thresholdMultiplier: 0.85, description: 'Contrôle DEIV hebdomadaire.' },
    ],
  },
];

export const DEFAULT_IMPORT_TEMPLATES: Omit<ImportProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>[] = [
  {
    name: 'Standard BioVigie (recommandé)',
    providerName: 'Générique',
    delimiter: ';',
    dateFormat: 'YYYY-MM-DD',
    trapCodeCol: 'code_piege',
    dateCol: 'date',
    countCol: 'captures',
    zoneCol: 'zone',
    insectGroupCol: 'groupe_insectes',
    notesCol: 'observations',
    defaultInsectGroup: 'mouches',
  },
  {
    name: 'Export Prestataire Type A (FR)',
    providerName: 'Prestataire 3D France',
    delimiter: ';',
    dateFormat: 'DD/MM/YYYY',
    trapCodeCol: 'Station',
    dateCol: 'Date visite',
    countCol: 'Nb insectes',
    zoneCol: 'Localisation',
    insectGroupCol: 'Espèce',
    notesCol: 'Commentaires',
    defaultInsectGroup: 'mouches',
  },
  {
    name: 'Export Tableur International (EN)',
    providerName: 'Global Pest Provider',
    delimiter: ',',
    dateFormat: 'YYYY-MM-DD',
    trapCodeCol: 'Trap ID',
    dateCol: 'Service Date',
    countCol: 'Total Count',
    zoneCol: 'Area',
    insectGroupCol: 'Pest Type',
    notesCol: 'Notes',
    defaultInsectGroup: 'mouches',
  },
];

export function generateDemoDataset() {
  const site1: Site = {
    id: 'demo-site-val-doise',
    ownerId: 'demo',
    name: "Usine Val d'Oise — Boulangerie & Viennoiserie",
    code: 'FR-VO-01',
    activityPresetId: 'bakery_milling',
    activityLabel: 'Boulangerie, Pâtisserie & Meunerie',
    city: 'Cergy',
    country: 'France',
    latitude: 49.0365,
    longitude: 2.0761,
    primaryStandard: 'BRCGS v9',
    providerName: 'SanitHygiène 3D',
    sensitivity: 'balanced',
    baselineWindowWeeks: 8,
    defaultLagDays: 14,
  };

  const site2: Site = {
    id: 'demo-site-lyon',
    ownerId: 'demo',
    name: 'Site Lyon Sud — Conditionnement Frais',
    code: 'FR-LY-02',
    activityPresetId: 'dairy',
    activityLabel: 'Produits laitiers & Fromagerie',
    city: 'Lyon',
    country: 'France',
    latitude: 45.764,
    longitude: 4.8357,
    primaryStandard: 'IFS Food v8',
    providerName: 'BioProtect Pro',
    sensitivity: 'strict',
    baselineWindowWeeks: 8,
    defaultLagDays: 7,
  };

  const zones: Zone[] = [
    {
      id: 'z-vo-hc',
      ownerId: 'demo',
      siteId: site1.id,
      name: 'Salle refroidissement (Zone propre)',
      category: 'high_care',
      criticality: 'critical',
      thresholdMultiplier: 0.65,
      description: 'Produits nus post-cuisson, surpression filtrée.',
    },
    {
      id: 'z-vo-prod',
      ownerId: 'demo',
      siteId: site1.id,
      name: 'Atelier pétrissage & lignes',
      category: 'production',
      criticality: 'high',
      thresholdMultiplier: 0.9,
      description: 'Lignes 1 à 3, forte activité farine.',
    },
    {
      id: 'z-vo-raw',
      ownerId: 'demo',
      siteId: site1.id,
      name: 'Stockage farines & silos',
      category: 'storage_raw',
      criticality: 'high',
      thresholdMultiplier: 0.85,
      description: 'Matières premières sèches et big-bags.',
    },
    {
      id: 'z-vo-rec',
      ownerId: 'demo',
      siteId: site1.id,
      name: 'Quais réception MP',
      category: 'reception',
      criticality: 'medium',
      thresholdMultiplier: 1.4,
      description: 'Portes rapides et SAS logistique.',
    },
    {
      id: 'z-ly-hc',
      ownerId: 'demo',
      siteId: site2.id,
      name: 'Salle conditionnement frais',
      category: 'high_care',
      criticality: 'critical',
      thresholdMultiplier: 0.6,
      description: 'Zone haute maîtrise à 6°C.',
    },
    {
      id: 'z-ly-dr',
      ownerId: 'demo',
      siteId: site2.id,
      name: 'Laverie & caniveaux',
      category: 'utility',
      criticality: 'medium',
      thresholdMultiplier: 1.2,
      description: 'Zone humide de nettoyage CIP.',
    },
  ];

  const traps: Trap[] = [
    { id: 't-1', ownerId: 'demo', siteId: site1.id, zoneId: 'z-vo-hc', code: 'DEIV-01', trapType: 'deiv', targetGroup: 'mouches', locationNote: 'Entrée salle refroidissement', status: 'active' },
    { id: 't-2', ownerId: 'demo', siteId: site1.id, zoneId: 'z-vo-prod', code: 'DEIV-02', trapType: 'deiv', targetGroup: 'mouches', locationNote: 'Milieu ligne 2', status: 'active' },
    { id: 't-3', ownerId: 'demo', siteId: site1.id, zoneId: 'z-vo-raw', code: 'PHER-01', trapType: 'pheromone', targetGroup: 'mites', locationNote: 'Silo farine T65', status: 'active' },
    { id: 't-4', ownerId: 'demo', siteId: site1.id, zoneId: 'z-vo-raw', code: 'PHER-02', trapType: 'pheromone', targetGroup: 'coleopteres', locationNote: 'Palette levures / fruits secs', status: 'active' },
    { id: 't-5', ownerId: 'demo', siteId: site1.id, zoneId: 'z-vo-rec', code: 'DEIV-03', trapType: 'deiv', targetGroup: 'mouches', locationNote: 'SAS quai n°1', status: 'active' },
    { id: 't-6', ownerId: 'demo', siteId: site1.id, zoneId: 'z-vo-rec', code: 'GUEP-01', trapType: 'food_bait', targetGroup: 'guepes', locationNote: 'Auvent extérieur quai 2', status: 'active' },
    { id: 't-7', ownerId: 'demo', siteId: site2.id, zoneId: 'z-ly-hc', code: 'LY-DEIV-01', trapType: 'deiv', targetGroup: 'mouches', locationNote: 'Sas entrée personnel', status: 'active' },
    { id: 't-8', ownerId: 'demo', siteId: site2.id, zoneId: 'z-ly-dr', code: 'LY-PSY-01', trapType: 'drain_trap', targetGroup: 'moucherons_drains', locationNote: 'Caniveau central zone CIP', status: 'active' },
  ];

  // Deterministic pseudo-random helper so demo data stays stable across refreshes
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Generate 210 days of realistic weather ending Dec 2026
  const endDate = new Date('2026-12-18T12:00:00Z');
  const weatherBySite: Record<string, WeatherDay[]> = {
    [site1.id]: [],
    [site2.id]: [],
  };

  for (let i = 210; i >= 0; i--) {
    const d = new Date(endDate);
    d.setUTCDate(d.getUTCDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const monthIdx = d.getUTCMonth(); // 0-11
    // Smooth French seasonal curve peaking in July/Aug
    const seasonal = Math.sin(((monthIdx - 3.2) / 12) * Math.PI * 2);

    const makeWeather = (tempOffset: number, humOffset: number): WeatherDay => {
      const mean = Math.round((13.5 + seasonal * 9.5 + tempOffset + (rand() - 0.5) * 4.5) * 10) / 10;
      const amp = 4.2 + rand() * 3.5;
      const humidity = Math.round(Math.min(96, Math.max(38, 69 - seasonal * 11 + humOffset + (rand() - 0.5) * 18)));
      const rainChance = rand();
      const precip = rainChance > 0.62 ? Math.round((rand() * 14 + 0.8) * 10) / 10 : 0;
      const wind = Math.round((11 + rand() * 18) * 10) / 10;
      return {
        date: iso,
        tempMeanC: mean,
        tempMaxC: Math.round((mean + amp) * 10) / 10,
        tempMinC: Math.round((mean - amp * 0.85) * 10) / 10,
        humidityPct: humidity,
        precipMm: precip,
        windKmh: wind,
      };
    };

    weatherBySite[site1.id].push(makeWeather(0, 2));
    weatherBySite[site2.id].push(makeWeather(1.8, -3));
  }

  // Generate 24 weekly readings per site spanning summer peak into autumn/winter
  const readings: Reading[] = [];
  const totalWeeks = 24;

  const wMap1 = new Map(weatherBySite[site1.id].map((w) => [w.date, w]));
  const wMap2 = new Map(weatherBySite[site2.id].map((w) => [w.date, w]));

  const getLaggedTemp = (wMap: Map<string, WeatherDay>, dateStr: string, lag: number) => {
    const dt = new Date(`${dateStr}T12:00:00Z`);
    let sum = 0;
    let cnt = 0;
    for (let k = lag; k < lag + 7; k++) {
      const p = new Date(dt);
      p.setUTCDate(p.getUTCDate() - k);
      const w = wMap.get(p.toISOString().slice(0, 10));
      if (w) {
        sum += w.tempMeanC;
        cnt++;
      }
    }
    return cnt > 0 ? sum / cnt : 15;
  };

  for (let w = totalWeeks - 1; w >= 0; w--) {
    const dt = new Date(endDate);
    dt.setUTCDate(dt.getUTCDate() - w * 7);
    const iso = dt.toISOString().slice(0, 10);

    const t14 = getLaggedTemp(wMap1, iso, 14);
    const t21 = getLaggedTemp(wMap1, iso, 21);
    const flyFactor = Math.max(0.25, (t14 - 8) / 12);
    const mothFactor = Math.max(0.2, (t21 - 10) / 11);

    // DEIV-03 (Quai réception - strongly weather driven!)
    const quaiExpected = Math.round(6 + flyFactor * 16 + (rand() - 0.5) * 4);
    readings.push({
      id: `r-vo-deiv3-${w}`,
      ownerId: 'demo',
      siteId: site1.id,
      trapCode: 'DEIV-03',
      zoneId: 'z-vo-rec',
      zoneName: 'Quais réception MP',
      date: iso,
      count: Math.max(1, quaiExpected + (w === 11 ? 5 : 0)),
      insectGroup: 'mouches',
      providerName: 'SanitHygiène 3D',
      notes: w === 11 ? 'Forte chaleur et livraisons répétées en journée.' : undefined,
    });

    // DEIV-02 (Atelier - mostly controlled, one abnormal spike at week 6)
    const prodCount =
      w === 6
        ? 29 // clear abnormal proofing issue!
        : w === 5
        ? 17
        : Math.max(0, Math.round(3 + flyFactor * 5.2 + (rand() - 0.5) * 2.5));
    readings.push({
      id: `r-vo-deiv2-${w}`,
      ownerId: 'demo',
      siteId: site1.id,
      trapCode: 'DEIV-02',
      zoneId: 'z-vo-prod',
      zoneName: 'Atelier pétrissage & lignes',
      date: iso,
      count: prodCount,
      insectGroup: 'mouches',
      providerName: 'SanitHygiène 3D',
      notes: w === 6 ? 'Défaut de fermeture constaté sur le rideau d’air ligne 2.' : undefined,
    });

    // DEIV-01 (Salle refroidissement - very low, strict)
    const hcCount = w === 14 ? 8 : Math.max(0, Math.round(0.8 + flyFactor * 1.4 + (rand() - 0.4) * 1.5));
    readings.push({
      id: `r-vo-deiv1-${w}`,
      ownerId: 'demo',
      siteId: site1.id,
      trapCode: 'DEIV-01',
      zoneId: 'z-vo-hc',
      zoneName: 'Salle refroidissement (Zone propre)',
      date: iso,
      count: hcCount,
      insectGroup: 'mouches',
      providerName: 'SanitHygiène 3D',
    });

    // PHER-01 (Stockage farines - Abnormal infestation spike in weeks 2 & 3!)
    const mothCount =
      w === 3
        ? 11
        : w === 2
        ? 14 // clearly abnormal internal/raw material outbreak in cool season!
        : w === 1
        ? 5
        : Math.max(0, Math.round(0.8 + mothFactor * 2.2 + (rand() - 0.5) * 1.2));
    readings.push({
      id: `r-vo-pher1-${w}`,
      ownerId: 'demo',
      siteId: site1.id,
      trapCode: 'PHER-01',
      zoneId: 'z-vo-raw',
      zoneName: 'Stockage farines & silos',
      date: iso,
      count: mothCount,
      insectGroup: 'mites',
      providerName: 'SanitHygiène 3D',
      notes: w === 2 ? 'Lot farine bio #F26-412 suspecté lors du contrôle visuel.' : undefined,
    });

    // Site 2: Lyon drain flies & flies
    const lyTemp7 = getLaggedTemp(wMap2, iso, 7);
    const lyFactor = Math.max(0.25, (lyTemp7 - 7) / 13);
    readings.push({
      id: `r-ly-psy1-${w}`,
      ownerId: 'demo',
      siteId: site2.id,
      trapCode: 'LY-PSY-01',
      zoneId: 'z-ly-dr',
      zoneName: 'Laverie & caniveaux',
      date: iso,
      count: w === 4 ? 22 : Math.max(0, Math.round(2 + lyFactor * 7 + (rand() - 0.5) * 3)),
      insectGroup: 'moucherons_drains',
      providerName: 'BioProtect Pro',
      notes: w === 4 ? 'Encrassement siphon zone lavage détecté.' : undefined,
    });
    readings.push({
      id: `r-ly-deiv1-${w}`,
      ownerId: 'demo',
      siteId: site2.id,
      trapCode: 'LY-DEIV-01',
      zoneId: 'z-ly-hc',
      zoneName: 'Salle conditionnement frais',
      date: iso,
      count: Math.max(0, Math.round(0.5 + lyFactor * 2.8 + (rand() - 0.5) * 1.5)),
      insectGroup: 'mouches',
      providerName: 'BioProtect Pro',
    });
  }

  const alerts: AlertRecord[] = [
    {
      id: 'demo-alert-1',
      ownerId: 'demo',
      siteId: site1.id,
      readingKey: `PHER-01_${readings.find((r) => r.id === 'r-vo-pher1-2')?.date}_mites`,
      trapCode: 'PHER-01',
      zoneName: 'Stockage farines & silos',
      date: readings.find((r) => r.id === 'r-vo-pher1-2')?.date ?? '2026-12-04',
      insectGroup: 'mites',
      observedCount: 14,
      expectedCount: 2,
      severity: 'critical',
      status: 'capa_linked',
      rootCause: 'Foyer interne suspecté lié au lot de farine bio #F26-412 réceptionné à température ambiante. Activité incompatible avec la baisse thermique extérieure (corrélation météo faible).',
    },
    {
      id: 'demo-alert-2',
      ownerId: 'demo',
      siteId: site1.id,
      readingKey: `DEIV-02_${readings.find((r) => r.id === 'r-vo-deiv2-6')?.date}_mouches`,
      trapCode: 'DEIV-02',
      zoneName: 'Atelier pétrissage & lignes',
      date: readings.find((r) => r.id === 'r-vo-deiv2-6')?.date ?? '2026-11-06',
      insectGroup: 'mouches',
      observedCount: 29,
      expectedCount: 7,
      severity: 'critical',
      status: 'investigating',
      rootCause: 'Défaut de fermeture du rideau d’air ligne 2 pendant les pics de livraison du mardi.',
    },
  ];

  const capas: CapaAction[] = [
    {
      id: 'demo-capa-1',
      ownerId: 'demo',
      siteId: site1.id,
      alertId: 'demo-alert-1',
      title: 'Isolement et tamisage du lot de farine bio #F26-412',
      description: 'Bloquer le lot en quarantaine, nettoyer les pieds de silos à l’aspirateur ATEX et renforcer la fréquence de contrôle phéromone pendant 4 semaines.',
      actionType: 'corrective',
      category: 'raw_material',
      zoneName: 'Stockage farines & silos',
      responsibleName: 'Claire Moreau (Qualité)',
      dueDate: '2026-12-28',
      status: 'in_progress',
      standardRef: 'BRCGS Food v9 · Clause 4.14.6',
      evidenceNote: 'Quarantaine enregistrée sous réf. NC-2026-084. Fournisseur notifié.',
      effectivenessVerified: false,
    },
    {
      id: 'demo-capa-2',
      ownerId: 'demo',
      siteId: site1.id,
      alertId: 'demo-alert-2',
      title: 'Réglage temporisation et maintenance rideau d’air Ligne 2',
      description: 'Intervention maintenance préventive sur le capteur de fin de course et vérification d’étanchéité des joints de porte.',
      actionType: 'corrective',
      category: 'proofing',
      zoneName: 'Atelier pétrissage & lignes',
      responsibleName: 'Thomas Garnier (Maintenance)',
      dueDate: '2026-11-22',
      status: 'closed',
      standardRef: 'BRCGS Food v9 · Clause 4.14.2',
      evidenceNote: 'Bon d’intervention #MNT-419. Baisse des captures observée dès S+2 (retour à 3 captures).',
      effectivenessVerified: true,
    },
    {
      id: 'demo-capa-3',
      ownerId: 'demo',
      siteId: site1.id,
      title: 'Doublage contrôle plaques phéromone avant période estivale',
      description: 'Passage de relevé bimensuel à hebdomadaire sur les zones stockage MP lorsque la température J-21 dépasse 19°C.',
      actionType: 'preventive',
      category: 'trap_layout',
      zoneName: 'Stockage farines & silos',
      responsibleName: 'SanitHygiène 3D',
      dueDate: '2027-04-15',
      status: 'open',
      standardRef: 'BRCGS Food v9 · Clause 4.14.4',
      evidenceNote: 'À valider lors de la revue annuelle nuisibles.',
      effectivenessVerified: false,
    },
  ];

  return {
    sites: [site1, site2],
    zones,
    traps,
    readings,
    weatherBySite,
    alerts,
    capas,
    insectGroups: DEFAULT_INSECT_GROUPS,
  };
}
