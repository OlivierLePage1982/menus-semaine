import { tirerSemaine, tirerJour } from "./tirage.js";
import { lundiDeLaSemaine, chargerMenu, sauvegarderMenu, effacerMenu } from "./stockage.js";

const $ = (selecteur) => document.querySelector(selecteur);
const menuElement = $("#menu-list");
const toastElement = $("#toast");

let jours = [];
let recettes = [];
let tagsDuree = new Map();
let menu = [];
let verrous = new Set();
const semaine = lundiDeLaSemaine();

function afficherToast(message) {
  toastElement.textContent = message;
  toastElement.classList.add("show");
  window.clearTimeout(afficherToast.timer);
  afficherToast.timer = window.setTimeout(() => toastElement.classList.remove("show"), 3200);
}

function libelleSemaine(iso) {
  const [annee, mois, jour] = iso.split("-").map(Number);
  const debut = new Date(annee, mois - 1, jour);
  const fin = new Date(debut);
  fin.setDate(fin.getDate() + 6);
  const format = d => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(d);
  return `Du ${format(debut)} au ${format(fin)} ${fin.getFullYear()}`;
}

function recettePour(id) {
  return recettes.find(r => r.id === id);
}

function sauvegarder() {
  if (!sauvegarderMenu(semaine, menu)) {
    afficherToast("La sauvegarde locale a échoué. Vérifiez les paramètres du navigateur.");
  }
}

