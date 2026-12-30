import os
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from database import get_connection, init_db

load_dotenv()

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
JWT_ALGORITHM = "HS256"
security = HTTPBearer()


class UtilisateurAuth(BaseModel):
    email: str
    mot_de_passe: str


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


def creer_token(utilisateur_id: int, email: str) -> str:
    payload = {
        "sub": str(utilisateur_id),
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=24),
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def verifier_token(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> int:
    token = credentials.credentials
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        return int(payload["sub"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=401, detail="Session expirée, veuillez vous reconnecter."
        )
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token invalide.")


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
def lister_commandes(utilisateur_id: int = Depends(verifier_token)):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "SELECT id, total, date_commande FROM commandes WHERE utilisateur_id = %s ORDER BY id DESC;",
        (utilisateur_id,),
    )

    lignes = cur.fetchall()
    resultat = []
    for ligne in lignes:
        cur.execute(
            """
            SELECT p.nom, cp.quantite, cp.prix_unitaire
            FROM commandes_produits cp
            JOIN produits p ON cp.produit_id = p.id
            WHERE cp.commande_id = %s;
            """,
            (ligne["id"],),
        )
        articles = [
            {
                "nom": a["nom"],
                "quantite": a["quantite"],
                "prix_unitaire": float(a["prix_unitaire"]),
            }
            for a in cur.fetchall()
        ]
        resultat.append(
            {
                "id": ligne["id"],
                "total": float(ligne["total"]),
                "date_commande": str(ligne["date_commande"])
                if ligne["date_commande"]
                else "",
                "articles": articles,
            }
        )

    cur.close()
    conn.close()
    return resultat


@app.get("/")
def lire_accueil():
    return {
        "statut": "en ligne",
        "message": "Bienvenue sur le serveur Python PharmaNova",
    }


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
        return {
            "reponse": "Conseil PharmaNova : Le Spray Nasal Eau de Mer (4,99 €) aide à dégager les voies nasales."
        }
    elif "fatigue" in texte or "énergie" in texte:
        return {
            "reponse": "Conseil PharmaNova : La Vitamine D3 (5,99 €) contribue à réduire la fatigue."
        }
    else:
        return {
            "reponse": "Pour ce besoin spécifique, nous vous recommandons de demander l'avis d'un pharmacien."
        }


# Route POST : valide la commande côté serveur et l'enregistre dans PostgreSQL
@app.post("/commander")
def valider_commande(
    commande: CommandeClient, utilisateur_id: int = Depends(verifier_token)
):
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
        "INSERT INTO commandes (nb_articles, total, utilisateur_id) VALUES (%s, %s, %s) RETURNING id;",
        (len(articles_trouves), round(total_securise, 2), utilisateur_id),
    )
    commande_id = cursor.fetchone()["id"]

    # Compte la quantité de chaque produit commandé
    compteur = {}
    for prod_id in commande.ids_produits:
        compteur[prod_id] = compteur.get(prod_id, 0) + 1

    # Enregistre le détail de chaque produit dans commandes_produits
    for prod_id, qte in compteur.items():
        for produit in catalogue_serveur:
            if produit["id"] == prod_id:
                cursor.execute(
                    """
                    INSERT INTO commandes_produits (commande_id, produit_id, quantite, prix_unitaire)
                    VALUES (%s, %s, %s, %s);
                    """,
                    (commande_id, prod_id, qte, produit["prix"]),
                )
                break

    conn.commit()
    cursor.close()
    conn.close()

    return {
        "statut": "validee",
        "nb_articles": len(articles_trouves),
        "total_certifie": round(total_securise, 2),
        "message": f"Commande validée : {len(articles_trouves)} article(s) pour un total certifié de {total_securise:.2f} €.",
    }


@app.post("/inscription")
def inscription(data: UtilisateurAuth):
    email = data.email.strip().lower()
    if not email or len(data.mot_de_passe) < 6:
        raise HTTPException(
            status_code=400,
            detail="Email invalide ou mot de passe trop court (6 caractères minimum).",
        )

    # Hachage sécurisé du mot de passe avec un sel (salt) généré aléatoirement
    mot_de_passe_hache = bcrypt.hashpw(
        data.mot_de_passe.encode("utf-8"), bcrypt.gensalt()
    ).decode("utf-8")

    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO utilisateurs (email, mot_de_passe) VALUES (%s, %s) RETURNING id, email;",
            (email, mot_de_passe_hache),
        )
        utilisateur = cursor.fetchone()
        conn.commit()
        return {"message": "Compte créé avec succès !", "utilisateur": utilisateur}
    except Exception:
        conn.rollback()
        raise HTTPException(status_code=400, detail="Cet email est déjà utilisé.")
    finally:
        cursor.close()
        conn.close()


@app.post("/connexion")
def connexion(data: UtilisateurAuth):
    email = data.email.strip().lower()
    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "SELECT id, email, mot_de_passe FROM utilisateurs WHERE email = %s;",
            (email,),
        )
        utilisateur = cursor.fetchone()
    finally:
        cursor.close()
        conn.close()

    if not utilisateur:
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect.")

    # Vérification du mot de passe saisi contre le hash stocké en base
    mot_de_passe_valide = bcrypt.checkpw(
        data.mot_de_passe.encode("utf-8"),
        utilisateur["mot_de_passe"].encode("utf-8"),
    )
    if not mot_de_passe_valide:
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect.")

    token = creer_token(utilisateur["id"], utilisateur["email"])

    return {
        "message": "Connexion réussie !",
        "token": token,
        "utilisateur": {"id": utilisateur["id"], "email": utilisateur["email"]},
    }