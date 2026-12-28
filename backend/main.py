from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from database import get_connection, init_db

app = FastAPI(title="API PharmaNova")

# Création automatique des tables PostgreSQL au démarrage du serveur
init_db()

# Autorise uniquement le front-end local (réflexe E7)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

# Données centralisées côté serveur pour sécuriser le calcul des prix
catalogue_serveur = [
    {"id": 1, "nom": "Gel Hydroalcoolique", "prix": 3.99, "rayon": "Hygiène"},
    {"id": 2, "nom": "Spray Nasal Eau de Mer", "prix": 4.99, "rayon": "Premiers soins"},
    {"id": 3, "nom": "Vitamine D3", "prix": 5.99, "rayon": "Compléments"},
    {"id": 4, "nom": "Crème Hydratante", "prix": 8.50, "rayon": "Hygiène"},
]

# Modèle Pydantic pour l'assistant IA
class QuestionClient(BaseModel):
    message: str

# Modèle Pydantic pour la commande
class CommandeClient(BaseModel):
    ids_produits: list[int]

@app.get("/commandes")
def lister_commandes():
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "SELECT id, total, date_commande FROM commandes ORDER BY id DESC;"
    )
    lignes = cur.fetchall()
    cur.close()
    conn.close()

    return [
        {
            "id": ligne["id"],
            "total": float(ligne["total"]),
            "date_commande": str(ligne["date_commande"]) if ligne["date_commande"] else "",
        }
        for ligne in lignes
    ]

@app.get("/")
def lire_accueil():
    return {"statut": "en ligne", "message": "Bienvenue sur le serveur Python PharmaNova"}

# Route GET : lit le catalogue directement depuis PostgreSQL
@app.get("/produits")
def lire_produits():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, nom, prix, rayon FROM produits ORDER BY id;")
    produits = cursor.fetchall()
    cursor.close()
    conn.close()
    # Conversion de Numeric PostgreSQL en float pour JSON
    for p in produits:
        p["prix"] = float(p["prix"])
    return produits

# Route POST : assistant conseil côté serveur
@app.post("/conseil")
def donner_conseil(question: QuestionClient):
    texte = question.message.lower()
    if "nez" in texte or "rhume" in texte:
        return {"reponse": "Conseil PharmaNova : Le Spray Nasal Eau de Mer (4,99 €) aide à dégager les voies nasales."}
    elif "fatigue" in texte or "énergie" in texte:
        return {"reponse": "Conseil PharmaNova : La Vitamine D3 (5,99 €) contribue à réduire la fatigue."}
    else:
        return {"reponse": "Pour ce besoin spécifique, nous vous recommandons de demander l'avis d'un pharmacien."}

# Route POST : valide la commande côté serveur et l'enregistre dans PostgreSQL
@app.post("/commander")
def valider_commande(commande: CommandeClient):
    if not commande.ids_produits:
        return {"statut": "erreur", "message": "Votre panier est vide."}

    total_securise = 0.0
    articles_trouves = []

    for prod_id in commande.ids_produits:
        for produit in catalogue_serveur:
            if produit["id"] == prod_id:
                total_securise += produit["prix"]
                articles_trouves.append(produit["nom"])

    # Enregistrement de la commande validée dans PostgreSQL
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO commandes (nb_articles, total) VALUES (%s, %s);",
        (len(articles_trouves), round(total_securise, 2))
    )
    conn.commit()
    cursor.close()
    conn.close()

    return {
        "statut": "validee",
        "nb_articles": len(articles_trouves),
        "total_certifie": round(total_securise, 2),
        "message": f"Commande validée : {len(articles_trouves)} article(s) pour un total certifié de {total_securise:.2f} €."
    }