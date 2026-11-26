/**
 * Moteur de tirage.
 * Chaque recette possède exactement une durée et peut avoir des tags libres.
 */

export function tirerSemaine(jours, recettes, menuActuel = [], verrous = new Set()) {
  const verrouilles = new Map(
    menuActuel
      .filter(item => verrous.has(item.jour))
      .map(item => [item.jour, item.recetteId])
  );

  // Les recettes verrouillées doivent exister et respecter le jour correspondant.
  const recettesParId = new Map(recettes.map(r => [r.id, r]));
  const idsVerrouilles = [...verrouilles.values()];
  if (new Set(idsVerrouilles).size !== idsVerrouilles.length) {
    return { ok: false, erreur: "Deux jours verrouillés utilisent déjà la même recette." };
  }

  for (const [jourId, recetteId] of verrouilles) {
    const jour = jours.find(j => j.id === jourId);
    const recette = recettesParId.get(recetteId);
    if (!jour || !recette || !jour.durees_autorisees.includes(recette.duree)) {
      return { ok: false, erreur: `Le plat verrouillé du ${jourId} n'est plus compatible. Déverrouille ce jour pour continuer.` };
    }
  }

  const resultats = new Map(verrouilles);
  const joursLibres = jours.filter(j => !verrouilles.has(j.id));

  // Traiter d'abord les jours qui ont le moins de recettes possibles.
  const candidats = joursLibres.map(jour => ({
    jour,
    recettes: melanger(recettes.filter(r =>
      jour.durees_autorisees.includes(r.duree) && !idsVerrouilles.includes(r.id)
    ))
  })).sort((a, b) => a.recettes.length - b.recettes.length);

  function resoudre(index, utilisees) {
    if (index >= candidats.length) return true;
    const { jour, recettes: options } = candidats[index];
    for (const recette of options) {
      if (utilisees.has(recette.id)) continue;
      resultats.set(jour.id, recette.id);
      utilisees.add(recette.id);
      if (resoudre(index + 1, utilisees)) return true;
      utilisees.delete(recette.id);
      resultats.delete(jour.id);
    }
    return false;
  }

  const utilisees = new Set(idsVerrouilles);
  if (!resoudre(0, utilisees)) {
    const detail = jours.map(j => {
      const n = recettes.filter(r => j.durees_autorisees.includes(r.duree)).length;
      return `${j.libelle} : ${n}`;
    }).join(" · ");
    return {
      ok: false,
      erreur: "Impossible de composer une semaine complète sans doublon avec les recettes disponibles. Recettes compatibles par jour — " + detail
    };
  }

  return {
    ok: true,
    menu: jours.map(j => ({ jour: j.id, recetteId: resultats.get(j.id) }))
  };
}

export function tirerJour(jourId, jours, recettes, menuActuel) {
  const jour = jours.find(j => j.id === jourId);
  if (!jour) return { ok: false, erreur: "Jour inconnu." };
  const dejaUtilisees = new Set(
    menuActuel.filter(item => item.jour !== jourId).map(item => item.recetteId)
  );
  const options = melanger(recettes.filter(r =>
    jour.durees_autorisees.includes(r.duree) && !dejaUtilisees.has(r.id)
  ));
  if (!options.length) {
    return { ok: false, erreur: `Aucune autre recette disponible pour ${jour.libelle}.` };
  }
  return {
    ok: true,
    recetteId: options[0].id,
    menu: menuActuel.map(item =>
      item.jour === jourId ? { ...item, recetteId: options[0].id } : item
    )
  };
}

function melanger(tableau) {
  const copie = [...tableau];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}
