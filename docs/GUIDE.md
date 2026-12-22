# BioVigie — Guide d'utilisation

Ce guide explique comment prendre en main l'application : charger les données de démonstration,
comprendre d'où viennent les données météo, et utiliser les analyses de corrélation et la
prévision d'activité.

> 💡 Ce guide est aussi consultable **dans l'application** : barre latérale ›
> *Guide d'utilisation*.

---

## 1. Qu'est-ce que BioVigie ?

BioVigie est un outil de **suivi des pièges à insectes** et d'**analyse de corrélation météo**
pour la sécurité des aliments (BRCGS Food v9, IFS Food v8, FSSC 22000 v6, ISO 22000:2018).

Points clés :

- **Aucun compte, aucun serveur** — l'application tourne entièrement dans votre navigateur.
- **Vos données restent sur votre appareil** (stockage local du navigateur).
- **Chaque écran a son propre lien** (`…/#/correlation`, `…/#/guide`) : favoris, retour
  arrière du navigateur et rafraîchissement restent sur l'écran affiché.
- La météo réelle vient de l'API publique **Open-Meteo** (gratuite, sans clé d'API), appelée
  directement depuis votre navigateur.

---

## 2. Premier lancement : le jeu de données de démonstration

Au tout premier lancement, BioVigie affiche automatiquement un **jeu de données de démonstration**
deux sites réels-semblables (boulangerie Cergy + conditionnement frais Lyon) :

- zones, pièges, 24 semaines de relevés, alertes et CAPA déjà renseignées ;
- la mention **« Aperçu interactif »** apparaît en haut de l'écran, et **« Données d'exemple »**
  dans la barre latérale : c'est le signal que vous n'êtes pas encore en mode « vos données ».

**À ce stade, rien n'est enregistré** : vous pouvez cliquer partout, modifier, supprimer —
le jeu de démonstration se recharge tel quel au prochain affichage.

### Explorer rapidement

| Écran | Ce que vous verrez |
|---|---|
| Tableau de bord | relevés enrichis, pics qualifiés, alertes/CAPA ouvertes |
| Corrélation météo | matrice de corrélation, facteur climatique dominant, **prévision 7 jours** |
| Import relevés | import CSV/Excel avec profils de colonnes réutilisables |
| Zones & Pièges | zones d'hygiène, criticité, multiplicateurs de seuil |
| Alertes & CAPA | qualification des pics, causes racines, actions correctives |
| Rapport d'audit | synthèse imprimable prête pour l'audit |
| Paramétrage | sites, groupes d'insectes, profils d'import, **données & sauvegarde** |

---

## 3. Passer du démonstration à vos vraies données

Deux voies :

### a) Repartir de zéro (recommandé pour un vrai usage)

1. Allez dans **Paramétrage › Sites & Activité**.
2. **Créer un site** : nom, code, ville (géocodage automatique), filière, référentiel, sensibilité.
   Les zones par défaut de la filière sont créées automatiquement.
3. Dès votre **première modification réelle** (création de site, import de relevés, modification de
   profil…), l'application bascule définitivement en **« Vos données »** : tout est alors
   sauvegardé automatiquement dans le navigateur.

### b) Garder l'exemple comme base de travail

Vous pouvez charger **une copie du site d'exemple dans vos données** :

**Paramétrage › Données & sauvegarde › « Charger un site d'exemple complet dans vos données »**
(le bouton apparaît une fois que vous avez vos propres données).

Le site d'exemple est alors copié avec de nouveaux identifiants : vous pouvez le renommer,
le modifier, l'enrichir — il devient une de vos données sauvegardées.

### Réinitialiser tout

**Paramétrage › Données & sauvegarde › « Tout effacer et recommencer »** efface le stockage local
et restaure le jeu de démonstration. **Action irréversible** : exportez d'abord une sauvegarde.

---

## 4. La météo : simulée ou réelle ?

### Dans la démonstration : météo **simulée**

Les 210 jours de météo du jeu de démonstration sont **générés par un algorithme** (courbe
saisonnière française, pluie et vent pseudo-aléatoires déterministes). C'est réaliste, mais
**ce ne sont pas des observations réelles**.

### Après synchronisation : météo **réelle**

