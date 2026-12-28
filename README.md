# PharmaNova

Application web de pharmacie en ligne développée dans le cadre de ma préparation au **BTS SIO option SLAM**.

## Stack technique

* **Frontend :** React.js, Vite, HTML, CSS, JavaScript
* **Backend :** Python, FastAPI, Uvicorn
* **Base de données :** PostgreSQL (`psycopg2`)
* **Sécurité :** Variables d'environnement (`.env` ignoré par Git via `python-dotenv`), requêtes SQL paramétrées, validation des prix côté serveur, CORS configuré.

## Fonctionnalités actuelles

* **Catalogue dynamique** chargé depuis PostgreSQL (`GET /produits`).
* **Panier interactif** avec validation sécurisée des commandes côté serveur (`POST /commander`).
* **Assistant conseil** intégré dans l'interface React (`POST /conseil`).

## Lancer le projet en local

### 1. Backend (FastAPI + PostgreSQL)

```bash
cd backend
# Activer l'environnement virtuel
venv\Scripts\activate  # Windows
# source venv/bin/activate  # macOS / Linux

uvicorn main:app --reload