function rendre() {
  if (!menu.length) {
    menuElement.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🥕</div>
        <h3>Votre semaine vous attend</h3>
        <p>Ajoutez vos recettes dans <code>data/recettes.json</code>, puis lancez le tirage.</p>
      </div>`;
    return;
  }

  menuElement.innerHTML = jours.map(jour => {
    const entree = menu.find(item => item.jour === jour.id);
    const recette = entree ? recettePour(entree.recetteId) : null;
    const verrouille = verrous.has(jour.id);
    if (!recette) {
      return `<article class="day-card">
        <div class="day-icon">${jour.libelle.slice(0, 2)}</div>
        <div class="day-content"><p class="day-name">${jour.libelle}</p><p class="recipe-name">Recette introuvable</p></div>
        <div class="day-actions"><button class="icon-button" data-action="unlock" data-day="${jour.id}" aria-label="Déverrouiller ${jour.libelle}">🔓</button></div>
      </article>`;
    }
    const duree = tagsDuree.get(recette.duree) || recette.duree;
    const classeDuree = recette.duree === "moyen" ? "medium" : recette.duree === "long" ? "long" : "";
    const tagsLibres = Array.isArray(recette.tags) ? recette.tags : [];
    const tagsHtml = tagsLibres.map(tag => `<span class="tag">${echapper(tag)}</span>`).join("");
    return `<article class="day-card">
      <div class="day-icon">${jour.libelle.slice(0, 2)}</div>
      <div class="day-content">
        <p class="day-name">${jour.libelle}</p>
        <p class="recipe-name">${echapper(recette.nom)}</p>
        <div class="recipe-meta">
          <span class="tag tag-duration ${classeDuree}">${echapper(duree)}</span>
          ${tagsHtml}
        </div>
      </div>
      <div class="day-actions">
        <button class="icon-button ${verrouille ? "is-locked" : ""}" data-action="lock" data-day="${jour.id}"
          aria-label="${verrouille ? "Déverrouiller" : "Verrouiller"} ${jour.libelle}" title="${verrouille ? "Déverrouiller" : "Verrouiller"}">
          ${verrouille ? "🔒" : "🔓"}
        </button>
        <button class="icon-button" data-action="reroll" data-day="${jour.id}"
          aria-label="Changer le plat du ${jour.libelle}" title="Tirer un autre plat">⤨</button>
      </div>
    </article>`;
  }).join("");
}

function echapper(valeur) {
  return String(valeur).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

function validerDonnees() {
  if (!Array.isArray(jours) || jours.length !== 7) throw new Error("jours.json doit contenir exactement sept jours.");
  if (!Array.isArray(recettes)) throw new Error("recettes.json doit contenir un tableau recettes.");
  const ids = recettes.map(r => r.id);
  if (new Set(ids).size !== ids.length) throw new Error("Deux recettes possèdent le même identifiant.");
  for (const recette of recettes) {
    if (!recette.id || !recette.nom || !recette.duree) throw new Error("Chaque recette doit avoir id, nom et duree.");
    if (!["court", "moyen", "long"].includes(recette.duree)) throw new Error(`Durée inconnue pour ${recette.nom}.`);
    if (recette.tags !== undefined && !Array.isArray(recette.tags)) throw new Error(`Les tags de ${recette.nom} doivent être un tableau.`);
  }
}

async function initialiser() {
  $("#week-label").textContent = libelleSemaine(semaine);
  const [recettesJson, tagsJson, joursJson] = await Promise.all([
    fetch("data/recettes.json").then(verifierReponse).then(r => r.json()),
    fetch("data/tags.json").then(verifierReponse).then(r => r.json()),
    fetch("data/jours.json").then(verifierReponse).then(r => r.json())
  ]);
  recettes = recettesJson.recettes;
  jours = joursJson.jours;
  tagsDuree = new Map((tagsJson.categories?.duree?.valeurs || []).map(t => [t.id, t.libelle]));
  validerDonnees();

  const sauvegarde = chargerMenu(semaine);
  if (sauvegarde) {
    // Une recette retirée du JSON est écartée, les autres plats sont conservés.
    menu = sauvegarde.filter(item =>
      jours.some(j => j.id === item.jour) && recettePour(item.recetteId)
    );
  }
  rendre();

  $("#draw-week").addEventListener("click", () => {
    if (!recettes.length) {
      afficherToast("Ajoutez d'abord vos recettes dans data/recettes.json.");
      return;
    }
    const resultat = tirerSemaine(jours, recettes, menu, verrous);
    if (!resultat.ok) return afficherToast(resultat.erreur);
    menu = resultat.menu;
    sauvegarder();
    rendre();
    afficherToast("Votre menu de la semaine est prêt !");
  });

  menuElement.addEventListener("click", evenement => {
    const bouton = evenement.target.closest("button[data-action]");
    if (!bouton) return;
    const { action, day } = bouton.dataset;
    if (action === "lock") {
      if (verrous.has(day)) verrous.delete(day);
      else {
        const entree = menu.find(item => item.jour === day);
        if (!entree) return afficherToast("Générez d'abord un menu pour verrouiller ce jour.");
        verrous.add(day);
      }
      rendre();
    } else if (action === "reroll") {
      if (verrous.has(day)) return afficherToast("Déverrouillez ce jour avant de changer son plat.");
      const resultat = tirerJour(day, jours, recettes, menu);
      if (!resultat.ok) return afficherToast(resultat.erreur);
      menu = resultat.menu;
      sauvegarder();
      rendre();
    }
  });

  $("#clear-locks").addEventListener("click", () => {
    verrous.clear();
    rendre();
    afficherToast("Tous les jours sont déverrouillés.");
  });

  $("#reset-week").addEventListener("click", () => {
    if (!menu.length) return;
    if (!window.confirm("Effacer le menu enregistré pour cette semaine ?")) return;
    menu = [];
    verrous.clear();
    effacerMenu(semaine);
    rendre();
    afficherToast("Menu effacé.");
  });
}

function verifierReponse(response) {
  if (!response.ok) throw new Error(`Impossible de charger ${response.url} (${response.status}).`);
  return response;
}

initialiser().catch(erreur => {
  console.error(erreur);
  menuElement.innerHTML = `<div class="empty-state">
    <div class="empty-icon">⚠️</div>
    <h3>Impossible de charger les données</h3>
    <p>${echapper(erreur.message)}<br>Vérifiez que le projet est ouvert avec un serveur local (par exemple Live Server dans VS Code).</p>
  </div>`;
  $("#draw-week").disabled = true;
});
