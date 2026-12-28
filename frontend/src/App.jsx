import { useEffect, useState } from "react";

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
    <main style={{ maxWidth: "800px", margin: "2rem auto", fontFamily: "sans-serif" }}>
      <h1>PharmaNova — Catalogue</h1>
      {erreur && <p style={{ color: "red" }}>{erreur}</p>}

      <section style={{ border: "1px solid #ccc", padding: "1rem", borderRadius: "8px", marginBottom: "1.5rem" }}>
        <h2>Panier ({panier.length} article{panier.length > 1 ? "s" : ""})</h2>
        <p>
          Total estimé : <strong>{totalEstime.toFixed(2).replace(".", ",")} €</strong>
        </p>
        <button onClick={validerCommande} disabled={panier.length === 0} style={{ marginRight: "0.5rem" }}>
          Valider la commande
        </button>
        <button onClick={viderPanier} disabled={panier.length === 0}>
          Vider le panier
        </button>
        {messageCommande && <p style={{ color: "green", marginTop: "0.75rem" }}>{messageCommande}</p>}
      </section>

      <ul style={{ listStyle: "none", padding: 0 }}>
        {produits.map((p) => (
          <li
            key={p.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "0.75rem",
              borderBottom: "1px solid #eee",
            }}
          >
            <span>
              <strong>{p.nom}</strong> ({p.rayon}) — {p.prix.toFixed(2).replace(".", ",")} €
            </span>
            <button onClick={() => ajouterAuPanier(p)}>Ajouter au panier</button>
          </li>
        ))}
      </ul>
        <section style={{ border: "1px solid #ccc", padding: "1rem", borderRadius: "8px", marginTop: "1.5rem" }}>
        <h2>Assistant Conseil PharmaNova</h2>
        <form onSubmit={demanderConseil} style={{ display: "flex", gap: "0.5rem" }}>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ex. : j'ai le nez bouché ou je suis fatigué"
            style={{ flex: 1, padding: "0.5rem" }}
          />
          <button type="submit">Demander</button>
        </form>
        {reponseConseil && (
          <p style={{ marginTop: "0.75rem", background: "#f4f8ff", padding: "0.75rem", borderRadius: "6px" }}>
            {reponseConseil}
          </p>
        )}
      </section>
    </main>
  );
}

export default App;