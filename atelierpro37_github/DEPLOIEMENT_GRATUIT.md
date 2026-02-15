# 🚀 Guide de Déploiement Gratuit - Atelierpro37

## Prérequis
- Un compte GitHub (gratuit) : https://github.com/signup
- Un compte MongoDB Atlas (gratuit) : https://www.mongodb.com/atlas
- Un compte Railway (gratuit) : https://railway.app
- Un compte Vercel (gratuit) : https://vercel.com

---

## Étape 1 : Créer la base de données MongoDB Atlas

1. Allez sur https://www.mongodb.com/atlas
2. Créez un compte ou connectez-vous
3. Cliquez sur **"Build a Database"**
4. Choisissez **"M0 FREE"** (gratuit)
5. Région : **Paris (eu-west-3)** ou la plus proche
6. Nom du cluster : `atelierpro37`
7. Cliquez sur **"Create"**

### Configurer l'accès :
1. **Database Access** → Add Database User
   - Username : `atelierpro_user`
   - Password : (générez un mot de passe fort)
   - Cliquez **"Add User"**

2. **Network Access** → Add IP Address
   - Cliquez **"Allow Access from Anywhere"** (0.0.0.0/0)
   - Cliquez **"Confirm"**

### Récupérer l'URL de connexion :
1. Cliquez sur **"Connect"** → **"Connect your application"**
2. Copiez l'URL qui ressemble à :
   ```
   mongodb+srv://atelierpro_user:<password>@cluster0.xxxxx.mongodb.net/
   ```
3. Remplacez `<password>` par votre mot de passe

---

## Étape 2 : Déployer le Backend sur Railway

1. Allez sur https://railway.app
2. Connectez-vous avec GitHub
3. Cliquez sur **"New Project"** → **"Deploy from GitHub repo"**
4. Sélectionnez votre repository (dossier backend)

### Configurer les variables d'environnement :
Dans Railway, allez dans **Variables** et ajoutez :

| Variable | Valeur |
|----------|--------|
| `MONGO_URL` | Votre URL MongoDB Atlas |
| `DB_NAME` | `atelierpro37` |
| `SECRET_KEY` | Une clé secrète longue et unique |

5. Railway va déployer automatiquement
6. Récupérez l'URL générée (ex: `https://atelierpro-backend.railway.app`)

---

## Étape 3 : Déployer le Frontend sur Vercel

1. Allez sur https://vercel.com
2. Connectez-vous avec GitHub
3. Cliquez sur **"Add New..."** → **"Project"**
4. Importez votre repository (dossier frontend)

### Configurer les variables d'environnement :
Dans Vercel, avant de déployer, ajoutez :

| Variable | Valeur |
|----------|--------|
| `REACT_APP_BACKEND_URL` | L'URL Railway de l'étape 2 |

5. Cliquez sur **"Deploy"**
6. Vercel vous donne une URL (ex: `https://atelierpro37.vercel.app`)

---

## Étape 4 : Configurer CORS sur le Backend

Dans Railway, ajoutez une variable supplémentaire :

| Variable | Valeur |
|----------|--------|
| `FRONTEND_URL` | L'URL Vercel de l'étape 3 |

---

## 🎉 C'est terminé !

Votre application est maintenant en ligne :
- **Frontend** : https://votre-app.vercel.app
- **Backend** : https://votre-app.railway.app
- **Base de données** : MongoDB Atlas

### Limites gratuites :
- **Vercel** : Illimité pour les sites statiques
- **Railway** : 500 heures/mois (suffisant pour un usage normal)
- **MongoDB Atlas** : 512 MB de stockage

### Pour mettre à jour :
1. Modifiez votre code
2. Poussez sur GitHub
3. Railway et Vercel redéploient automatiquement !

---

## Besoin d'aide ?

- Railway Docs : https://docs.railway.app
- Vercel Docs : https://vercel.com/docs
- MongoDB Atlas Docs : https://docs.atlas.mongodb.com
