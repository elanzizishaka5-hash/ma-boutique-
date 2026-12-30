import { useEffect, useState } from "react";
import "./App.css";

function App() {
  const [produits, setProduits] = useState([]);
  const [panier, setPanier] = useState([]);
  const [erreur, setErreur] = useState("");
  const [messageCommande, setMessageCommande] = useState("");
  const [question, setQuestion] = useState("");
  const [reponseConseil, setReponseConseil] = useState("");
  const [commandes, setCommandes] = useState([]);
  const [recherche, setRecherche] = useState("");
  const [utilisateur, setUtilisateur] = useState(() => {
    const saved = localStorage.getItem("pharmanova_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [emailAuth, setEmailAuth] = useState("");
  const [mdpAuth, setMdpAuth] = useState("");
  const [modeInscription, setModeInscription] = useState(false);
  const [messageAuth, setMessageAuth] = useState("");

  // États pour le panneau Administration
  const [nomProduit, setNomProduit] = useState("");
  const [prixProduit, setPrixProduit] = useState("");
  const [rayonProduit, setRayonProduit] = useState("Hygiène");
  const [stockProduit, setStockProduit] = useState("10");
  const [imageProduit, setImageProduit] = useState("/images/gel.jpg");
  const [messageAdmin, setMessageAdmin] = useState("");

  function chargerProduits() {
    fetch("http://127.0.0.1:8000/produits")
      .then((res) => {
        if (!res.ok) throw new Error("Erreur serveur");
        return res.json();
      })
      .then((data) => setProduits(data))
      .catch(() => setErreur("Impossible de charger le catalogue PharmaNova."));
  }

  function chargerCommandes() {
    const token = localStorage.getItem("pharmanova_token");
    if (!utilisateur || !token) {
      setCommandes([]);
      return;
    }

    fetch("http://127.0.0.1:8000/commandes", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Session expirée");
        return res.json();
      })
      .then((data) => setCommandes(data))
      .catch(() =>
        setErreur("Impossible de charger l'historique des commandes.")
      );
  }

  useEffect(() => {
    chargerProduits();
  }, []);

  // Recharge automatiquement l'historique quand l'utilisateur se connecte / déconnecte
  useEffect(() => {
    chargerCommandes();
  }, [utilisateur]);

  function ajouterAuPanier(produit) {
    const existe = panier.find((item) => item.id === produit.id);

    if (existe) {
      setPanier(
        panier.map((item) =>
          item.id === produit.id
            ? { ...item, quantite: item.quantite + 1 }
            : item
        )
      );
    } else {
      setPanier([...panier, { ...produit, quantite: 1 }]);
    }

    setMessageCommande("");
  }

  function diminuerQuantite(id) {
    setPanier(
      panier
        .map((item) =>
          item.id === id ? { ...item, quantite: item.quantite - 1 } : item
        )
        .filter((item) => item.quantite > 0)
    );
    setMessageCommande("");
  }

  function viderPanier() {
    setPanier([]);
    setMessageCommande("");
  }

  const nbArticles = panier.reduce((acc, p) => acc + p.quantite, 0);
  const totalEstime = panier.reduce(
    (acc, p) => acc + Number(p.prix) * p.quantite,
    0
  );

  async function validerCommande() {
    if (panier.length === 0) return;

    const token = localStorage.getItem("pharmanova_token");
    if (!token) {
      setErreur("Veuillez vous connecter pour valider une commande.");
      return;
    }

    setErreur("");
    try {
      const res = await fetch("http://127.0.0.1:8000/commander", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ids_produits: panier.flatMap((p) => Array(p.quantite).fill(p.id)),
        }),
      });
      const data = await res.json();

      if (res.ok) {
        setMessageCommande(data.message);
        setPanier([]);
        chargerCommandes();
        chargerProduits();
      } else {
        setErreur(data.detail || "Erreur lors de la validation.");
      }
    } catch {
      setErreur("Impossible de contacter le serveur pour valider la commande.");
    }
  }

  async function demanderConseil(e) {
    e.preventDefault();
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

  const produitsFiltres = produits.filter((p) =>
    p.nom.toLowerCase().includes(recherche.toLowerCase())
  );

  async function gererAuth(e) {
    e.preventDefault();
    setMessageAuth("");
    setErreur("");
    const route = modeInscription ? "/inscription" : "/connexion";
    try {
      const res = await fetch(`http://127.0.0.1:8000${route}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailAuth, mot_de_passe: mdpAuth }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessageAuth(data.detail || "Erreur d'authentification.");
        return;
      }

      if (data.token) {
        localStorage.setItem("pharmanova_token", data.token);
      }

      setUtilisateur(data.utilisateur);
      localStorage.setItem("pharmanova_user", JSON.stringify(data.utilisateur));
      setEmailAuth("");
      setMdpAuth("");
      setMessageAuth(data.message);
    } catch {
      setMessageAuth("Impossible de joindre le serveur.");
    }
  }

  async function ajouterProduitAdmin(e) {
    e.preventDefault();
    setMessageAdmin("");
    const token = localStorage.getItem("pharmanova_token");
    try {
      const res = await fetch("http://127.0.0.1:8000/admin/produits", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nom: nomProduit,
          prix: parseFloat(prixProduit),
          rayon: rayonProduit,
          stock: parseInt(stockProduit, 10),
          image_url: imageProduit.trim() || "/images/gel.jpg",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessageAdmin(data.detail || "Erreur lors de l'ajout.");
        return;
      }
      setMessageAdmin(data.message);
      setNomProduit("");
      setPrixProduit("");
      setStockProduit("10");
      setImageProduit("/images/gel.jpg");
      chargerProduits();
    } catch {
      setMessageAdmin("Impossible de contacter le serveur.");
    }
  }

  async function modifierStockAdmin(produitId, nouveauStock) {
    const token = localStorage.getItem("pharmanova_token");
    try {
      const res = await fetch(
        `http://127.0.0.1:8000/admin/produits/${produitId}/stock`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ stock: parseInt(nouveauStock, 10) }),
        }
      );
      const data = await res.json();
      if (res.ok) {
        setMessageAdmin(data.message);
        chargerProduits();
      } else {
        setMessageAdmin(data.detail || "Erreur lors de la mise à jour.");
      }
    } catch {
      setMessageAdmin("Impossible de contacter le serveur.");
    }
  }

  return (
    <main className="conteneur">
      <header className="entete">
        <h1>PharmaNova</h1>
        <p>Votre pharmacie en ligne — Catalogue & assistant conseil</p>
        <section className="carte">
          {utilisateur ? (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "1rem",
                flexWrap: "wrap",
              }}
            >
              <span>
                Connecté en tant que <strong>{utilisateur.email}</strong>
                {utilisateur.role === "admin" && " (Admin)"}
              </span>
              <button
                className="btn-secondaire"
                onClick={() => {
                  setUtilisateur(null);
                  setCommandes([]);
                  setErreur("");
                  setMessageAdmin("");
                  localStorage.removeItem("pharmanova_user");
                  localStorage.removeItem("pharmanova_token");
                }}
              >
                Déconnexion
              </button>
            </div>
          ) : (
            <>
              <h2>{modeInscription ? "Créer un compte" : "Connexion"}</h2>
              <form
                onSubmit={gererAuth}
                className="form-conseil"
                style={{ flexWrap: "wrap" }}
              >
                <input
                  type="email"
                  className="input-conseil"
                  value={emailAuth}
                  onChange={(e) => setEmailAuth(e.target.value)}
                  placeholder="Email"
                  required
                />
                <input
                  type="password"
                  className="input-conseil"
                  value={mdpAuth}
                  onChange={(e) => setMdpAuth(e.target.value)}
                  placeholder="Mot de passe"
                  required
                />
                <button type="submit" className="btn-primaire">
                  {modeInscription ? "S'inscrire" : "Se connecter"}
                </button>
              </form>
              <button
                className="btn-secondaire"
                style={{ marginTop: "0.75rem" }}
                onClick={() => setModeInscription(!modeInscription)}
              >
                {modeInscription
                  ? "Déjà un compte ? Se connecter"
                  : "Pas de compte ? S'inscrire"}
              </button>
            </>
          )}
          {messageAuth && <p style={{ marginTop: "0.75rem" }}>{messageAuth}</p>}
        </section>
      </header>

      {erreur && <p className="message-erreur">{erreur}</p>}

      <section className="carte panier-resume">
        <h2>Votre panier ({nbArticles})</h2>

        {panier.length > 0 && (
          <ul
            style={{
              listStyle: "none",
              marginBottom: "1rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.5rem",
            }}
          >
            {panier.map((item) => (
              <li
                key={item.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingBottom: "0.5rem",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <span>
                  {item.nom} ({Number(item.prix).toFixed(2).replace(".", ",")} €)
                </span>
                <div
                  style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
                >
                  <button
                    className="btn-secondaire"
                    onClick={() => diminuerQuantite(item.id)}
                  >
                    -
                  </button>
                  <strong>{item.quantite}</strong>
                  <button
                    className="btn-secondaire"
                    onClick={() => ajouterAuPanier(item)}
                  >
                    +
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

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

      <section className="carte">
        <h2>Nos produits</h2>
        <input
          type="text"
          className="input-conseil"
          style={{ width: "100%", marginBottom: "1rem" }}
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="Rechercher un produit..."
        />

        {produitsFiltres.length === 0 ? (
          <p>Aucun produit trouvé.</p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
              gap: "1.5rem",
            }}
          >
            {produitsFiltres.map((produit) => (
              <article
                key={produit.id}
                className="carte-produit-hover"
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                  overflow: "hidden",
                  backgroundColor: "#ffffff",
                  display: "flex",
                  flexDirection: "column",
                  boxShadow: "0 2px 8px rgba(0, 0, 0, 0.04)",
                  transition: "transform 0.2s, box-shadow 0.2s",
                }}
              >
                {/* Conteneur image */}
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    height: "200px",
                    backgroundColor: "#f8fafc",
                  }}
                >
                  <img
                    src={produit.image_url || "/images/gel.jpg"}
                    alt={produit.nom}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "contain",
                      padding: "0.5rem",
                    }}
                  />
                  {/* Badge rayon */}
                  <span
                    style={{
                      position: "absolute",
                      top: "10px",
                      left: "10px",
                      backgroundColor: "rgba(15, 118, 110, 0.9)",
                      color: "#ffffff",
                      padding: "0.25rem 0.6rem",
                      borderRadius: "20px",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                    }}
                  >
                    {produit.rayon}
                  </span>
                </div>

                {/* Détails */}
                <div
                  style={{
                    padding: "1.25rem",
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                  }}
                >
                  <div>
                    <h3
                      style={{
                        fontSize: "1.1rem",
                        fontWeight: "600",
                        color: "#1e293b",
                        margin: 0,
                      }}
                    >
                      {produit.nom}
                    </h3>
                    <p
                      style={{
                        color: "#0f766e",
                        fontWeight: "700",
                        fontSize: "1.2rem",
                        marginTop: "0.4rem",
                        marginBottom: "0.4rem",
                      }}
                    >
                      {Number(produit.prix).toFixed(2).replace(".", ",")} €
                    </p>
                    <p
                      style={{
                        fontSize: "0.85rem",
                        color: produit.stock > 0 ? "#64748b" : "#dc2626",
                        fontWeight: produit.stock > 0 ? "normal" : "600",
                        display: "flex",
                        alignItems: "center",
                        gap: "0.4rem",
                      }}
                    >
                      <span
                        style={{
                          display: "inline-block",
                          width: "8px",
                          height: "8px",
                          borderRadius: "50%",
                          backgroundColor:
                            produit.stock > 0 ? "#10b981" : "#dc2626",
                        }}
                      />
                      {produit.stock > 0
                        ? `En stock : ${produit.stock} unités`
                        : "Rupture de stock"}
                    </p>
                  </div>

                  <button
                    className="btn-primaire"
                    onClick={() => ajouterAuPanier(produit)}
                    disabled={produit.stock <= 0}
                    style={{ width: "100%", marginTop: "0.5rem" }}
                  >
                    {produit.stock > 0 ? "Ajouter au panier" : "Indisponible"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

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

      {utilisateur?.role === "admin" && (
        <section className="carte">
          <h2>Administration (Admin)</h2>
          <form
            onSubmit={ajouterProduitAdmin}
            className="form-conseil"
            style={{ flexWrap: "wrap", marginBottom: "1rem" }}
          >
            <input
              type="text"
              className="input-conseil"
              value={nomProduit}
              onChange={(e) => setNomProduit(e.target.value)}
              placeholder="Nom du produit"
              required
            />
            <input
              type="number"
              step="0.01"
              className="input-conseil"
              value={prixProduit}
              onChange={(e) => setPrixProduit(e.target.value)}
              placeholder="Prix (€)"
              required
            />
            <input
              type="text"
              className="input-conseil"
              value={rayonProduit}
              onChange={(e) => setRayonProduit(e.target.value)}
              placeholder="Rayon"
              required
            />
            <input
              type="number"
              className="input-conseil"
              value={stockProduit}
              onChange={(e) => setStockProduit(e.target.value)}
              placeholder="Stock"
              required
            />
            <input
              type="text"
              className="input-conseil"
              value={imageProduit}
              onChange={(e) => setImageProduit(e.target.value)}
              placeholder="Image (/images/gel.jpg)"
            />
            <button type="submit" className="btn-primaire">
              Ajouter le produit
            </button>
          </form>

          <div
            style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}
          >
            {produits.map((p) => (
              <div
                key={p.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingBottom: "0.5rem",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <span>
                  <strong>{p.nom}</strong> — Stock actuel : {p.stock}
                </span>
                <button
                  className="btn-secondaire"
                  onClick={() => modifierStockAdmin(p.id, p.stock + 5)}
                >
                  +5 en stock
                </button>
              </div>
            ))}
          </div>
          {messageAdmin && <p className="message-succes">{messageAdmin}</p>}
        </section>
      )}

      <section className="carte">
        <h2>Historique des commandes ({commandes.length})</h2>
        {commandes.length === 0 ? (
          <p>Aucune commande enregistrée pour le moment.</p>
        ) : (
          <ul
            style={{
              listStyle: "none",
              display: "flex",
              flexDirection: "column",
              gap: "0.75rem",
            }}
          >
            {commandes.map((c) => (
              <li
                key={c.id}
                style={{
                  paddingBottom: "0.75rem",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span>
                    <strong>Commande #{c.id}</strong> —{" "}
                    {new Date(c.date_commande).toLocaleString("fr-FR")}
                  </span>
                  <strong style={{ color: "#0f766e" }}>
                    {Number(c.total).toFixed(2).replace(".", ",")} €
                  </strong>
                </div>

                {c.articles && c.articles.length > 0 && (
                  <ul
                    style={{
                      listStyle: "disc",
                      marginTop: "0.5rem",
                      marginLeft: "1.5rem",
                      color: "#475569",
                      fontSize: "0.95rem",
                    }}
                  >
                    {c.articles.map((a, idx) => (
                      <li key={idx}>
                        {a.quantite} × {a.nom} (
                        {Number(a.prix_unitaire).toFixed(2).replace(".", ",")} €)
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export default App;