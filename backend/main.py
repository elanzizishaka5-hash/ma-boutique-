from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="API PharmaNova")

# autorise uniquement le front-end local
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500", "http://localhost:5500"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

# Données centralisées côté serveur Python
catalogue_serveur = [
    {"id": 1, "nom": "Gel Hydroalcoolique", "prix": 3.99, "rayon": "Hygiène"},
    {"id": 2, "nom": "Spray Nasal Eau de Mer", "prix": 4.99, "rayon": "Premiers soins"},
    {"id": 3, "nom": "Vitamine D3", "prix": 5.99, "rayon": "Compléments"},
    {"id": 4, "nom": "Crème Hydratante", "prix": 8.50, "rayon": "Hygiène"}
]

@app.get("/")
def lire_accueil():
    return {"statut": "en ligne", "message": "Bienvenue sur le serveur Python PharmaNova"}

@app.get("/produits")
def lire_produits():
    return catalogue_serveur