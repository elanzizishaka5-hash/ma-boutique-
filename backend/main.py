from fastapi import FastAPI

app = FastAPI(title="API PharmaNova")

@app.get("/")
def lire_accueil():
    return {"statut": "en ligne", "message": "Bienvenue sur le serveur Python PharmaNova"}
