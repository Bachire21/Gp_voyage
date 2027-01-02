# GP Sénégal ↔ Maroc : application web (PWA)

Application de mise en relation entre voyageurs en avion (Dakar ↔ Casablanca) et personnes qui ont un colis à envoyer, facturé au kilo. Elle s'installe sur le téléphone comme une appli.

Tout ce qui suit fonctionne avec les plans gratuits de GitHub, Supabase et Vercel. Il n'y a aucun paiement à faire.

## Ce qui est inclus

| Page | Rôle |
| --- | --- |
| `/` | Recherche d'un voyageur par sens, date et poids |
| `/trajets` et `/trajets/[id]` | Résultats, fiche voyageur, demande d'envoi avec prix calculé |
| `/publier` | Publier un trajet (réservé aux voyageurs vérifiés) |
| `/messages` | Liste de vos conversations (une par demande de colis) |
| `/connexion` | Inscription, connexion, état de la vérification |
| `/verification` | Envoi de la pièce d'identité, du selfie et du billet d'avion |
| `/mes-colis` et `/mes-colis/[id]` | Suivi, acceptation, messagerie, code de livraison, avis, signalement |
| `/admin` | Validation des identités et signalements (administrateurs seulement) |

Le fichier `supabase/schema.sql` crée la base de données avec les règles de sécurité : chaque utilisateur ne voit que ses propres demandes et messages, le code de livraison n'est visible que par l'expéditeur, et les prix sont calculés côté serveur, pas dans le navigateur.

## Ce qui n'est PAS encore inclus

- **Le paiement en ligne et le séquestre.** Aujourd'hui, une demande est envoyée au voyageur sans paiement : l'argent n'est ni encaissé ni bloqué. Tant que ce n'est pas branché, ne présentez pas l'appli comme « paiement sécurisé ». Le choix du prestataire (Wave, Orange Money, CMI, un agrégateur panafricain…) dépend du pays d'immatriculation de votre structure.
- Les e-mails de notification et les notifications push.
- L'arabe, le wolof et l'anglais : l'interface est en français.
- Le texte juridique : conditions générales, politique de confidentialité et mentions légales sont à rédiger avec un professionnel avant l'ouverture au public.

## Mise en ligne, étape par étape

### 1. Créer la base de données (Supabase, gratuit)

