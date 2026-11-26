const PREFIXE = "menus-semaine:";

export function lundiDeLaSemaine(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const jour = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - jour);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function chargerMenu(semaine) {
  try {
    const brut = localStorage.getItem(PREFIXE + semaine);
    if (!brut) return null;
    const donnees = JSON.parse(brut);
    if (donnees.version !== 1 || !Array.isArray(donnees.menu)) return null;
    return donnees.menu;
  } catch {
    return null;
  }
}

export function sauvegarderMenu(semaine, menu) {
  try {
    localStorage.setItem(PREFIXE + semaine, JSON.stringify({
      version: 1,
      semaine,
      menu,
      modifieLe: new Date().toISOString()
    }));
    return true;
  } catch {
    return false;
  }
}

export function effacerMenu(semaine) {
  localStorage.removeItem(PREFIXE + semaine);
}
