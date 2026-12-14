# 🎓 PrepGenius - Intelligent Learning Platform

<div align="center">

![PrepGenius Logo](./my-project/src/assets/logo3.png)

**Révélez votre potentiel de carrière avec PrepGenius**

*Une plateforme intelligente pour booster votre carrière : résumés, QCMs, recherche web IA et assistant virtuel*

[![Python](https://img.shields.io/badge/Python-3.8+-blue?logo=python&logoColor=white)](https://www.python.org/)
[![React](https://img.shields.io/badge/React-18.3+-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Modern-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

</div>

---

## 📋 Table of Contents

- [🌟 Features](#-features)
- [🏗️ Architecture](#️-architecture)
- [🚀 Quick Start](#-quick-start)
- [📦 Project Structure](#-project-structure)
- [🔧 Technologies](#-technologies)
- [📚 API Documentation](#-api-documentation)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)

---

## 🌟 Features

### 📄 **Générateur de Résumé de Cours**
Analysez et résumez automatiquement vos fichiers PDF avec l'IA. Obtenez des résumés concis et structurés en quelques secondes.

### 🧠 **QCM de Compétences**
Générez des questionnaires à choix multiples personnalisés basés sur vos documents. Testez vos connaissances et améliorez votre apprentissage.

### 🔍 **Assistant de Recherche IA**
Recherche intelligente avec SerpAPI et analyse Gemini. Trouvez les informations les plus pertinentes sur le web.

### 🤖 **PrepGenius Bot - Assistant Virtuel**
Assistant conversationnel intelligent pour répondre à vos questions et vous guider dans votre apprentissage.

### ⚡ **Health Check**
Vérification en temps réel de l'état des services et de la disponibilité de l'API.

---

## 🏗️ Architecture

```
PrepGenius/
├── 📁 backend/                 # API FastAPI
│   ├── app/
│   │   ├── main.py            # Point d'entrée
│   │   ├── routers/           # Endpoints API
│   │   │   ├── health.py      # Health checks
│   │   │   ├── qcm.py         # Génération QCM
│   │   │   ├── summary.py     # Résumés PDF
│   │   │   ├── search.py      # Recherche IA
│   │   │   └── chatbot.py     # Assistant virtuel
│   │   ├── services/          # Services métier
│   │   │   ├── gemini.py      # Service Gemini
│   │   │   ├── pdf_extractor.py
│   │   │   ├── embedding.py   # Embeddings
│   │   │   └── qdrant_service.py
│   │   ├── models/            # Modèles de données
│   │   └── utils/             # Utilitaires
│   └── requirements.txt
│
└── 📁 my-project/              # Frontend React
    ├── src/
    │   ├── pages/             # Pages principales
    │   │   ├── HomePage.jsx
    │   │   ├── Resume.jsx
    │   │   ├── QCM.jsx
    │   │   └── AISearchAgent.jsx
    │   ├── components/        # Composants réutilisables
    │   │   ├── ChatInterface.jsx
    │   │   ├── Navbar.jsx
    │   │   └── Footer.jsx
    │   ├── services/          # Services API
    │   └── assets/            # Images et logos
    └── package.json
```

---

## 🚀 Quick Start

Testé avec **Python 3.13** et **Node.js 22** (npm 10) sous Linux. Les commandes ci-dessous partent de la racine du dépôt.

### 1. Cloner le dépôt

```bash
git clone https://github.com/yassinebenacha/carer-ia-app.git
cd carer-ia-app
```

### 2. Backend (FastAPI, terminal 1)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows : .venv\Scripts\activate
pip install -r requirements.txt    # installe aussi PyTorch : prévoir plusieurs Go
cp .env.example .env               # puis ajoutez vos clés dans .env
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- API : http://127.0.0.1:8000
- Documentation interactive : http://127.0.0.1:8000/docs

Le serveur démarre sans aucune clé. Les fonctionnalités IA ont besoin des leurs :

| Variable | Utilisée par | Obligatoire |
|----------|--------------|-------------|
| `GEMINI_API_KEY` | Résumés PDF, QCM, analyse des recherches | Oui, pour ces fonctionnalités |
| `SERPAPI_KEY` | Assistant de recherche web | Oui, pour la recherche |
| `NVIDIA_API_KEY` ou `OPENAI_API_KEY` | Chatbot, secours si Gemini ne répond pas | Oui, pour le chatbot |
| `OPENAI_BASE_URL`, `CHAT_MODEL` | Fournisseur et modèle du chatbot (NVIDIA par défaut) | Non |
| `GEMINI_MODEL`, `GEMINI_TIMEOUT` | Modèle Gemini et délai avant secours | Non |
| `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_BASE_URL` | Second modèle de secours | Non |
| `QDRANT_URL`, `QDRANT_API_KEY` | Qdrant Cloud pour les QCM (sinon stockage local dans `/data/home/qdrant-storage`) | Non |
| `QDRANT_ADMIN_TOKEN` | Protège `/api/search-content` et `/api/cleanup-document/{id}` | Non |
| `CORS_ALLOWED_ORIGINS` | Origines autorisées, séparées par des virgules | Non |

Le détail et les valeurs par défaut sont dans [`backend/.env.example`](backend/.env.example).

> Au premier appel des QCM, le modèle d'embedding `distiluse-base-multilingual-cased-v1` est téléchargé depuis Hugging Face.

### 3. Frontend (React, terminal 2)

```bash
cd my-project
npm ci
cp .env.example .env               # VITE_API_URL=http://127.0.0.1:8000
npm start
```

Application : http://localhost:3000

> Pas encore de capture d'écran dans ce README : l'environnement utilisé pour cette mise à jour ne pouvait pas lancer de navigateur.

### 4. Tests et build

```bash
cd my-project
CI=true npm test -- --watchAll=false
VITE_API_URL=https://api.example.com npm run build   # le build exige une URL en https://
```

Le backend n'a pas encore de tests ; la CI vérifie qu'il s'installe, qu'il démarre et qu'il répond.

---

## 📦 Project Structure

### Backend - FastAPI
- **Framework:** FastAPI + Uvicorn
- **Validation:** Pydantic
- **IA/ML:** Google Generative AI, OpenAI, Sentence Transformers
- **Base de données:** Qdrant (vectorielle)
- **PDF:** PyMuPDF
- **Recherche:** SerpAPI

### Frontend - React
- **Framework:** React 18.3+
- **Routing:** React Router v7
- **Styling:** Tailwind CSS
- **Animations:** Framer Motion
- **Auth:** Firebase
- **HTTP Client:** Axios
- **Export:** jsPDF, html2canvas

---

## 🔧 Technologies

| Catégorie | Technologies |
|-----------|--------------|
| **Backend** | FastAPI, Uvicorn, Python 3.8+ |
| **Frontend** | React, React Router, Tailwind CSS |
| **IA/ML** | Google Gemini, OpenAI GPT, Sentence Transformers |
| **Database** | Qdrant (Vector DB) |
| **Auth** | Firebase |
| **APIs** | SerpAPI, Google Generative AI, OpenAI |
| **Tools** | PyMuPDF, Scikit-learn, Framer Motion |

---

## 📚 API Documentation

### Endpoints Principaux

#### 📄 Résumés
```
POST /api/summarize/pdf
```
Génère un résumé d'un fichier PDF.

#### 🧠 QCM
```
POST /api/generate-qcm
```
Génère un questionnaire à choix multiples.

#### 🔍 Recherche
```
POST /api/search
GET /api/search/types
```
Effectue une recherche intelligente.

#### 🤖 ChatBot
```
POST /api/chat
GET /api/chat/history/{session_id}
POST /api/chat/new-session
```
Interaction avec l'assistant virtuel.

#### ⚡ Health
```
GET /health
```
Vérification de l'état des services.

**Documentation complète:** `http://localhost:8000/docs`

---

## 🤝 Contributing

Les contributions sont les bienvenues ! Pour contribuer :

1. Fork le projet
2. Créez une branche (`git checkout -b feature/AmazingFeature`)
3. Committez vos changements (`git commit -m 'Add AmazingFeature'`)
4. Poussez vers la branche (`git push origin feature/AmazingFeature`)
5. Ouvrez une Pull Request

---

## 📄 License

Ce projet est sous licence Apache 2.0. Voir le fichier [LICENSE](LICENSE) pour plus de détails.

---

<div align="center">

### 🌟 Aimez ce projet ? Donnez-lui une ⭐ !

**PrepGenius** - Révélez votre potentiel de carrière avec l'IA

[⬆ Retour en haut](#-prepgenius---intelligent-learning-platform)

</div>

