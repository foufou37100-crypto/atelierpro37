# 🛠️ Guide d'installation locale - Atelierpro37

## Prérequis

Avant de commencer, installez ces logiciels sur votre ordinateur :

### 1. Node.js (pour le frontend React)
- Téléchargez sur : https://nodejs.org/
- Choisissez la version **LTS** (recommandée)
- Installez en suivant les instructions

### 2. Python 3.10+ (pour le backend FastAPI)
- Téléchargez sur : https://www.python.org/downloads/
- ⚠️ Cochez **"Add Python to PATH"** lors de l'installation

### 3. MongoDB (base de données)

**Option A - Installation locale :**
- Téléchargez sur : https://www.mongodb.com/try/download/community
- Installez MongoDB Community Server
- Lancez le service MongoDB

**Option B - MongoDB Atlas (gratuit, en ligne) :**
- Créez un compte sur : https://www.mongodb.com/atlas
- Créez un cluster gratuit (M0)
- Récupérez l'URL de connexion

---

## 📂 Structure du projet

```
atelierpro37/
├── backend/
│   ├── server.py          # Serveur FastAPI
│   ├── requirements.txt   # Dépendances Python
│   ├── .env              # Configuration backend
│   └── uploads/          # Fichiers uploadés
├── frontend/
│   ├── src/              # Code source React
│   ├── package.json      # Dépendances Node.js
│   └── .env              # Configuration frontend
└── INSTALLATION_LOCALE.md
```

---

## 🚀 Installation pas à pas

### Étape 1 : Télécharger le projet

1. Cliquez sur l'icône **VS Code** dans Emergent
2. Clic droit sur `/app` → **Download**
3. Décompressez le fichier ZIP
4. Renommez le dossier en `atelierpro37`

### Étape 2 : Configurer le Backend

Ouvrez un terminal dans le dossier `backend/` :

```bash
cd atelierpro37/backend
```

Créez/modifiez le fichier `.env` :

```env
MONGO_URL=mongodb://localhost:27017
DB_NAME=atelierpro37
SECRET_KEY=votre_cle_secrete_personnalisee_123
```

> 💡 Si vous utilisez MongoDB Atlas, remplacez MONGO_URL par votre URL Atlas

Installez les dépendances Python :

```bash
pip install -r requirements.txt
```

### Étape 3 : Configurer le Frontend

Ouvrez un autre terminal dans le dossier `frontend/` :

```bash
cd atelierpro37/frontend
```

Créez/modifiez le fichier `.env` :

```env
REACT_APP_BACKEND_URL=http://localhost:8001
```

Installez les dépendances Node.js :

```bash
npm install
```

---

## ▶️ Lancer l'application

### Terminal 1 - Démarrer MongoDB (si installation locale)

**Windows :**
```bash
"C:\Program Files\MongoDB\Server\7.0\bin\mongod.exe"
```

**Mac/Linux :**
```bash
mongod
```

### Terminal 2 - Démarrer le Backend

```bash
cd atelierpro37/backend
python server.py
```

Vous devriez voir :
```
INFO:     Uvicorn running on http://0.0.0.0:8001
INFO:     Application startup complete.
```

### Terminal 3 - Démarrer le Frontend

```bash
cd atelierpro37/frontend
npm start
```

Votre navigateur s'ouvrira automatiquement sur **http://localhost:3000**

---

## 🔐 Créer votre compte

1. Ouvrez http://localhost:3000
2. Cliquez sur **"Créer un compte"**
3. Remplissez le formulaire
4. Connectez-vous avec vos identifiants

---

## ❓ Résolution des problèmes

### Le backend ne démarre pas

**Erreur : "Module not found"**
```bash
pip install -r requirements.txt
```

**Erreur : "MongoDB connection failed"**
- Vérifiez que MongoDB est lancé
- Vérifiez l'URL dans `.env`

### Le frontend ne démarre pas

**Erreur : "npm not found"**
- Réinstallez Node.js
- Redémarrez votre terminal

**Erreur : "Module not found"**
```bash
npm install
```

### Erreur de connexion API

Vérifiez que :
1. Le backend tourne sur le port 8001
2. Le fichier `frontend/.env` contient `REACT_APP_BACKEND_URL=http://localhost:8001`
3. Redémarrez le frontend après modification du `.env`

---

## 🛑 Arrêter l'application

- **Backend** : Appuyez sur `Ctrl + C` dans le terminal
- **Frontend** : Appuyez sur `Ctrl + C` dans le terminal
- **MongoDB** : Appuyez sur `Ctrl + C` ou arrêtez le service

---

## 📱 Accès depuis d'autres appareils (réseau local)

Pour accéder depuis un téléphone ou autre PC sur le même réseau :

1. Trouvez votre IP locale :
   - Windows : `ipconfig`
   - Mac/Linux : `ifconfig` ou `ip addr`

2. Modifiez `frontend/.env` :
   ```env
   REACT_APP_BACKEND_URL=http://VOTRE_IP:8001
   ```

3. Accédez à `http://VOTRE_IP:3000` depuis l'autre appareil

---

## 💾 Sauvegardes

Vos données sont stockées dans MongoDB. Pour les sauvegarder :

```bash
mongodump --db atelierpro37 --out ./backup
```

Pour restaurer :
```bash
mongorestore --db atelierpro37 ./backup/atelierpro37
```

---

## 🎉 C'est terminé !

Votre application Atelierpro37 fonctionne maintenant en local sur votre ordinateur.

**Support :** Si vous avez des questions, n'hésitez pas à demander !
