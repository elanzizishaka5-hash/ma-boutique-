import { useEffect, useState } from "react";
import "./App.css";

function App() {
  const [produits, setProduits] = useState([]);
  const [panier, setPanier] = useState([]);
  const [erreur, setErreur] = useState("");
  const [messageCommande, setMessageCommande] = useState("");
  const [question, setQuestion] = useState("");
  const [reponseConseil, setReponseConseil] = useState("");

  useEffect(() => {
    fetch("http://127.0.0.1:8000/produits")
      .then((res) => {
        if (!res.ok) throw new Error("Erreur serveur");
        return res.json();
      })
      .then((data) => setProduits(data))
      .catch(() => setErreur("Impossible de charger le catalogue PharmaNova."));
  }, []);

  function ajouterAuPanier(produit) {
    setPanier([...panier, produit]);
    setMessageCommande("");
  }

  function viderPanier() {
    setPanier([]);
    setMessageCommande("");
  }

  const totalEstime = panier.reduce((somme, item) => somme + item.prix, 0);

  async function validerCommande() {
    if (panier.length === 0) return;

    const ids_produits = panier.map((item) => item.id);

    try {
      const res = await fetch("http://127.0.0.1:8000/commander", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids_produits }),
      });
      const data = await res.json();

      if (data.statut === "validee") {
        setMessageCommande(data.message);
        setPanier([]);
        setErreur("");
      } else {
        setErreur(data.message || "Erreur lors de la validation.");
      }
    } catch {
      setErreur("Impossible de contacter le serveur pour valider la commande.");
    }
  }
  async function demanderConseil(e) {
    e.preventDefault(); // Empêche le rechargement de la page
    if (!question.trim()) return;

    try {
      const res = await fetch("http://127.0.0.1:8000/conseil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question }),
      });
      const data = await res.json();
      setReponseConseil(data.reponse);
      setQuestion("");
    } catch {
      setErreur("Impossible de joindre l'assistant conseil.");
    }
  }

  return (
    <main className="conteneur">
      <header className="entete">
        <h1>PharmaNova</h1>
        <p>Votre pharmacie en ligne — Catalogue & assistant conseil</p>
      </header>

      {erreur && <p className="message-erreur">{erreur}</p>}

      <section className="carte panier-resume">
        <h2>Votre panier ({panier.length})</h2>
        <p className="panier-total">
          Total estimé : {totalEstime.toFixed(2).replace(".", ",")} €
        </p>
        <div className="panier-actions">
          <button
            className="btn-primaire"
            onClick={validerCommande}
            disabled={panier.length === 0}
          >
            Valider la commande
          </button>
          <button
            className="btn-secondaire"
            onClick={viderPanier}
            disabled={panier.length === 0}
          >
            Vider le panier
          </button>
        </div>
        {messageCommande && <p className="message-succes">{messageCommande}</p>}
      </section>

      <h2 className="titre-section">Nos produits</h2>
      <ul className="grille-produits">
        {produits.map((p) => (
          <li key={p.id} className="carte-produit">
            <div>
              <h3 className="produit-nom">{p.nom}</h3>
              <p className="produit-prix">
                {Number(p.prix).toFixed(2).replace(".", ",")} €
              </p>
            </div>
            <button
              className="btn-primaire"
              onClick={() => ajouterAuPanier(p)}
            >
              Ajouter au panier
            </button>
          </li>
        ))}
      </ul>

      <section className="carte">
        <h2>Assistant Conseil PharmaNova</h2>
        <form onSubmit={demanderConseil} className="form-conseil">
          <input
            type="text"
            className="input-conseil"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ex. : j'ai le nez bouché ou je suis fatigué"
          />
          <button type="submit" className="btn-primaire">
            Demander
          </button>
        </form>
        {reponseConseil && (
          <p className="reponse-conseil">{reponseConseil}</p>
        )}
      </section>
    </main>
  );
}

export default App;