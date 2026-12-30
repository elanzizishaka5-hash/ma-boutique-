import os
import psycopg2
from psycopg2.extras import RealDictCursor
from dotenv import load_dotenv

load_dotenv()

def get_connection():
    return psycopg2.connect(
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        host=os.getenv("DB_HOST"),
        port=os.getenv("DB_PORT"),
        cursor_factory=RealDictCursor
    )

def init_db():
    conn = get_connection()
    cursor = conn.cursor()

    # 1. Table des produits
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS produits (
            id INTEGER PRIMARY KEY,
            nom VARCHAR(100) NOT NULL,
            prix NUMERIC(10, 2) NOT NULL,
            rayon VARCHAR(50) NOT NULL,
            stock INTEGER NOT NULL DEFAULT 10,
            image_url TEXT
        );
    """)

    # Ajout de la colonne stock sur la table produits si elle n'existe pas encore
    cursor.execute("""
        ALTER TABLE produits
        ADD COLUMN IF NOT EXISTS stock INTEGER NOT NULL DEFAULT 10;
    """)

    # Ajout de la colonne image_url sur la table produits si elle n'existe pas encore
    cursor.execute("""
        ALTER TABLE produits
        ADD COLUMN IF NOT EXISTS image_url TEXT;
    """)

    # 2. Table des commandes validées
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS commandes (
            id SERIAL PRIMARY KEY,
            nb_articles INTEGER NOT NULL,
            total NUMERIC(10, 2) NOT NULL,
            date_commande TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)

    # 3. Table utilisateurs
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS utilisateurs (
            id SERIAL PRIMARY KEY,
            email VARCHAR(255) UNIQUE NOT NULL,
            mot_de_passe VARCHAR(255) NOT NULL,
            date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)
    # Ajout de la colonne role sur la table utilisateurs (client par défaut)
    cursor.execute("""
        ALTER TABLE utilisateurs
        ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'client';
    """)

    # Ajout de la colonne utilisateur_id sur la table commandes si elle n'existe pas encore
    cursor.execute("""
        ALTER TABLE commandes
        ADD COLUMN IF NOT EXISTS utilisateur_id INTEGER REFERENCES utilisateurs(id);
    """)

    # Insertion des produits initiaux si la table est vide
    cursor.execute("SELECT COUNT(*) AS nb FROM produits;")
    if cursor.fetchone()["nb"] == 0:
        produits_initiaux = [
            (1, "Gel Hydroalcoolique", 3.99, "Hygiène", 10, "/images/gel.jpg"),
            (2, "Spray Nasal Eau de Mer", 4.99, "Premiers soins", 10, "/images/spray.jpg"),
            (3, "Vitamine D3", 5.99, "Compléments", 10, "/images/vitamine.jpg"),
            (4, "Crème Hydratante", 8.50, "Hygiène", 10, "/images/creme.jpg"),
        ]
        cursor.executemany(
            "INSERT INTO produits (id, nom, prix, rayon, stock, image_url) VALUES (%s, %s, %s, %s, %s, %s);",
            produits_initiaux
        )

    # Attribution des images locales par défaut pour les produits déjà en base
    cursor.execute("""
        UPDATE produits
        SET image_url = CASE
            WHEN nom ILIKE '%Gel%' THEN '/images/gel.jpg'
            WHEN nom ILIKE '%Spray%' THEN '/images/spray.jpg'
            WHEN nom ILIKE '%Vitamine%' THEN '/images/vitamine.jpg'
            WHEN nom ILIKE '%Crème%' THEN '/images/creme.jpg'
            ELSE '/images/gel.jpg'
        END
        WHERE image_url IS NULL OR image_url = '' OR image_url LIKE 'https://%';
    """)

    conn.commit()
    cursor.close()
    conn.close()