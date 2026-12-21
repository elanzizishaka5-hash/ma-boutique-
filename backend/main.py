from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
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

# Modèle Pydantic : vérifie que le front-end envoie bien une liste de nombres entiers (les ID des produits)
class CommandeClient(BaseModel):
    ids_produits: list[int]

# Route HTTP POST : reçoit une commande pour la vérifier et la valider côté serveur
@app.post("/commander")
def valider_commande(commande: CommandeClient):
    # Sécurité E7 : si la liste d'ID est vide, on bloque la commande immédiatement
    if not commande.ids_produits:
        return {"statut": "erreur", "message": "Votre panier est vide."}

    # Initialisation du montant total (recalculé à zéro côté serveur) et de la liste des noms
    total_securise = 0.0
    articles_trouves = []

    # On parcourt chaque identifiant de produit envoyé par le navigateur
    for prod_id in commande.ids_produits:
        # On cherche le produit correspondant dans le vrai catalogue du serveur
        for produit in catalogue_serveur:
            if produit["id"] == prod_id:
                # On additionne le vrai prix serveur (jamais le prix venu du client)
                total_securise += produit["prix"]
                articles_trouves.append(produit["nom"])

    # On renvoie la réponse JSON certifiée au navigateur
    return {
        "statut": "validee",
        "nb_articles": len(articles_trouves),
        "total_certifie": round(total_securise, 2), # Arrondi à 2 décimales pour éviter les erreurs de virgule flottante
        "message": f"Commande validée : {len(articles_trouves)} article(s) pour un total certifié de {total_securise:.2f} €."
    }