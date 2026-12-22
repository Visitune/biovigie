<div align="center">

# BioVigie

**Suivi des pièges à insectes & analyse de corrélation météo pour la sécurité des aliments**

BRCGS Food v9 · IFS Food v8 · FSSC 22000 v6 · ISO 22000:2018

</div>

---

BioVigie est une application web **sans serveur ni compte** : elle détecte les pics d'insectes
anormaux à la lumière des conditions météo, qualifie les anomalies et produit des analyses de
tendance prêtes pour l'audit (BRCGS, IFS, FSSC 22000, ISO 22000).

> 📖 **[Guide d'utilisation](docs/GUIDE.md)** — démarrage, jeu de démonstration, météo réelle ou
> simulée, corrélations, **prévision d'activité 7 jours**, sauvegarde, PWA.

## Fonctionnalités

- **Tableau de bord** — relevés enrichis, classifications d'anomalies, alertes et CAPA ouvertes
- **Corrélation météo** — synchronisation Open-Meteo (température, humidité, pluie, vent) et
  analyse de corrélation avec décalage (lag) réglable
- **Prévision d'activité 7 jours** — projection de l'activité insectes à partir des corrélations
  mesurées et de la prévision météo réelle (niveaux de risque, groupe moteur)
- **Import de relevés** — CSV / Excel avec profils de mapping réutilisables par prestataire
- **Zones & pièges** — zones d'hygiène, criticité, multiplicateurs de seuil, DEIV / phéromones /
  drain traps / appâts
- **Alertes & CAPA** — qualification des pics, causes racines, actions correctives et préventives
  avec référentiel de clause
- **Rapport d'audit** — synthèse imprimable prête pour l'audit
- **PWA** — installable sur téléphone / ordinateur, l'essentiel fonctionne hors ligne

## Où sont vos données ?

**Uniquement dans votre navigateur** (stockage local de l'appareil). Il n'y a ni compte, ni
serveur, ni transmission de données à un tiers.

⚠️ Conséquence : effacer les données du navigateur ou changer d'appareil efface tout.
**Pensez à exporter régulièrement une sauvegarde** : Paramétrage › Données & sauvegarde ›
*Exporter mes données (.json)*. Le même écran permet d'importer une sauvegarde ou de
réinitialiser l'application.

## Installation

Prérequis : Node.js ≥ 20

```bash
npm install        # installer les dépendances
npm run dev        # serveur de développement sur http://localhost:3000
npm run typecheck  # vérification TypeScript (mode strict)
npm run lint       # analyse du code (ESLint)
npm test           # tests unitaires (Vitest)
npm run build      # build de production dans dist/
npm run preview    # prévisualisation du build
```

Aucune clé d'API n'est requise : la météo vient d'[Open-Meteo](https://open-meteo.com/)
(gratuite, sans inscription, appelée directement depuis le navigateur).

## Déploiement sur GitHub Pages

Le déploiement est automatique : à chaque `push` sur `main`, GitHub Actions construit l'application
et la publie sur Pages.

1. Créer le dépôt GitHub `biovigie` et pousser le code :
   ```bash
   git remote add origin https://github.com/<votre-compte>/biovigie.git
   git push -u origin main
   ```
2. Dans le dépôt GitHub : **Settings › Pages › Source** = **GitHub Actions**.
3. Attendre la fin du workflow, puis ouvrir :
   `https://<votre-compte>.github.io/biovigie/`

Le build utilise `base: './'` : l'application fonctionne aussi bien à la racine d'un domaine que
dans un sous-dossier.

## Architecture

```
src/
├── App.tsx                 # état global, hydratation, sauvegarde automatique
├── components/             # vues (dashboard, corrélation, import, zones, alertes, audit, réglages)
├── lib/
│   ├── storage.ts          # contrat StorageAdapter + localStorage + export/import JSON
│   ├── analyticsEngine.ts  # enrichissement des relevés, corrélations, détection d'anomalies
│   ├── weatherService.ts   # géocodage + météo Open-Meteo
│   └── presets.ts          # filières, groupes d'insectes, jeu de démonstration
└── types/domain.ts         # modèle de données et libellés
public/
├── manifest.webmanifest    # manifeste PWA
├── sw.js                   # service worker (coquille en cache, API jamais interceptées)
└── icons/                  # icônes 192 / 512 / maskable / apple-touch / favicon
docs/
├── GUIDE.md                # guide d'utilisation (démo, météo réelle, prévision, sauvegarde)
├── PRD.md                  # spécification du produit
├── data-model.schema.json  # schéma du modèle de données
└── securite-historique-firestore.md  # spécification de sécurité (version historique, avant le retrait de Firebase)
```

Le stockage passe par un contrat `StorageAdapter` (`load` / `save` / `clear`) : une autre
implémentation (IndexedDB, espace cloud de l'utilisateur…) peut être ajoutée sans toucher aux écrans.

## Licence

Tous droits réservés.
