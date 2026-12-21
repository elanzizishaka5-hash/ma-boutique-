let nombreArticles = 0;
let montantTotal = 0; // On mémorise le cumul exact des prix

// prixProduit reçoit 3.99, 4.99 ou 5.99 selon le bouton cliqué dans index.html
function ajouterAuPanier(prixProduit) {
  nombreArticles = nombreArticles + 1;
  montantTotal = montantTotal + prixProduit; // On additionne le vrai prix du produit cliqué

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

// 1. Liste des produits (les tableaux et les objets sont très pratiques pour stocker des données)
const catalogueProduits = [
  { nom: "Gel Hydroalcoolique", prix: 3.99, rayon: "Hygiène" },
  { nom: "Spray Nasal Eau de Mer", prix: 4.99, rayon: "Premiers soins" },
  { nom: "Vitamine D3", prix: 5.99, rayon: "Compléments" }
];

// 2. Fonction qui génère automatiquement les cartes HTML
function afficherCatalogue() {
  const conteneur = document.getElementById("catalogue-produits");

  catalogueProduits.forEach(function(produit) {
    const carte = document.createElement("div");
    carte.className = "carte-produit";

    carte.innerHTML = `
      <h3>${produit.nom}</h3>
      <p><small>Rayon : ${produit.rayon}</small></p>
      <p class="prix">${produit.prix.toFixed(2)} €</p>
      <button onclick="ajouterAuPanier(${produit.prix})">Ajouter au panier</button>
    `;

    conteneur.appendChild(carte);
  });
}

// 3. Lancement automatique au chargement de la page
afficherCatalogue();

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
        <button onclick="ajouterAuPanier(${produit.prix})">Ajouter au panier</button>
      `;
      conteneur.appendChild(carte);
    });
  } catch (erreur) {
    conteneur.textContent = "Impossible de charger le catalogue (vérifie que le serveur Python tourne).";
  }
}

chargerCatalogueDepuisAPI();