Dans **Corrélation météo**, le bouton **« Synchroniser Open-Meteo »** télécharge les
**observations réelles** du site (coordonnées de votre ville) :

- température moyenne / max / min, humidité, pluie, vent — **archive-api.open-meteo.com**
  (données historiques réelles, jusqu'à la veille) ;
- les 2 derniers jours complétés par l'API de prévision.

**Comment savoir quelle météo j'ai ?** La carte « Couverture météo du site » et la section
**« Historique météo du site »** affichent un badge :

- 🟢 **Météo réelle Open-Meteo · le JJ/MM/AAAA** → observations réelles (après synchronisation) ;
- 🟠 **Météo simulée (jeu de démonstration)** → données générées pour la démonstration.

Aucune clé d'API n'est nécessaire, aucun compte, aucun serveur intermédiaire : le navigateur
appelle directement l'API publique Open-Meteo.

> **Astuce** : après avoir créé votre vrai site, cliquez d'abord sur « Synchroniser Open-Meteo »
> avant d'analyser les corrélations — les corrélations ne sont fiables qu'avec la vraie météo
> de votre zone.

L'**historique météo du site** (température, pluie, humidité + statistiques) est consultable
dès la synchronisation, **même sans aucun relevé insectes** : c'est le point de départ pour
valider que votre zone est bien couverte avant de charger vos données.

---

## 5. Corrélations météo

L'écran **Corrélation météo** répond à une question : *mes hausses d'insectes suivent-elles la
météo extérieure (avec décalage), ou trahissent-elles un foyer interne ?*

- **Matrice de corrélation de Pearson** : 5 variables météo × 5 décalages (J-0 à J-28).
  Un coefficient `r` proche de **+1** = les captures augmentent après une hausse du paramètre ;
  proche de **-1** = elles diminuent.
- **Facteur climatique dominant** : la variable et le décalage qui expliquent le mieux vos captures.
- **Dispersion** : nuage de points captures vs variable choisie ; les points rouges sont les
  dates comportant au moins un pic anormal non expliqué par la météo.

**Interprétation pratique** : une forte corrélation à J-14 signifie que ce qui se passe
aujourd'hui météo se verra dans vos pièges dans ~2 semaines (décalage biologique). Une
corrélation nulle avec des pics réels oriente vers un **foyer interne** (hygiène, matières
premières, entrées) plutôt que vers le climat.

---

## 6. Prévision d'activité — 7 jours (prédictif)

Toujours dans **Corrélation météo**, la section **« Prévision d'activité — 7 jours »** projette
votre activité insectes sur la semaine à venir.

### Comment l'utiliser

1. Cliquez sur **« Charger la prévision 7 jours »** (puis « Actualiser » pour la rafraîchir).
2. L'application récupère la **prévision météo réelle** d'Open-Meteo pour les 7 prochains jours
   aux coordonnées de votre site.
3. Elle applique votre **modèle calibré sur vos propres données** :
   - `prédiction = médiane des captures observées × indice bio`,
   - l'**indice bio** est calculé pour chaque jour avec la fenêtre météo à votre **décalage
     biologique mesuré** (température, humidité, pluie, vent) ;
   - le résultat est confronté aux **seuils d'alerte et critique** agrégés du site.

### Ce que vous obtenez

- **Une bannière d'analyse** : jour du pic attendu, nombre de captures attendues, seuil dépassé,
  groupe d'insectes moteur et son décalage, **nombre de relevés utilisés pour calibrer le modèle
  et niveau de confiance** (faible / moyen / élevé) ;
- **Un graphique** : activité prédite vs niveau habituel, avec la pluie prévue en barres ;
- **Un tableau jour par jour** : météo prévue, captures prédites, niveau habituel, groupe moteur,
  niveau de risque (Maîtrisé / À surveiller / Pic attendu).

### Limites à connaître

- Projection **indicative**, destinée à la **vigilance préventive** et à la planification des
  contrôles (renforcer les relevés avant un pic prévu) — elle ne remplace ni les relevés
  réglementaires ni le jugement de l'auditeur.
- Le modèle n'est calibré que sur la **fenêtre glissante du site** (8 semaines par défaut,
  réglable dans Paramétrage) : seuls les relevés récents pèsent dans la projection.
