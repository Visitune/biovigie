# Spécification de sécurité Firestore — BioVigie

## 1. Invariants de données

1. **Isolation stricte par propriétaire (`ownerId`)** : chaque site, profil utilisateur, groupe d'insectes et profil d'import prestataire appartient à un `uid` authentifié et vérifié (`request.auth.token.email_verified == true` pour les écritures).
2. **Master Gate sur les sous-collections** : toute opération sur `/sites/{siteId}/{subcollection}/{docId}` vérifie que le document parent `/sites/{siteId}` existe et que `ownerId == request.auth.uid`.
3. **Immutabilité des champs clés** : `ownerId`, `siteId`, `createdAt` ne peuvent jamais être modifiés après création.
4. **Intégrité temporelle** : `createdAt` et `updatedAt` sont strictement validés contre `request.time`.
5. **Verrouillage des états terminaux** : une alerte `closed` ou une CAPA `closed` ne peut plus être modifiée par erreur.
6. **Protection PII** : `/users/{userId}` (contenant `email`) n'est lisible et modifiable que par son propre `uid`. Aucune lecture globale `allow read: if isSignedIn()`.
7. **Limitation de taille et protection des clés** : chaque champ chaîne possède un `.size()`, chaque ID respecte `isValidId()`, chaque écriture vérifie `hasAll` et `hasOnly` (création) ou `affectedKeys().hasOnly(...)` (mise à jour).

## 2. Les 12 payloads malveillants ("Dirty Dozen")

1. **Identity Spoofing sur site** : `POST /sites/s1` avec `ownerId: "victim-uid"` → `PERMISSION_DENIED`.
2. **Shadow Field Injection** : `POST /sites/s1` avec champ parasite `isVerified: true` → `PERMISSION_DENIED`.
3. **Email Unverified Write** : écriture avec `email_verified: false` → `PERMISSION_DENIED`.
4. **PII Leak Cross-User** : `GET /users/other-uid` par un autre utilisateur authentifié → `PERMISSION_DENIED`.
5. **Orphan Subcollection Write** : `POST /sites/nonexistent/readings/r1` → `PERMISSION_DENIED`.
6. **Cross-Tenant List Scraping** : `LIST /sites` sans filtre `ownerId == request.auth.uid` → `PERMISSION_DENIED`.
7. **ID Poisoning** : `POST /sites/<string de 500 chars>` → `PERMISSION_DENIED`.
8. **Client Timestamp Forgery** : `POST /sites/s1` avec `createdAt: "2020-01-01T00:00:00Z"` → `PERMISSION_DENIED`.
9. **Immutable Owner Swap** : `PATCH /sites/s1` modifiant `ownerId` → `PERMISSION_DENIED`.
10. **Negative Capture Count** : `POST /sites/s1/readings/r1` avec `count: -15` → `PERMISSION_DENIED`.
11. **Terminal State Bypass** : `PATCH /sites/s1/capas/c1` alors que `existing().status == "closed"` → `PERMISSION_DENIED`.
12. **Value Poisoning** : `PATCH /sites/s1/alerts/a1` injectant une chaîne de 5 000 caractères dans `rootCause` → `PERMISSION_DENIED`.

## 3. Matrice de contrôle

- Toutes les collections déclarées dans `firebase-blueprint.json` sont protégées par un `match` explicite.
- Un filet de sécurité `match /{document=**} { allow read, write: if false; }` figure en tête des règles.
- `eslint` avec `@firebase/eslint-plugin-security-rules` doit retourner 0 erreur avant déploiement.
