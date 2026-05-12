# 🤾 Handball Performance Hub — Backend

API Node.js/Express pour la gestion de l'équipe de handball :  
calendrier, convocations, wellness, post-séance, export Google Sheets, notifications in-app SSE.

---

## Stack technique

| Couche | Technologie |
|---|---|
| Serveur | Node.js 22 + Express 4 |
| Auth Google | Compte de service (googleapis) |
| Notifications | Server-Sent Events (SSE) |
| Stockage | En mémoire (swap → PostgreSQL/Redis) |
| Frontend | React 18 (fichier `handball-app.jsx`) |

---

## Installation

```bash
git clone <repo>
cd handball-backend
npm install

cp .env.example .env
# → remplir les variables dans .env
```

---

## Configuration Google Sheets

### 1. Créer un projet Google Cloud

1. Aller sur [console.cloud.google.com](https://console.cloud.google.com)
2. Créer un projet (ex : `handball-monitoring`)
3. Activer **Google Sheets API** dans *APIs & Services → Library*

### 2. Créer un compte de service

1. *IAM & Admin → Service Accounts → Create Service Account*
2. Nom : `handball-sheets-writer`
3. Rôle : *Editor* (ou rôle personnalisé avec `spreadsheets.values.append`)
4. Télécharger la clé JSON

### 3. Encoder la clé en base64

```bash
# macOS / Linux
base64 -i mon-compte-de-service.json | tr -d '\n'

# Windows
certutil -encode mon-compte-de-service.json tmp.b64
type tmp.b64
```

Coller la sortie dans `.env` :
```
GOOGLE_SERVICE_ACCOUNT_KEY=eyJ0eXBlIjoi...
```

### 4. Partager le classeur avec le compte de service

Dans Google Sheets → *Partager* → ajouter l'email du compte de service  
(ex : `handball-sheets-writer@handball-monitoring.iam.gserviceaccount.com`)  
avec le rôle **Éditeur**.

### 5. Connecter depuis l'app

```http
POST /api/sheets/connect
Content-Type: application/json

{ "url": "https://docs.google.com/spreadsheets/d/VOTRE_ID/edit" }
```

Les 6 onglets sont créés automatiquement avec leurs en-têtes.

---

## Lancer le serveur

```bash
node server.js
# → 🤾 Handball API running on http://localhost:3001
```

---

## Référence API

### Événements
| Méthode | Route | Description |
|---|---|---|
| GET | `/api/events` | Liste tous les événements |
| POST | `/api/events` | Crée un événement |
| PUT | `/api/events/:id` | Modifie un événement |
| DELETE | `/api/events/:id` | Supprime un événement |

**POST /api/events — body :**
```json
{
  "type"  : "training",
  "titre" : "Entraînement",
  "date"  : "2026-05-13",
  "heure" : "18:30",
  "lieu"  : "Salle Vauban"
}
```

---

### Joueurs
| Méthode | Route | Description |
|---|---|---|
| GET | `/api/players` | Liste les joueurs |
| GET | `/api/players/:id` | Détail d'un joueur |
| POST | `/api/players` | Ajoute un joueur |
| PUT | `/api/players/:id` | Met à jour un joueur |

---

### Wellness (avant séance)
| Méthode | Route | Description |
|---|---|---|
| POST | `/api/wellness` | Soumet un questionnaire |
| GET | `/api/wellness` | Toutes les réponses |
| GET | `/api/wellness/team` | Résumé agrégé équipe |
| GET | `/api/wellness/:eventId` | Réponses par événement |

**POST /api/wellness — body :**
```json
{
  "playerId" : "p1",
  "eventId"  : "e1",
  "fatigue"  : 7,
  "sommeil"  : 8,
  "humeur"   : 6,
  "douleur"  : 9,
  "stress"   : 7
}
```
→ Si un score < 5 : alerte SSE envoyée au coach automatiquement.  
→ Ligne ajoutée dans l'onglet `Wellness_Avant_Seance` du classeur.

---

### Post-séance
| Méthode | Route | Description |
|---|---|---|
| POST | `/api/post-session` | Soumet un questionnaire |
| GET | `/api/post-session` | Toutes les réponses |
| GET | `/api/post-session/team` | Résumé RPE équipe |

**POST /api/post-session — body :**
```json
{
  "playerId"         : "p1",
  "eventId"          : "e1",
  "rpe"              : 7,
  "fatiguePost"      : 6,
  "satisfaction"     : 8,
  "nouvellesDouleurs": false,
  "commentaire"      : "Genou légèrement douloureux"
}
```

---

### Convocations
| Méthode | Route | Description |
|---|---|---|
| POST | `/api/convocations` | Envoie des convocations |
| GET | `/api/convocations` | Historique |
| POST | `/api/convocations/:id/confirm` | Joueur confirme sa présence |

**POST /api/convocations — body :**
```json
{
  "eventId"   : "e1",
  "playerIds" : ["p1","p2","p4","p6"],
  "message"   : "Merci de confirmer avant jeudi."
}
```

**POST /api/convocations/:id/confirm — body :**
```json
{ "playerId": "p1", "presence": true }
```

---

### Notifications (SSE)
| Méthode | Route | Description |
|---|---|---|
| GET | `/api/notifications/stream?playerId=XXX` | Flux SSE temps réel |
| GET | `/api/notifications?playerId=XXX` | Historique |
| POST | `/api/notifications/:id/read` | Marquer comme lu |
| POST | `/api/notifications/broadcast` | Push manuel (coach) |

**Connexion SSE côté React :**
```js
import { useNotifications, NotificationToast } from "./useNotifications";

function App() {
  const { notifs, unread, dismiss, markRead } = useNotifications("coach");

  return (
    <>
      <NotificationToast notifs={notifs} onDismiss={dismiss} onRead={markRead} />
      {/* ... reste de l'app */}
    </>
  );
}
```

---

### Google Sheets
| Méthode | Route | Description |
|---|---|---|
| POST | `/api/sheets/connect` | Connecte un classeur |
| GET | `/api/sheets/status` | Statut connexion |
| GET | `/api/sheets/read/:sheet` | Lit un onglet |

---

## Structure du projet

```
handball-backend/
├── server.js                   ← point d'entrée
├── store.js                    ← données en mémoire
├── .env.example                ← variables d'environnement
├── useNotifications.js         ← hook React (à copier dans le frontend)
├── services/
│   ├── sheetsService.js        ← API Google Sheets v4
│   └── notificationService.js  ← SSE + historique
└── routes/
    ├── events.js
    ├── players.js
    ├── wellness.js
    ├── postSession.js
    ├── convocations.js
    ├── notifications.js
    └── sheets.js
```

---

## Structure Google Sheets générée

| Onglet | Colonnes |
|---|---|
| `Wellness_Avant_Seance` | Date, Heure, Joueur, ID, Fatigue, Sommeil, Humeur, Douleurs, Stress, Score_Moyen, Evenement_ID |
| `Post_Seance_RPE` | Date, Heure, Joueur, ID, RPE, Fatigue_Post, Satisfaction, Nouvelles_Douleurs, Commentaire, Evenement_ID |
| `Calendrier_Evenements` | ID, Type, Titre, Date, Heure, Lieu, Wellness_Avant, Nb_Convoques, Statut |
| `Effectif_Joueurs` | ID, Nom, Prenom, Poste, Statut, Email, Telephone |
| `Convocations` | Date_Envoi, Heure_Envoi, Evenement_ID, Evenement_Titre, Joueurs_Convoques, Message |
| `Alertes_Wellness` | Date, Heure, Joueur, Indicateur, Score, Seuil, Evenement_ID |

---

## Prochaines étapes recommandées

- [ ] Remplacer le store mémoire par **PostgreSQL** (ex : Supabase gratuit)
- [ ] Ajouter **JWT auth** pour sécuriser les routes coach vs joueur
- [ ] Déployer sur **Railway / Render** (gratuit, Node.js natif)
- [ ] Ajouter un **scheduler** (node-cron) pour les rappels automatiques wellness
