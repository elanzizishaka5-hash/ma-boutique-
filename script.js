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