1. Créez un compte sur supabase.com, puis un nouveau projet (choisissez une région proche, par exemple Paris).
2. Dans **Storage**, créez un bucket **privé** nommé `identity` (laissez « Public bucket » décoché).
3. Dans **SQL Editor**, ouvrez une nouvelle requête, collez tout le contenu de `supabase/schema.sql`, puis cliquez sur **Run**.
4. Créez le bucket de photos : **Storage → New bucket**, nom `avatars`, **Public bucket** activé, taille maximale 2 MB, types `image/jpeg, image/png, image/webp`.
5. Dans **SQL Editor**, exécutez ensuite `supabase/002_inscription.sql` (inscription Client / GP). Il peut aussi être lancé seul sur une base déjà créée, et relancé sans risque.
5b. Exécutez ensuite `supabase/003_google.sql` (connexion Google) puis `supabase/004_profils.sql` (profils, paramètres, profil public). Ils se relancent sans risque.
5c. Exécutez enfin `supabase/005_transport.sql` (suivi du colis : statuts récupéré / en transport / arrivé, historique, notifications réelles, annulation, incident, code de livraison à 6 chiffres limité à 5 essais). Il se relance sans risque.
5d. Exécutez `supabase/006_demande.sql` (demande complète : type, quantité, adresses, date souhaitée, destinataire protégé, photos dans le bucket privé `parcel-photos` créé par le script). Il se relance sans risque.
5e. Exécutez `supabase/007_mode_b.sql` (mode B : demandes ouvertes, propositions des GP, choix du client ; corrige aussi l'accès du client à sa propre demande sans trajet). Il se relance sans risque.
6. **Authentication → Providers → Email** : fixez la longueur minimale du mot de passe à 8 et activez les caractères requis (minuscule, majuscule, chiffre). Le formulaire les vérifie déjà, mais le serveur doit les imposer aussi.
4. Dans **Authentication > Providers > Email**, vous pouvez laisser la confirmation par e-mail activée (recommandé).
5. Dans **Project Settings > API**, notez l'URL du projet et la clé publique `anon`. Ne copiez jamais la clé `service_role` dans l'application.

### 2. Tester sur votre ordinateur (facultatif)

```bash
npm install
cp .env.example .env.local     # puis remplissez les deux valeurs
npm run dev
```

Ouvrez http://localhost:3000.

### 3. Mettre en ligne (Vercel, gratuit)

1. Envoyez ce dossier sur GitHub (compte gratuit, dépôt **privé**).
2. Sur vercel.com, choisissez **Add New > Project**, sélectionnez le dépôt.
3. Dans **Environment Variables**, ajoutez `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Cliquez sur **Deploy**. Vous obtenez une adresse du type `nom-du-projet.vercel.app`.
5. Dans Supabase, **Authentication > URL Configuration**, mettez cette adresse dans **Site URL**.

### 4. Créer le premier administrateur

1. Sur le site, créez votre compte et connectez-vous.
2. Dans Supabase > SQL Editor, exécutez (avec votre adresse) :

```sql
update profiles set role = 'admin'
where id = (select id from auth.users where email = 'vous@exemple.com');
```

3. Rechargez la page « Compte » : le bouton « Espace administration » apparaît.

### 5. Installer sur le téléphone

- Android (Chrome) : menu ⋮ puis « Installer l'application ».
- iPhone (Safari) : bouton Partager puis « Sur l'écran d'accueil ».

## Activer « Continuer avec Google » (gratuit)

Le code est prêt : il manque seulement la configuration chez Google et Supabase. **Aucune clé ne se met dans le code ni dans Vercel.** L'identifiant et le secret Google se saisissent uniquement dans Supabase.

1. Dans Supabase, exécutez `supabase/003_google.sql` (SQL Editor). Il peut être relancé sans risque.
2. Allez sur <https://console.cloud.google.com>, créez un projet (par exemple « SAMA-GP »).
3. **APIs & Services → OAuth consent screen** : type **External**, nom de l'application, e-mail d'assistance, e-mail de contact. Portées : `openid`, `email`, `profile` (aucune vérification Google n'est nécessaire pour ces portées). Cliquez ensuite sur **Publish app** : en mode « Testing », seuls 100 comptes de test peuvent se connecter.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID** : type **Web application**.
   - *Authorized JavaScript origins* : l'adresse de votre site (`https://gpvoyage-ten.vercel.app`).
   - *Authorized redirect URIs* : `https://zjlqrwxesubglbidiunb.supabase.co/auth/v1/callback`
   - Google affiche alors un **Client ID** et un **Client secret** : conservez-les, sans les partager.
5. Dans Supabase : **Authentication → Sign In / Providers → Google** : activez, collez le Client ID et le Client secret, enregistrez.
6. Supabase : **Authentication → URL Configuration** : *Site URL* = l'adresse de votre site ; *Redirect URLs* : ajoutez `https://gpvoyage-ten.vercel.app/**` (et `http://localhost:3000/**` pour les essais locaux).
7. Testez avec un vrai compte Google (voir la liste ci-dessous).

**Comptes existants :** Supabase relie automatiquement une connexion Google à un compte déjà créé avec la même adresse e-mail (un seul utilisateur, pas de doublon). Laissez la confirmation d'e-mail activée. Testez ce cas à la main : créez un compte par e-mail, confirmez-le, puis connectez-vous avec Google sur la même adresse et vérifiez qu'il n'y a qu'un utilisateur dans **Authentication → Users**.

**Règles appliquées côté serveur :** tout compte créé par Google est un compte Client avec le rôle utilisateur. Le rôle GP ne s'obtient qu'après vérification d'identité, et le rôle administrateur uniquement par la commande SQL du paragraphe « Premier administrateur ».

## Espace Administrateur et validation des comptes GP (`supabase/008_admin_gp.sql`)

1. Dans Supabase > SQL Editor (traduction du navigateur désactivée), exécuter `supabase/008_admin_gp.sql`.
2. Créer l'administrateur principal (aucun formulaire public ne peut le faire). Remplacer l'adresse :
   `update profiles set role='admin' where id=(select id from auth.users where email='ADRESSE_ADMIN');`
3. Se connecter avec ce compte, puis ouvrir `/admin`.
4. Un dossier GP se dépose sur `/dossier-gp` (compte de type GP uniquement). En attendant le formulaire d'inscription GP, pour tester :
   `update profiles set account_type='gp' where id='<uuid du compte test>';`
5. Phase de test : `supabase/009_docs_facultatifs.sql` rend la pièce d'identité et le selfie facultatifs. Avant l'ouverture au public : `update app_settings set value='true' where key='gp_docs_required';`
6. Décisions : valider, refuser (motif obligatoire) ou demander des informations ; tout est enregistré dans `admin_audit_log`.

## Sessions indépendantes et photos d'annonces (`supabase/010_photos_trajets.sql`)

- **Une seule adresse pour l’application** (utile pour le Play Store) : `/connexion`, avec deux onglets « Client » et « Voyageur GP ». `/gp/connexion` redirige vers `/connexion?espace=gp`. Les sessions restent indépendantes (cookies distincts), donc un onglet Client et un onglet GP peuvent coexister. L’administration garde `/admin/connexion`, non proposée au public. Un compte GP ou admin est refusé sur l’onglet Client, et inversement.
- Exécuter `supabase/010_photos_trajets.sql` pour activer les photos des annonces (4 maximum, publiques). Les prix se saisissent en DH (MAD) ou en FCFA (XOF).

## Nouvelle maquette : annonces, messages non lus, statistiques (`supabase/011_maquette.sql`)

Exécuter `supabase/011_maquette.sql` : annonces enregistrées, pastille de messages non lus, signalement d'annonces, statistiques et clients du GP, activité des 7 derniers jours pour l'administration. Tous les chiffres viennent de la base ; les visuels de la bannière et de la couverture sont des illustrations (`public/hero-default.svg`, `public/cover-default.svg`) à remplacer plus tard par de vraies photos.

## Limites du plan gratuit à surveiller

- Supabase gratuit : un projet inactif pendant environ une semaine peut être mis en pause (réactivable en un clic) ; la base et le stockage ont des plafonds. Vérifiez les limites actuelles sur la page des tarifs avant de lancer.
- Vercel gratuit est prévu pour un usage non commercial. Dès que le site encaisse des commissions, le plan payant de Vercel ou un autre hébergeur peut devenir obligatoire : relisez leurs conditions.
- Le nom de domaine personnalisé coûte environ 10 à 15 € par an : facultatif au départ.

## Avant d'ouvrir au public

- [ ] Faire relire le fonctionnement par un juriste (statut d'intermédiaire, conditions générales, données personnelles au Sénégal et au Maroc).
- [ ] Choisir le prestataire de paiement et brancher le séquestre.
- [ ] Faire passer 10 à 20 vraies livraisons en test fermé.
- [ ] Une fois le paiement branché, dans `supabase/schema.sql`, retirer `'accepted'` de la fonction `confirm_delivery` : la livraison ne doit pouvoir être confirmée qu'après paiement.
- [ ] Avant la mise en production, désactiver les inscriptions sans confirmation d'e-mail si vous les aviez ouvertes pour les tests.

## Notes techniques

- Next.js (App Router) et React, TypeScript, Supabase (PostgreSQL, authentification, stockage, accès par ligne).
- Les pages interrogent Supabase depuis le navigateur ; la sécurité repose sur les règles d'accès par ligne du fichier SQL. Ne les désactivez jamais.
- Le schéma a été exécuté et testé sur PostgreSQL 16 avec un simulateur des fonctions Supabase (`auth.uid()`, rôles, stockage). Il n'a pas été exécuté sur Supabase lui-même : lisez les messages d'erreur du SQL Editor au premier lancement.

## 012 — Bannière d'accueil défilante (gérée par l'administrateur)

Exécuter `supabase/012_slider.sql` dans l'éditeur SQL de Supabase (traduction du navigateur désactivée). Il crée le bucket public `site-media`, la table `home_slides` et les fonctions `admin_slide_save / delete / move` et `admin_slider_interval` (réservées aux administrateurs, journalisées).

- Accueil client : les diapositives actives défilent automatiquement toutes les 10, 12 ou 15 secondes (réglage admin), avec points cliquables, balayage, bouton pause, pause au survol / au clavier / onglet masqué, aucun défilement si « réduire les animations » est activé.
- Administration > Gestion du contenu (`/admin/contenu`) : ajouter (6 maximum), modifier, masquer, réordonner, supprimer des diapositives ; image envoyée depuis le téléphone ou l'ordinateur (réduite à 1600 px).
- Tant qu'aucune diapositive n'est active, une bannière par défaut (illustration dessinée) est affichée.

## 013 — Espace client (maquette 2)

Exécuter `supabase/013_messages_client.sql` (dépend de 011) pour les pastilles de messages non lus par conversation. Sans lui, la liste des messages s'affiche normalement, sans pastilles.

Écrans : Recherche (onglets Trajets / GP vérifiés, filtres, tri), Mes colis (filtres, statuts, suivi), Messages (avatars, heure, non lus), Mon profil (e-mail, badge Client, Mes favoris), `/favoris` (annonces enregistrées), barre de recherche de l'accueil (par nom de GP).

## 014 — Sections Administration

Exécuter `supabase/014_admin_sections.sql` (après 008 et 009). Il active : **Utilisateurs** (recherche, filtre, lecture seule), **Annonces GP** (liste, retrait avec motif obligatoire, refusé s'il reste des colis en cours, journalisé), **Demandes de colis** (vue d'ensemble, lecture seule) et **Paramètres** (documents d'identité obligatoires ou non pour les GP).

## 015 — Espace Client : mode de remise du colis (`supabase/015_client.sql`)
À coller dans Supabase > SQL Editor (traduction du navigateur désactivée), après 007. Relançable sans risque.
- Ajoute `request_contacts.handover_mode` : `gp_collects` (le GP vient récupérer), `meeting_point` (point de rendez-vous), `airport` (remise à l'aéroport).
- Le choix était obligatoire à la création de la demande ; **le script 016 le remplace** par une simple préférence facultative, puis par un accord avec le GP (voir plus bas).
- Côté application : choix dans l'étape « Remise », rappelé dans le récapitulatif et sur la fiche du colis. Tant que 015 n'est pas exécuté, l'envoi de colis est refusé (« Choisissez comment remettre le colis au voyageur ») : exécutez-le avant de mettre en ligne.
- Nouveautés sans SQL : page `/factures` (Mes factures, PDF par demande acceptée), signalement avec type de problème (retard, colis endommagé, perdu, voyageur injoignable, prix ou paiement, autre) et liste « Mes signalements » sur la fiche colis.

## 016 — Parcours en deux temps, accord de remise, délai de réponse (`supabase/016_parcours.sql`)
À coller dans Supabase > SQL Editor (traduction du navigateur désactivée), **après 015**. Relançable sans risque.
- **Demande courte** : le client n'envoie que le colis (type, poids, contenu, valeur, photos, date souhaitée). L'adresse, le destinataire et le téléphone se renseignent **après l'acceptation du GP** (`complete_request_details`, expéditeur seul, demande acceptée ou payée, avant la prise en charge). Le client ne perd plus de temps si le GP ne répond pas.
- **Remise convenue avec le GP** (`propose_handover` / `confirm_handover`, table `handover_agreements`) : l'un propose mode, lieu et moment, **l'autre confirme** ; on ne peut pas confirmer sa propre proposition ; une nouvelle proposition remet la confirmation à zéro. Chaque proposition et confirmation apparaît dans la discussion.
- **Discussion dès la demande**, avant même la réponse du GP.
- **Délai de 48 h** (`expire_stale_requests`) : une demande directe sans réponse est annulée automatiquement, le client est notifié et peut choisir un autre GP. L'application l'appelle à l'ouverture de « Mes colis », « Mes missions » et de la fiche colis ; aucune tâche planifiée n'est nécessaire (le plan gratuit n'en propose pas).

## 017 — Colis sécurisé en deux remises + villes libres (`supabase/017_remises_securisees.sql`)
À coller dans Supabase > SQL Editor (traduction du navigateur désactivée), **après 016**. Relançable sans risque.
- **Chaîne du colis** : client → GP (remise 1), puis GP → destinataire (remise 2). Chaque remise est validée par un code à 6 chiffres, aussi présenté en **QR code**.
  - Remise 1 : le client montre son QR (code `pickup_code`), le GP le **scanne ou saisit le code** (`confirm_pickup`). Le GP **ne peut plus** déclarer « colis récupéré » sans ce code (`advance_request` refuse `picked_up`). Les infos du client (adresse, destinataire) doivent être renseignées avant.
  - Remise 2 : le code de livraison existant (`confirm_delivery`) est maintenant aussi un QR, que le client peut envoyer au destinataire (bouton « Envoyer le code au destinataire »).
  - Sécurité : codes visibles par le seul client (le GP n'y a jamais accès), 5 essais faux = blocage 15 minutes, un QR d'un autre colis ou d'une autre remise est refusé, chaque validation est inscrite dans l'historique et notifiée.
  - QR : contenu `gpv:<p|d>:<id du colis>:<code>`, généré dans le navigateur (bibliothèque `qrcode`), scanné par la caméra (bibliothèque `jsqr`, HTTPS requis) ; si la caméra est refusée ou absente, la saisie du code reste possible.
- **Villes libres** : le client peut renseigner n'importe quelle ville du Maroc ou du Sénégal pour la récupération et la livraison (`pickup_city`, `delivery_city`, obligatoires à l'enregistrement des infos de livraison). Les vols restent Dakar ↔ Casablanca.

## 018 — Réponse de l'équipe aux réclamations + politique (`supabase/018_reclamations.sql`)
À coller dans Supabase > SQL Editor (traduction du navigateur désactivée). Relançable sans risque.
- `reports.resolution_note/resolved_at/resolved_by` ; fonction `admin_report_resolve` : administrateur seul, **réponse écrite obligatoire**, journalisée (`admin_audit_log`), le client est notifié (réclamation liée à un colis). Le client lit le statut et la réponse dans « Mes signalements » de la fiche colis (sans 018, le statut seul s'affiche).
- Page publique **`/politique-colis`** « Annulation, remise et réclamations », valable au Maroc et au Sénégal (intermédiaire, annulation, délai de 48 h, objets interdits, deux remises avec code/QR, retards, paiement et remboursement, colis perdu ou abîmé, réclamations). Inspirée de la logique de Glovo (simple intermédiaire, preuves, réclamation d'abord au livreur), **adaptée** : SAMA-GP ne gère aucun paiement ni remboursement et n'est pas un assureur. **Version provisoire : à faire relire par un juriste dans chaque pays.** Liée depuis Conditions, Aide et l'envoi d'un colis.

## 019 — Adresses sur carte, appels, facture complète (`supabase/019_adresses_appels.sql`)
À coller dans Supabase > SQL Editor (traduction du navigateur désactivée), après 017. Relançable sans risque.
- **Adresses** : pour la récupération et la livraison, le client écrit l'adresse à la main **ou** la génère depuis la carte : « Ma position exacte » (GPS de l'appareil, récupération seulement ; refusée si la position n'est pas dans le pays de départ) ou « Chercher sur la carte » (OpenStreetMap, Maroc ou Sénégal selon le côté). La ville se remplit automatiquement. La position (`pickup_lat/lng`, `delivery_lat/lng`) n'est gardée que si le texte n'est pas modifié ensuite ; le GP voit « voir sur la carte ». Service gratuit OpenStreetMap/Nominatim, appelé seulement sur clic.
- **Appels** : dans la discussion, boutons **Appeler** (téléphone) et **WhatsApp** (appel ou message sur données mobiles). Le numéro de l'autre partie vient de `counterpart_phone` : participants seulement, **une fois la demande acceptée**, jamais avant. Ce ne sont pas des appels dans l'application (pas de serveur d'appel gratuit fiable) : ils passent par le téléphone ou WhatsApp.
- **Facture PDF complète** : référence, dates, statut ; client (nom, téléphone, e-mail pour le client lui-même) ; GP (nom, téléphone) ; trajet et date du vol ; colis (type, description, quantité, poids, dimensions, valeur) ; remise 1 (ville, adresse) et remise 2 (ville, adresse, destinataire, téléphone) ; remise convenue ; détail du prix (kg × tarif du GP, frais de service, total) ; mention « paiement directement entre client et GP ». Plusieurs pages si besoin.
- **Prix** : jamais proposé par le client. Il vient du tarif au kg fixé par le GP sur son annonce (ou de la proposition du GP pour une demande ouverte).

## Thème et langue (Client, GP, Admin)
- **Paramètres > Apparence et langue** (`components/Prefs.tsx`) : thème **Automatique / Clair / Sombre** et langue **Français / English / العربية** (affichage de droite à gauche). Réglage de l'**appareil** (stocké dans le navigateur), commun aux comptes Client et GP ; il s'applique avant l'affichage (pas de flash). Aucun SQL.
- **Traduction** : `lib/i18n.ts`, le texte français sert de clé (`tr("Accueil")`) ; un texte sans traduction reste en français. Traduits à ce jour : barre du bas, accueil, accès rapides, profil, paramètres, connexion, statuts des colis, dates. **Les autres écrans restent en français** (à étendre en ajoutant `tr()` et l'entrée dans les deux dictionnaires). Les traductions arabe et anglaise sont à faire relire par un locuteur.
- **Thème sombre** : bloc généré par `python3 scripts/gen-dark-css.py` à partir des couleurs claires de `globals.css` (à relancer après toute nouvelle couleur claire).

## Espace Administration (refonte)
Barre latérale foncée groupée (Pilotage, Comptes, Opérations, Plateforme) avec **pastilles « à traiter »** calculées sur les chiffres réels (comptes GP à valider, réclamations ouvertes), fil d'Ariane, identité de l'administrateur et déconnexion. Tableau de bord : 4 indicateurs avec tendance sur 7 jours, courbe, bloc « À traiter », activité récente. Listes (Utilisateurs, Demandes, Annonces, Comptes GP) : **vrais tableaux** dès 900 px, cartes sur téléphone ; statuts en pastilles de couleur. Composants communs : `components/admin/ui.tsx`. Aucune fonction ni droit modifié (aucun SQL). Le thème sombre/clair et la langue sont aussi dans Paramètres.

## 020 — Événements, assistance, message d'information (`supabase/020_evenements_reglages.sql`)
À coller dans Supabase > SQL Editor (traduction du navigateur désactivée), après 014. Relançable sans risque.
- **Événements et annonces** (`/admin/evenements`) : titre, message, type (événement, information, alerte), emoji, lien interne (`/…`) ou `https://`, public (tous, clients, GP), dates de début et de fin, activé ou non. Modèles prêts (Noël, Nouvel An, Magal de Touba, Tabaski, Korité, Ramadan, Gamou, fêtes nationales, vacances d'été) : **texte seulement, les dates se choisissent** (les fêtes religieuses changent chaque année). Affichage en **bandeau animé dans l'en-tête** de l'accueil Client et GP (emoji qui rebondit, reflet, texte long qui défile, rotation toutes les 7 s s'il y en a plusieurs, animations coupées si l'appareil demande moins de mouvement), fermable (mémorisé sur l'appareil), disparaît seul à la date de fin. Le serveur ne renvoie aux utilisateurs que les événements actifs et en cours ; seuls les administrateurs écrivent (fonctions `admin_event_save` / `admin_event_delete`, journalisées).
- **Paramètres** réorganisés : règles de la plateforme (documents GP), accès au contenu et aux événements, **coordonnées d'assistance** (e-mail, téléphone, WhatsApp : affichées dans Aide et Conditions, jamais inventées), **message d'information** en haut de l'application (maintenance, incident), thème et langue, **journal des actions administrateur**.

## 021 — Le GP modifie sa présentation (`supabase/021_gp_presentation.sql`)
À coller dans Supabase > SQL Editor (traduction du navigateur désactivée). Relançable sans risque. Sur l'accueil GP, « Modifier ma présentation » met à jour `gp_profiles.bio_pro` (20 à 1000 caractères) **sans redéposer le dossier et sans toucher au statut de vérification**. Chacun ne modifie que le sien.

## Profil public amélioré (`/profil/[id]`)
Couverture et avatar, badge « Identité contrôlée par SAMA-GP » (seulement si le GP est validé), statistiques réelles (note, avis, annonces ouvertes), **annonces à venir du GP** (cartes cliquables), **avis détaillés** (moyenne, répartition 5→1, auteur, date, étoiles, « Voir plus »), bouton **Partager** (feuille de partage ou copie du lien). Aucun SQL ; la ville et la date d'inscription n'apparaissent que si la personne les a autorisées.

## Renommage : SAMA-GP
L'application s'appelle désormais **SAMA-GP** (ex GP VOYAGE). Nouveau logo : `public/logo-mark.png` (emblème), `public/logo-sama-gp.png` (logo complet), icônes PWA `public/icon-*.png`, `app/icon.png`, `app/apple-icon.png`.
Identifiants techniques volontairement inchangés : préfixe des références/factures `GPV-`, préfixe QR `gpv:`, clés de stockage `gpv-*`, dépôt GitHub et adresse Vercel.

### Thème et langue dans l'en-tête
`components/HeaderPrefs.tsx` : bouton clair/sombre et menu de langue (Français, English, العربية) à côté du profil, sur les écrans Client et GP. Les réglages restent aussi dans Paramètres.

### Envoyer un colis : formulaire amélioré
Sections (Trajet, Mon colis, Détails, Photos et date), sens du trajet en deux gros boutons, type de colis en tuiles avec icônes, compteurs +/− pour le poids et la quantité, estimation du transport en direct quand le voyageur est choisi. Aucune modification de la base.

### 022 : valeur déclarée en DH / FCFA
`supabase/022_valeur_declaree.sql` : colonne `declared_currency` (posée par un déclencheur selon la ville de départ : DH au départ de Casablanca, FCFA au départ de Dakar), plafond 1 500 DH / 100 000 FCFA (≈ l'ancien maximum de 150 €), valeur 0 acceptée. Pour les « Documents » (enveloppe, casier, extrait), le formulaire ne demande ni valeur ni dimensions. **À exécuter avant d'utiliser le nouveau formulaire.** (La colonne garde son ancien nom `declared_value_eur`.)

### 023 : documents administratifs à prix fixe
`supabase/023_documents_tarif_fixe.sql` : colonne facultative `trips.doc_price` (tarif par document, dans la devise du trajet). Les documents (enveloppe, casier, extrait…) ne sont jamais facturés au kilo : prix = nombre de documents × tarif du GP (+ 10 % de frais), poids technique 0,1 kg par document. Demande directe : refusée si le GP n'a pas de tarif document. Demande ouverte : la proposition du GP est un prix par document. Le GP renseigne le tarif en publiant une annonce. **À exécuter avant d'utiliser cette fonction** (sinon les documents restent indisponibles).
Le GP fixe, modifie ou retire le tarif document d'une annonce ouverte depuis **Annonces** (fonction `gp_set_doc_price`, dans le même script 023).

### Amélioration des pages (client, GP, messages)
- **Mes colis** : titre « Type · trajet », taille réelle (« 3 documents » ou « 5 kg »), compteurs sur les filtres (défilables), bouton « + Nouveau colis », état vide avec action.
- **Fiche voyageur** : bandeau trajet/date, carte du GP (photo, note, lien profil), tuiles kilos / prix au kilo / prix par document, remise, texte corrigé (plus de « paiement en ligne bientôt »).
- **Messages** : état vide clair avec bouton « Trouver un GP ».
- **Documents** partout : « n documents » (GP Missions, factures, fiche colis, facture PDF sans ligne « Poids »), puce « Documents : X / doc. » dans le fil et les résultats.
- **Traduction** anglais/arabe de ces écrans (`lib/i18n.ts`).

### 024 : annonces prêtes à l'emploi
`supabase/024_annonces_depart.sql` (après 020) crée deux annonces dans le bandeau de l'en-tête : « Bienvenue sur SAMA-GP » (tous) et « Nouveau : documents à prix fixe » (clients), actives 60 jours. Modifiables ou supprimables dans Administration > Événements, où deux nouveaux modèles (« Annonce / nouveauté », « Bienvenue ») sont aussi proposés.

### Publier un trajet : aperçu et modèle
`/publier` affiche un **aperçu en direct** de l'annonce (ce que verront les clients) et propose **« Reprendre ma dernière annonce »** (trajet, kilos, prix, devise, tarif document, lieux de remise ; la date est toujours à rechoisir). Rien n'est publié sans que le GP clique sur « Publier mon trajet ».
`/publier` propose aussi deux **annonces prêtes à l'emploi** (Dakar → Casablanca en FCFA, Casablanca → Dakar en DH) : kilos, prix, tarif document et lieu de remise sont préremplis comme valeurs de départ ; le GP choisit la date (jamais préremplie) et ajuste le reste avant de publier.

### Mes performances (GP) refait
Bandeau note + taux d'acceptation (barre), 6 tuiles avec icônes (voyages, demandes, livrés, clients, kg, **gains** par devise = prix du transport des colis livrés, sans les frais de service), répartition des demandes (en attente / en cours / livrés / refusées ou annulées). Tout est calculé à partir des vraies demandes ; état vide avec bouton « Publier un trajet ». Le taux d'acceptation se calcule sur les demandes déjà traitées.

### Accueil GP refait
Identité propre (nom en majuscules initiales, un seul badge « GP vérifié », type et ville en pastilles), bande de 4 chiffres réels (annonces actives, clients, colis livrés, note), bloc **« demandes à traiter »** mis en avant (ou « Tout est à jour »), carte **« Prochain départ »** (dans N jours, kilos réservés / total en barre, prix au kilo).

### Connexion administrateur améliorée
Logo plus grand sur fond d'administration, titre + consigne, avertissement « Verrouillage des majuscules », message dédié en cas de trop de tentatives, trois cartes d'information (valider les GP, historique, accès réservé), thème clair/sombre vérifié, textes traduits.

### Thème par défaut : clair
Sans réglage enregistré, l'application s'affiche en **clair**, même si le téléphone est en mode sombre. « Sombre » et « Automatique » (suit le téléphone) restent disponibles dans l'en-tête et dans Paramètres.

### Logo en arrière-plan du profil
La carte de profil affiche le nouveau logo SAMA-GP en filigrane : en couleurs sur la carte claire du client (`logo-mark-transparent.png`), en blanc sur la carte verte du GP (`logo-watermark.png`). L'ancien filigrane SVG est supprimé.

### Correctif : menu administration sur mobile
Le fond sombre du menu recouvrait le menu lui-même (z-index) : les boutons n'étaient pas cliquables. Le menu passe au-dessus du fond, un bouton « Fermer » (✕) est ajouté, et le logo SAMA-GP remplace l'ancien bouclier. Test : ouverture, clic sur un lien, navigation, fermeture.

### Billet d'avion retiré
Le justificatif « billet d'avion » n'est plus demandé (ni à l'inscription GP ni dans « Mon dossier GP ») : il n'était jamais exigé pour publier un trajet. Seuls la pièce d'identité et le selfie restent (facultatifs en phase de test). Les billets déjà envoyés restent visibles pour l'administrateur.

## Admin : notifications et menu profil dans la barre du haut

Dans l'espace Administration, la barre du haut contient :
- une **cloche** avec pastille rouge (dossiers GP à valider + réclamations ouvertes) ; le panneau « À traiter » liste les 5 premiers dossiers GP (clic → fiche du dossier) et les 5 premières réclamations, avec des liens « Voir tous… » ;
- un **menu profil** (avatar) : nom, e-mail, Paramètres, Voir le site, thème clair/sombre, langue, Déconnexion.
Les données viennent de la base (aucune notification inventée) ; « Tout est à jour » s'affiche quand il n'y a rien à traiter.

## Admin : logo
Le logo SAMA-GP apparaît dans la barre du haut de l'administration (sur mobile, où le menu latéral est replié) et en filigrane discret sur le fond des pages. Sur ordinateur, il reste dans le menu latéral.

## Admin : aide et à propos
Nouvelle page `/admin/aide` (menu « Aide et à propos » + entrées « Besoin d'aide ? » et « À propos de SAMA-GP » dans le menu profil de la barre du haut) : raccourcis commentés des tâches fréquentes, contact d'assistance lu dans les Paramètres (jamais inventé), présentation de la plateforme et liens vers Conditions, Confidentialité et l'aide vue par les utilisateurs. Les espaces Client et GP avaient déjà « Aide & Support » et « À propos » dans Profil.

## Format « application » : menu du bas, connexion, slider
- **Menu du bas** : barre en creux avec bouton rond central en relief (Client : « Envoyer un colis » → /envoyer ; GP : « Publier une annonce » → /publier). Les 5 onglets existants sont conservés, répartis de part et d'autre.
- **Connexion** (`/connexion`) : page sur fond clair, carte arrondie avec logo, champs à libellé flottant (œil pour le mot de passe), « Mot de passe oublié ? » à droite, bouton principal, séparateur « OU », Google (Client) puis « Je crée mon compte » en bouton contour. Sélecteur thème/langue en haut à droite.
- **Slider d'accueil** : carte arrondie, image sans voile, bulle de texte verte en bas à gauche, points de navigation sur l'image.
- Volontairement absents : case « Rester connecté » et bouton d'empreinte (non implémentés, donc pas affichés). Identité inwi non reprise : seule la structure l'est, avec les couleurs et le logo SAMA-GP.

## Menu du bas sans « Profil »
L'onglet Profil est retiré du menu du bas (Client : Accueil, Recherche, [bouton central], Mes colis, Messages ; GP : Accueil, Annonces, [Publier], Mes colis, Messages). Le profil reste accessible par la photo en haut à droite de l'en-tête.

## Verrouillage par empreinte (Paramètres → Sécurité)
Option « Verrouiller avec l'empreinte » (Client et GP), affichée seulement si le téléphone le permet. Elle utilise WebAuthn (empreinte, visage ou code du téléphone) : à chaque ouverture de l'appli, ou après plus de 2 minutes en arrière-plan, un écran « Application verrouillée » demande l'empreinte. Fichiers : `lib/applock.ts`, `components/AppLock.tsx`.
- Sécurité **locale à l'appareil** : elle protège l'accès à un compte déjà connecté. Ce n'est pas une connexion sans mot de passe ; rien n'est envoyé ni stocké côté serveur.
- Sortie de secours : « Me déconnecter » sur l'écran de verrouillage. Délai maximal de 15 s si le téléphone ne répond pas.
- Test : `applock.js` (authentificateur virtuel Chrome).

## Bouton central animé
Le bouton rond du menu du bas « flotte » avec un battement de cœur (montée + pulsation douce) et porte son nom dessous : « Envoyer » (Client) / « Publier » (GP). L'animation est coupée si le téléphone est réglé sur « réduire les animations ».

## Traduction complète (français / anglais / arabe)
- `components/Prefs.tsx` contient un **traducteur automatique de l'écran** : quand la langue n'est pas le français, chaque texte affiché (et les attributs placeholder, aria-label, title, alt) est cherché dans le dictionnaire et remplacé. Un texte sans traduction reste en français (jamais de texte inventé). Il suit aussi les changements d'écran (MutationObserver).
- Dictionnaire : `lib/i18n.ts` (écrans principaux) + `lib/i18n-extra.ts` (~780 textes : erreurs, formulaires, pages Aide, Conditions, Politique colis, etc.). Les textes avec nombres (« 1 sur 3 », « Résultats (4) ») utilisent des modèles (`PATTERNS`). Les dates suivent la langue (`loc()`).
- **Pour ajouter un texte** : ajouter la phrase française exacte + sa traduction dans `lib/i18n-extra.ts`.
- Non traduits volontairement : l'espace Administration, la facture PDF et les noms de villes.
- Test : `langsmoke.js`.
