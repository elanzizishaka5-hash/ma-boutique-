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


class NouveauProduit(BaseModel):
    nom: str
    prix: float
    rayon: str
    stock: int
    image_url: str = "/images/gel.jpg"


class MiseAJourStock(BaseModel):
    stock: int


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


def creer_token(utilisateur_id: int, email: str, role: str) -> str:
    payload = {
        "sub": str(utilisateur_id),
        "email": email,
        "role": role,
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


def verifier_admin(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> int:
    token = credentials.credentials
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=401, detail="Session expirée, veuillez vous reconnecter."
        )
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token invalide.")

    if payload.get("role") != "admin":
        raise HTTPException(
            status_code=403, detail="Accès réservé aux administrateurs."
        )
    return int(payload["sub"])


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


# Route GET : lit le catalogue et les stocks directement depuis PostgreSQL
@app.get("/produits")
def lire_produits():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, nom, prix, rayon, stock, image_url FROM produits ORDER BY id;"
    )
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


# Route POST : vérifie le stock, calcule le total depuis PostgreSQL, décrémente le stock et enregistre la commande
@app.post("/commander")
def valider_commande(
    commande: CommandeClient, utilisateur_id: int = Depends(verifier_token)
):
    if not commande.ids_produits:
        raise HTTPException(status_code=400, detail="Votre panier est vide.")

    # Compte la quantité demandée pour chaque produit
    compteur = {}
    for prod_id in commande.ids_produits:
        compteur[prod_id] = compteur.get(prod_id, 0) + 1

    conn = get_connection()
    cursor = conn.cursor()
    try:
        total_securise = 0.0
        nb_articles = 0
        lignes_a_inserer = []

        for prod_id, qte in compteur.items():
            # FOR UPDATE verrouille la ligne pendant la transaction (évite les ventes en double)
            cursor.execute(
                "SELECT id, nom, prix, stock FROM produits WHERE id = %s FOR UPDATE;",
                (prod_id,),
            )
            produit = cursor.fetchone()
            if not produit:
                raise HTTPException(
                    status_code=404, detail=f"Produit #{prod_id} introuvable."
                )
            if produit["stock"] < qte:
                raise HTTPException(
                    status_code=400,
                    detail=f"Stock insuffisant pour {produit['nom']} (restant : {produit['stock']}).",
                )

            prix_unitaire = float(produit["prix"])
            total_securise += prix_unitaire * qte
            nb_articles += qte
            lignes_a_inserer.append((prod_id, qte, prix_unitaire))

        # 1. Enregistrement de la commande
        cursor.execute(
            "INSERT INTO commandes (nb_articles, total, utilisateur_id) VALUES (%s, %s, %s) RETURNING id;",
            (nb_articles, round(total_securise, 2), utilisateur_id),
        )
        commande_id = cursor.fetchone()["id"]

        # 2. Enregistrement du détail et décrémentation du stock
        for prod_id, qte, prix_unitaire in lignes_a_inserer:
            cursor.execute(
                """
                INSERT INTO commandes_produits (commande_id, produit_id, quantite, prix_unitaire)
                VALUES (%s, %s, %s, %s);
                """,
                (commande_id, prod_id, qte, prix_unitaire),
            )
            cursor.execute(
                "UPDATE produits SET stock = stock - %s WHERE id = %s;",
                (qte, prod_id),
            )

        conn.commit()
    except HTTPException:
        conn.rollback()
        raise
    except Exception:
        conn.rollback()
        raise HTTPException(
            status_code=500, detail="Erreur lors de l'enregistrement de la commande."
        )
    finally:
        cursor.close()
        conn.close()

    return {
        "statut": "validee",
        "nb_articles": nb_articles,
        "total_certifie": round(total_securise, 2),
        "message": f"Commande validée : {nb_articles} article(s) pour un total certifié de {total_securise:.2f} €.",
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
            "INSERT INTO utilisateurs (email, mot_de_passe) VALUES (%s, %s) RETURNING id, email, role;",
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
            "SELECT id, email, mot_de_passe, role FROM utilisateurs WHERE email = %s;",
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

    token = creer_token(utilisateur["id"], utilisateur["email"], utilisateur["role"])

    return {
        "message": "Connexion réussie !",
        "token": token,
        "utilisateur": {
            "id": utilisateur["id"],
            "email": utilisateur["email"],
            "role": utilisateur["role"],
        },
    }


@app.post("/admin/produits")
def ajouter_produit(
    data: NouveauProduit, admin_id: int = Depends(verifier_admin)
):
    if not data.nom.strip() or data.prix <= 0 or data.stock < 0:
        raise HTTPException(status_code=400, detail="Données produit invalides.")

    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM produits;")
        next_id = cursor.fetchone()["next_id"]
        cursor.execute(
            """
            INSERT INTO produits (id, nom, prix, rayon, stock, image_url)
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING id, nom, prix, rayon, stock, image_url;
            """,
            (
                next_id,
                data.nom.strip(),
                data.prix,
                data.rayon.strip(),
                data.stock,
                data.image_url.strip() or "/images/gel.jpg",
            ),
        )
        produit = cursor.fetchone()
        produit["prix"] = float(produit["prix"])
        conn.commit()
        return {"message": "Produit ajouté !", "produit": produit}
    finally:
        cursor.close()
        conn.close()


@app.post("/admin/produits/{produit_id}/stock")
def modifier_stock(
    produit_id: int,
    data: MiseAJourStock,
    admin_id: int = Depends(verifier_admin),
):
    if data.stock < 0:
        raise HTTPException(
            status_code=400, detail="Le stock ne peut pas être négatif."
        )

    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "UPDATE produits SET stock = %s WHERE id = %s RETURNING id, nom, stock;",
            (data.stock, produit_id),
        )
        produit = cursor.fetchone()
        if not produit:
            raise HTTPException(status_code=404, detail="Produit introuvable.")
        conn.commit()
        return {"message": "Stock mis à jour !", "produit": produit}
    finally:
        cursor.close()
        conn.close()