- La fiabilité dépend de la **qualité de votre historique** : au moins ~4 relevés par groupe
  d'insectes, et une **météo réelle synchronisée** (avec la météo simulée de la démo, la
  projection fonctionne mais sur des données générées). Le niveau de confiance affiché
  traduit ce volume de données (< 60 relevés : faible, < 150 : moyen, sinon élevé).
- Les prévisions météo au-delà de 5-7 jours deviennent incertaines : traitez le dernier jour
  avec prudence.

---

## 7. Importer vos relevés

**Import relevés** accepte les fichiers **CSV et Excel** :

1. Préparez votre fichier (colonnes : date, piège, zone, groupe d'insectes, nombre…).
2. Chargez-le : l'application propose une correspondance automatique des colonnes.
3. **Enregistrez un profil d'import** (par prestataire) : le mapping sera réutilisé au prochain
   import du même format.

---

## 8. Alertes & CAPA

Quand un pic est détecté (classification *anormal* ou *avertissement*) :

1. **Qualifier** le pic depuis le tableau de bord ou la vue Alertes.
2. Renseigner la **cause racine** (l'application propose une hypothèse diagnostique selon le
   groupe d'insectes et la zone).
3. Créer une **action corrective/préventive** avec responsable, échéance et **référence de clause**
   (BRCGS, IFS, FSSC…), puis vérifier son **effectivité**.

---

## 9. Sauvegarde : exporter / importer / réinitialiser

**Paramétrage › Données & sauvegarde** :

| Action | Effet |
|---|---|
| **Exporter mes données (.json)** | télécharge `biovigie-sauvegarde-AAAA-MM-JJ.json` (tout l'espace de travail) |
| **Importer une sauvegarde** | remplace **toutes** les données actuelles par celles du fichier |
| **Tout effacer et recommencer** | vide le stockage local et restaure la démonstration |

⚠️ **Vos données vivent uniquement dans le navigateur.** Effacer les données du site, vider le
cache ou changer d'appareil les fait disparaître. **Exportez régulièrement une sauvegarde** —
c'est le seul fichier à conserver précieusement.

**Rappel intégré** : si aucune sauvegarde n'a été exportée (ou si la dernière date de plus de
30 jours), une bannière bleue vous le rappelle en haut de l'écran avec un bouton
*Exporter maintenant*.

**Sécurités anti-mauvais clic** : toute suppression (site, zone, pièce, CAPA) et tout remplacement
de données par une sauvegarde passent par une **boîte de confirmation**, suivie d'une fenêtre
d'**annulation de 30 secondes** (bouton *Annuler* en bas de l'écran).

---

## 10. Installer l'application (PWA)

BioVigie est une PWA : elle peut être installée comme une vraie application.

- **Chrome / Edge (ordinateur)** : icône d'installation dans la barre d'adresse.
- **Android (Chrome)** : menu ⋮ › *Ajouter à l'écran d'accueil*.
- **iPhone / iPad (Safari)** : bouton Partager › *Sur l'écran d'accueil*.

L'essentiel de l'interface fonctionne hors ligne (coquille applicative en cache) ; la météo
réelle et la prévision nécessitent une connexion.

---

## 11. Confidentialité en résumé

- Aucun compte, aucun serveur BioVigie, aucun traceur.
- Données (sites, relevés, alertes, CAPA, météo) : **stockage local du navigateur uniquement**.
- Seuls appels réseau sortants : **Open-Meteo** (météo, géocodage — données de localisation de
  la ville saisie) et **Google Fonts** (polices).
- Le code est open sur GitHub : vous pouvez vérifier par vous-même.

---

## 12. Problèmes fréquents

| Symptôme | Cause / solution |
|---|---|
| « Météo simulée » affiché | vous n'avez pas encore cliqué sur *Synchroniser Open-Meteo* |
| Corrélation toujours à « — » | moins de 4 semaines de relevés couvertes par la météo |
| Prévision ne charge pas | pas de site actif, ou pas de connexion internet |
| « Stockage du navigateur plein » | exportez une sauvegarde puis effacez des données du navigateur |
| Tout a été perdu | sauvegarde absente : la démonstration revient ; pensez à exporter (§9) |
