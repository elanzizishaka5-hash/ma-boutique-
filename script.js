let nombreArticles = 0;
let montantTotal = 0; // On mémorise le cumul exact des prix
let panierIds = [];   // Tableau qui stocke les ID pour le serveur Python

// On reçoit maintenant l'ID ET le prix du produit cliqué
function ajouterAuPanier(idProduit, prixProduit) {
  if (prixProduit <= 0) {
    return; // Sécurité E7 : bloque les prix négatifs ou nuls
  }
  nombreArticles = nombreArticles + 1;
  montantTotal = montantTotal + prixProduit;
  panierIds.push(idProduit); // On ajoute l'ID à la commande

  document.getElementById("compteur").textContent = nombreArticles;
  document.getElementById("total").textContent = montantTotal.toFixed(2);
}

function demanderConseil() {
  // 1. On récupère le texte tapé par le client et on le met en minuscules (.toLowerCase())
  let question = document.getElementById("question-client").value.toLowerCase();
  let zoneReponse = document.getElementById("reponse-ia");

  // on vérifie que le champ n'est pas vide
  if (question === "") {
    zoneReponse.textContent = "Veuillez saisir votre besoin avant de valider.";
    return; // On arrête la fonction ici
  }

  if (question.includes("nez") || question.includes("rhume")) {
    zoneReponse.textContent = "Conseil PharmaNova : Le Spray Nasal Eau de Mer (4,99 €) aide à dégager les voies nasales.";
  } else if (question.includes("fatigue") || question.includes("énergie")) {
    zoneReponse.textContent = "Conseil PharmaNova : La Vitamine D3 (5,99 €) contribue à réduire la fatigue.";
  } else {
    zoneReponse.textContent = "Pour ce besoin spécifique, nous vous recommandons de demander l'avis direct de notre pharmacien en officine.";
  }
}
async function chargerCatalogueDepuisAPI() {
  const conteneur = document.getElementById("catalogue-produits");
  try {
    // 1. Requête HTTP GET vers ton serveur Python
    const reponse = await fetch("http://127.0.0.1:8000/produits");

    // 2. Conversion de la réponse JSON en tableau JavaScript
    const produits = await reponse.json();

    // 3. Génération des cartes
    conteneur.innerHTML = "";
    produits.forEach(function(produit) {
      const carte = document.createElement("div");
      carte.className = "carte-produit";
      carte.innerHTML = `
        <h3>${produit.nom}</h3>
        <p><small>Rayon : ${produit.rayon}</small></p>
        <p class="prix">${produit.prix.toFixed(2)} €</p>
        <button onclick="ajouterAuPanier(${produit.id}, ${produit.prix})">Ajouter au panier</button>
      `;
      conteneur.appendChild(carte);
    });
  } catch (erreur) {
    conteneur.textContent = "Impossible de charger le catalogue (vérifie que le serveur Python tourne).";
  }
}

chargerCatalogueDepuisAPI();
// <button onclick="ajouterAuPanier(${produit.id}, ${produit.prix})">Ajouter au panier</button>

// Fonction asynchrone qui envoie la commande au serveur Python en POST

async function passerCommande() {
  const zoneStatut = document.getElementById("statut-commande");

  try {
    const reponse = await fetch("http://127.0.0.1:8000/commander", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids_produits: panierIds })
    });

    const data = await reponse.json();
    zoneStatut.textContent = data.message;

    // Si Python confirme la commande, on remet le panier à zéro
    if (data.statut === "validee") {
      nombreArticles = 0;
      montantTotal = 0;
      panierIds = [];
      document.getElementById("compteur").textContent = nombreArticles;
      document.getElementById("total").textContent = montantTotal.toFixed(2);
    }
  } catch (erreur) {
    zoneStatut.textContent = "Impossible de valider la commande (serveur injoignable).";
  }

  async function demanderConseil() {
  const question = document.getElementById("question-client").value.trim();
  const zoneReponse = document.getElementById("reponse-ia");

  if (question === "") {
    zoneReponse.textContent = "Veuillez saisir votre besoin avant de valider.";
    return;
  }

  try {
    const reponse = await fetch("http://127.0.0.1:8000/conseil", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: question })
    });

    const data = await reponse.json();
    zoneReponse.textContent = data.reponse;
  } catch (erreur) {
    zoneReponse.textContent = "Assistant temporairement indisponible (vérifie le serveur Python).";
  }
  }
}