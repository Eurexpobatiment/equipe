/* Appli Équipe – Eurexpo · tableau de bord des alertes (onglet « Dashboard »)
 * Calculs seuls, sans écran ni Firebase : utilisés par la page (index.html) et par les tests (Node).
 *
 * Une alerte : { id, dom, niv, cat, titre, detail, val, go }
 *   dom : 'energie' | 'eau' | 'budget' | 'surete' | 'edl' | 'exploit'
 *   niv : 3 = critique · 2 = à surveiller · 1 = information (budget, coactivité et réserves ne sont jamais critiques)
 *   Critique = à traiter aujourd'hui : personnes exposées (salon en place), fuite importante en cours,
 *   échéance réglementaire dépassée. Le reste (retards administratifs,
 *   petits écarts, réserves dans un hall vide) est « à surveiller », jamais critique.
 *   go  : où ouvrir dans l'appli, ex. ['tab','Conso'], ['budget',idLigne], ['memo',id], ['sv',id], ['tache',id], ['edl',id]…
 *   preuve (facultatif) : { src, champs: [[libellé, valeur]…], par, le, regle } — affiché par le bouton « 🔎 Vérifier »
 */

export const DOMAINES = [
  { id: 'energie', l: 'Énergie', i: '⚡' },
  { id: 'eau', l: 'Eau', i: '💧' },
  { id: 'budget', l: 'Budget', i: '💶' },
  { id: 'surete', l: 'Sûreté', i: '🛡️' },
  { id: 'edl', l: 'États des lieux', i: '📋' },
  { id: 'exploit', l: 'Exploitation', i: '🛠️' }];
export const NIVEAUX = { 3: 'Critique', 2: 'À surveiller', 1: 'Info' };

/* Seuils réglables (⚙️ Réglages du tableau de bord) : k = clé, d = valeur par défaut, u = unité, g = groupe */
export const SEUILS = [
  { k: 'consoEcartPrev', d: 15, u: '%', g: 'energie', l: 'Salon : consommation CVC + gaz au-dessus de la prévision de plus de' },
  { k: 'consoEcartEdition', d: 15, u: '%', g: 'energie', l: 'Salon : consommation au-dessus de l\'édition précédente de plus de' },
  { k: 'consoJours', d: 45, u: 'jours', g: 'energie', l: 'Salons regardés : en cours ou terminés depuis moins de' },
  { k: 'consoIndexJours', d: 3, u: 'jours', g: 'energie', l: 'Index d\'un salon toujours incomplets après la fin du salon, au bout de' },
  { k: 'eauCritM3', d: 50, u: 'm³', g: 'eau', l: 'Eau consommée sans salon dans le mois : critique (sinon à surveiller) si le surplus atteint' },
  { k: 'pvJours', d: 7, u: 'jours', g: 'energie', l: 'PV hall 4.3 : production nulle ou absente regardée sur les derniers' },
  { k: 'cptJourMois', d: 10, u: 'du mois', g: 'eau', l: 'Relevés mensuels de compteurs manquants signalés à partir du' },
  { k: 'budgetPct', d: 90, u: '%', g: 'budget', l: 'Ligne ou enveloppe budgétaire consommée à plus de' },
  { k: 'budgetFinEx', d: 45, u: 'jours', g: 'budget', l: 'Rappel du reste à engager avant la fin d\'exercice, à partir de' },
  { k: 'memoJours', d: 2, u: 'jours', g: 'surete', l: 'Point critique ou important pas encore lu par toute l\'équipe au bout de' },
  { k: 'veilleJours', d: 3, u: 'jours', g: 'surete', l: 'Synthèse de veille pas à jour (supervision) au bout de' },
  { k: 'edlRetardH', d: 2, u: 'h', g: 'edl', l: 'EDL toujours « Planifié » après l\'heure prévue, au bout de' },
  { k: 'edlConfJours', d: 2, u: 'jours', g: 'edl', l: 'EDL pas encore confirmé, signalé à partir de (jours avant)' },
  { k: 'edlEnchH', d: 24, u: 'h', g: 'edl', l: 'Sortie pas faite alors que l\'entrée suivante sur le même hall est dans moins de' },
  { k: 'edlDevisJours', d: 7, u: 'jours', g: 'edl', l: 'Réserves d\'un salon sans devis envoyé, au bout de (après la sortie)' },
  { k: 'edlClotJours', d: 30, u: 'jours', g: 'edl', l: 'EDL avec réserves toujours pas clôturé (critique) au bout de' },
  { k: 'edlSecuH', d: 48, u: 'h', g: 'edl', l: 'Réserve sécurité signalée « hall occupé » si un salon y entre dans moins de' },
  { k: 'edlRecur', d: 3, u: 'fois', g: 'edl', l: 'Même lot de réserve sur un hall en 6 mois, signalé à partir de' },
  { k: 'ticketMin', d: 30, u: 'min', g: 'exploit', l: 'Ticket pas pris en charge par l\'entreprise au bout de' },
  { k: 'ticketUrgMin', d: 10, u: 'min', g: 'exploit', l: 'Ticket urgent pas pris en charge au bout de' },
  { k: 'demandeJours', d: 3, u: 'jours', g: 'exploit', l: 'Demande de travaux « Nouvelle » sans suite au bout de' },
  { k: 'demandeImpJours', d: 7, u: 'jours', g: 'exploit', l: 'Demande avec date impérative dans moins de' },
  { k: 'despJours', d: 90, u: 'jours', g: 'exploit', l: 'Équipement sous pression (DESP) : échéance REX, inspection ou requalification dans moins de' },
  { k: 'resAncJours', d: 90, u: 'jours', g: 'exploit', l: 'Réserve d\'un rapport de vérification (priorité haute ou non) toujours ouverte, signalée au bout de (après le rapport)' },
  { k: 'resActionJours', d: 30, u: 'jours', g: 'exploit', l: 'Réserve toujours « À faire » ou « Sans action » au bout de (après le rapport)' },
  { k: 'resCsJours', d: 30, u: 'jours', g: 'exploit', l: 'Prescription de la commission de sécurité : échéance de levée signalée dans moins de' },
  { k: 'resDevisJours', d: 15, u: 'jours', g: 'exploit', l: 'Devis de levée de réserves pas encore validé au bout de' },
  { k: 'resTauxPct', d: 50, u: '%', g: 'exploit', l: 'Rapport de vérification avec moins de ce taux de réserves levées…' },
  { k: 'resTauxMois', d: 6, u: 'mois', g: 'exploit', l: '…au bout de (après la date du rapport)' },
  { k: 'pavJours', d: 14, u: 'jours', g: 'exploit', l: 'Pavoisement avec drapeaux manquants dans moins de' },
  { k: 'cacheMin', d: 30, u: 'min', g: 'general', l: 'Données des autres applis (conso, compteurs, tickets…) relues au plus toutes les' }];

export function seuils(regl) {
  const o = {}, s = (regl && regl.seuils) || {};
  SEUILS.forEach(x => { const v = Number(s[x.k]); o[x.k] = s[x.k] !== '' && s[x.k] != null && isFinite(v) && v >= 0 ? v : x.d; });
  return o;
}

/* ---------- utilitaires ---------- */
const num = v => { if (v == null || v === '') return 0; const n = parseFloat(String(v).replace(/[\s  €]/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const liste = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
const jour = iso => { const p = String(iso).slice(0, 10).split('-'); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000); };
const estJour = d => /^\d{4}-\d{2}-\d{2}/.test(d || '');
const ecartJ = (a, b) => jour(a) - jour(b); // a − b en jours
const plus = (iso, n) => new Date((jour(iso) + n) * 86400000).toISOString().slice(0, 10);
const fr = (n, d = 0) => Number(n).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = n => fr(Math.round(n)) + ' €';
const pct = p => (p > 0 ? '+' : '') + fr(p * 100) + ' %';
const dFr = iso => { const p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] : String(iso || ''); };
const court = (s, n = 110) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const pl = (n, mot, plur) => n + ' ' + (n > 1 ? (plur || mot + 's') : mot);
const duree = min => min < 90 ? Math.round(min) + ' min' : min < 2880 ? fr(min / 60, min < 600 ? 1 : 0) + ' h' : Math.round(min / 1440) + ' j';

/* ================== BUDGET (données de l'appli Équipe) ================== */
function budgetLigne(l, mvts) {
  let bdc = 0, fac = 0;
  mvts.forEach(m => { if (m.ligneId !== l.id) return; const v = num(m.montant) * (m.nature === 'Avoir' ? -1 : 1); if (m.nature === 'BDC') bdc += v; else fac += v; });
  const bud = num(l.budget), eng = bdc + fac;
  return { bud, eng, rest: bud - eng, pct: bud ? eng / bud : (eng ? Infinity : 0) };
}
const TYPES = { Entretien: 'Entretien (BA24)', Contrat: 'Contrats (BA25)' };

export function alertesBudget(D, S, auj, moi) {
  const A = [], lignes = D.BudgetLignes || [], mvts = D.BudgetMvts || [], seuil = S.budgetPct / 100;
  Object.keys(TYPES).forEach(type => {
    const L = lignes.filter(l => l.type === type && l.horsTotal !== 'oui');
    const tot = { bud: 0, eng: 0 };
    L.forEach(l => {
      const c = budgetLigne(l, mvts); tot.bud += c.bud; tot.eng += c.eng;
      if (c.bud === 0 && c.eng === 0) return;
      const nom = [l.code, l.intitule].filter(Boolean).join(' · '), qui = l.prestataire ? ' (' + l.prestataire + ')' : '';
      const dep = -c.rest;
      if (c.rest < -0.005) A.push({ id: 'bl-' + l.id + '-hors', dom: 'budget', niv: 2, cat: TYPES[type], titre: 'Ligne hors budget : ' + nom,
        detail: 'Engagé ' + eur(c.eng) + ' pour ' + eur(c.bud) + ' de budget' + qui + '.', val: 'dépassement ' + eur(-c.rest), go: ['budget', l.id], tri: -c.rest,
        preuve: { src: 'Budget', regle: 'Dépassement budgétaire : à surveiller, jamais critique (pas de danger immédiat).', champs: [['Ligne', nom], ['Budget', eur(c.bud)], ['Engagé', eur(c.eng)], ['Dépassement', eur(dep) + (c.bud ? ' (' + fr(dep / c.bud * 100) + ' %)' : '')]] } });
      else if (c.bud > 0 && c.pct >= seuil) A.push({ id: 'bl-' + l.id + '-pct', dom: 'budget', niv: 2, cat: TYPES[type], titre: 'Ligne presque épuisée : ' + nom,
        detail: 'Engagé ' + eur(c.eng) + ' sur ' + eur(c.bud) + qui + '.', val: 'reste ' + eur(c.rest), go: ['budget', l.id], tri: c.pct });
    });
    if (!tot.bud) return;
    const p = tot.eng / tot.bud, rest = tot.bud - tot.eng;
    if (rest < -0.005) A.push({ id: 'bt-' + type + '-hors', dom: 'budget', niv: 2, cat: TYPES[type], titre: 'Enveloppe ' + TYPES[type] + ' dépassée',
      detail: 'Engagé ' + eur(tot.eng) + ' pour ' + eur(tot.bud) + ' de budget.', val: 'dépassement ' + eur(-rest), go: ['budgetTab', type], tri: 1e12 });
    else if (p >= seuil) A.push({ id: 'bt-' + type + '-pct', dom: 'budget', niv: 2, cat: TYPES[type], titre: 'Enveloppe ' + TYPES[type] + ' consommée à ' + fr(p * 100) + ' %',
      detail: 'Engagé ' + eur(tot.eng) + ' sur ' + eur(tot.bud) + '.', val: 'reste ' + eur(rest), go: ['budgetTab', type], tri: 1e11 });
    // Fin d'exercice : ce qui reste à engager, pour décider des priorités
    const fin = auj.slice(0, 4) + '-12-31', j = ecartJ(fin, auj);
    if (j >= 0 && j <= S.budgetFinEx && rest > 0.005) A.push({ id: 'bt-' + type + '-fin-' + auj.slice(0, 4), dom: 'budget', niv: 1, cat: TYPES[type],
      titre: 'Fin d\'exercice dans ' + pl(j, 'jour') + ' : ' + eur(rest) + ' à engager',
      detail: TYPES[type] + ' : ' + fr(p * 100) + ' % du budget engagé à ce jour.', val: 'reste ' + eur(rest), go: ['budgetTab', type], tri: rest });
  });
  // Mes projets (suivi financier) et ceux partagés avec moi
  (D.Projets || []).forEach(p => {
    if (['Clôturé', 'Annulé'].includes(p.statut) || ![p.proprio, ...liste(p.partage)].includes(moi)) return;
    let bdc = 0, fac = 0;
    (D.ProjetMvts || []).forEach(m => { if (m.projetId !== p.id) return; const v = num(m.montant);
      if (m.nature === 'BDC') bdc += v; else if (m.nature === 'Facture') fac += v; else if (m.nature === 'Avoir') fac -= v; });
    const bud = num(p.budget), eng = Math.max(bdc, fac);
    if (p.budget !== '' && bud > 0 && eng > bud + 0.005) A.push({ id: 'pj-' + p.id + '-hors', dom: 'budget', niv: 2, cat: 'Projet', titre: 'Projet au-dessus de son budget : ' + p.titre,
      detail: 'BDC ' + eur(bdc) + ', factures ' + eur(fac) + ' pour ' + eur(bud) + ' de budget.', val: 'dépassement ' + eur(eng - bud), go: ['projet', p.id], tri: eng - bud });
    else if (p.budget !== '' && bud > 0 && bdc / bud >= seuil) A.push({ id: 'pj-' + p.id + '-pct', dom: 'budget', niv: 2, cat: 'Projet', titre: 'Projet presque au bout de son budget : ' + p.titre,
      detail: 'BDC ' + eur(bdc) + ' sur ' + eur(bud) + '.', val: 'reste ' + eur(bud - bdc), go: ['projet', p.id], tri: bdc / bud });
    if (fac > bdc + 0.005) A.push({ id: 'pj-' + p.id + '-fac', dom: 'budget', niv: 2, cat: 'Projet', titre: 'Projet facturé au-delà des BDC : ' + p.titre,
      detail: 'Factures ' + eur(fac) + ' pour ' + eur(bdc) + ' de BDC.', val: 'écart ' + eur(fac - bdc), go: ['projet', p.id], tri: fac - bdc });
  });
  return A;
}

/* ================== SÛRETÉ & VIGILANCE (Mémos de l'appli Équipe) ================== */
const SV = 'Veille sûreté';
const memoActif = (m, auj) => m.statut !== 'Archivé' && !(m.jusquau && m.jusquau < auj);
const svDebut = m => m.dateDebut || m.dateBulletin || String(m.creeLe || '').slice(0, 10);

export function alertesSurete(D, S, auj, moi) {
  const A = [], equipe = (D.Equipe || []).filter(e => e.actif !== 'non' && e.role !== 'Devis seul').map(e => e.nom);
  (D.Memos || []).forEach(m => {
    if (!memoActif(m, auj) || !['Critique', 'Important'].includes(m.niveau)) return;
    const sv = m.type === SV; if (!sv && m.type !== 'Vigilance') return;
    if (sv && svDebut(m) > auj) return; // risque pas encore commencé
    const lus = liste(m.luPar), pasLus = equipe.filter(n => !lus.includes(n)), crit = m.niveau === 'Critique';
    const ou = [m.salon && 'Salon : ' + m.salon, m.lieu, m.jusquau && 'jusqu\'au ' + dFr(m.jusquau)].filter(Boolean).join(' · ');
    A.push({ id: 'mm-' + m.id, dom: 'surete', niv: crit ? 3 : 2, cat: sv ? 'Veille sûreté' : 'Vigilance', titre: m.titre || (sv ? 'Bulletin de veille' : 'Point de vigilance'),
      detail: court([ou, m.texte].filter(Boolean).join(' — '), 170), val: lus.includes(moi) ? '' : 'pas encore lu par toi', go: [sv ? 'sv' : 'memo', m.id], tri: m.creeLe || '' });
    const age = estJour(m.majLe || m.creeLe) ? ecartJ(auj, String(m.majLe || m.creeLe).slice(0, 10)) : 0;
    if (pasLus.length && equipe.length && age >= S.memoJours) A.push({ id: 'ml-' + m.id + '-' + pasLus.length, dom: 'surete', niv: crit ? 2 : 1, cat: 'Lecture équipe',
      titre: pl(pasLus.length, 'personne') + ' n\'' + (pasLus.length > 1 ? 'ont' : 'a') + ' pas lu : ' + (m.titre || ''),
      detail: 'Pas encore lu par ' + court(pasLus.join(', '), 140) + '.', val: lus.filter(n => equipe.includes(n)).length + '/' + equipe.length + ' lu', go: [sv ? 'sv' : 'memo', m.id], tri: pasLus.length });
  });
  return A;
}

/* ================== EXPLOITATION (tâches, chantiers, pavoisements de l'appli Équipe) ================== */
export function alertesExploitInternes(D, S, auj, manquesPav) {
  const A = [];
  const T = (D.Taches || []).filter(t => t.prive !== 'oui' && t.statut !== 'Terminé' && estJour(t.echeance) && t.echeance < auj);
  T.forEach(t => { const j = ecartJ(auj, t.echeance), urg = t.priorite === 'Urgente';
    A.push({ id: 'ta-' + t.id, dom: 'exploit', niv: urg ? 3 : 2, cat: 'Tâche', titre: 'Tâche en retard : ' + t.titre,
      detail: [t.assigne ? 'Attribuée à ' + t.assigne : 'Attribuée à personne', t.lieu, 'échéance ' + dFr(t.echeance)].filter(Boolean).join(' · '), val: pl(j, 'jour') + ' de retard', go: ['tache', t.id], tri: j }); });
  (D.Chantiers || []).forEach(c => {
    const fin = c.dateFin || c.dateDebut; if (!estJour(fin) || fin >= auj || !['Prévu', 'En cours'].includes(c.statut)) return;
    const j = ecartJ(auj, fin);
    A.push({ id: 'ch-' + c.id, dom: 'exploit', niv: 2, cat: 'Chantier', titre: 'Chantier pas clôturé : ' + c.titre,
      detail: [c.entreprise, c.espace, 'fin prévue ' + dFr(fin), 'statut « ' + c.statut + ' »'].filter(Boolean).join(' · '), val: pl(j, 'jour') + ' après la fin', go: ['chantier', c.id], tri: j });
  });
  // Conformité › DESP : prochaines échéances (REX, inspection périodique, requalification) des équipements suivis
  const DESP_EC = [['prochRex', 'REX USNEF'], ['prochIP', 'Inspection périodique'], ['prochRQ', 'Requalification']];
  (D.Desp || []).filter(e => e.statut !== 'Hors suivi').forEach(e => {
    DESP_EC.forEach(([k, lib]) => {
      if (!estJour(e[k])) return; const j = ecartJ(e[k], auj); if (j > S.despJours) return;
      A.push({ id: 'desp-' + e.id + '-' + k, dom: 'exploit', niv: j < 0 || (k === 'prochRQ' && j <= 30) ? 3 : 2, cat: 'DESP', titre: lib + (j < 0 ? ' dépassée' : ' à prévoir') + ' : ' + e.repere,
        detail: [e.groupe, [e.fabricant, e.modele].filter(Boolean).join(' '), 'échéance ' + dFr(e[k]) + '/' + String(e[k]).slice(0, 4)].filter(Boolean).join(' · '),
        val: j < 0 ? pl(-j, 'jour') + ' de retard' : 'dans ' + pl(j, 'jour'), go: ['tab', 'Conformite'], tri: -j });
    });
  });
  // manquesPav : [{ id, titre, dateDebut, lieu, manques: 'texte' }] calculé par la page (stock de drapeaux)
  (manquesPav || []).forEach(p => {
    const j = estJour(p.dateDebut) ? ecartJ(p.dateDebut, auj) : 0; if (j > S.pavJours) return;
    A.push({ id: 'pv-' + p.id, dom: 'exploit', niv: j <= 3 ? 3 : 2, cat: 'Drapeaux', titre: 'Drapeaux manquants : ' + p.titre,
      detail: court([p.lieu, p.manques].filter(Boolean).join(' — '), 170), val: j > 0 ? 'pose dans ' + pl(j, 'jour') : 'en cours', go: ['tab', 'Regie'], tri: -j });
  });
  return A;
}

/* ================== CONFORMITÉ › RÉSERVES DES RAPPORTS DE VÉRIFICATION (D.Reserves, D.ResDevis) ==================
 * Ids (rattachés aux indicateurs de la supervision, supervision.js) :
 *   rs-cs-   prescription de la commission de sécurité (n° 51)      rs-obs-  ouvertes, priorité haute ou anciennes (n° 50)
 *   rs-ech-  échéance de levée dépassée (n° 63)                      rs-act-  aucune action engagée (n° 64)
 *   rs-arb   à arbitrer (n° 65)   rs-dev-  devis de levée pas validé (n° 66)   rs-taux- taux de levée trop bas (n° 67)
 * Critique seulement si une échéance réglementaire est dépassée : prescription de la commission, ou réserve de priorité haute. */
export const RES_FERMEES = ['Levée', 'Sans suite'];
export const rapResOuverte = r => !RES_FERMEES.includes(r.statut);
export const rapResCommission = r => r.typeRapport === 'Commission de sécurité' || /commission/i.test(r.domaine || '');
export const rapResActives = D => ((D && D.Reserves) || []).filter(r => r.archive !== 'oui');
export const resCle = r => [r.organisme || '', r.numRapport || '', r.dateRapport || '', r.domaine || ''].join('|');
const hache = s => { let x = 7; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) | 0; return (x >>> 0).toString(36); };
const RES_DEV_ATTENTE = /valider|attente/i;

export function alertesReserves(D, S, auj) {
  const A = [], R = rapResActives(D); if (!R.length && !((D && D.ResDevis) || []).length) return A;
  const src = 'Gestion conformité › Réserves des rapports';
  const age = r => estJour(r.dateRapport) ? ecartJ(auj, r.dateRapport) : null;
  const retard = r => rapResOuverte(r) && estJour(r.echeance) && r.echeance < auj;
  const rapLib = r => [r.organisme, r.domaine].filter(Boolean).join(' – ') + (r.numRapport ? ' · ' + r.numRapport : '') + (estJour(r.dateRapport) ? ' du ' + dFr(r.dateRapport) + '/' + String(r.dateRapport).slice(0, 4) : '');
  const champsR = r => [['Rapport', rapLib(r)], ['Réf.', r.ref], ['Observation', court(r.observation, 200)], ['Localisation', r.localisation], ['Priorité', r.priorite || 'non fixée'],
    ['Statut', r.statut], ['Chargé de la levée', r.entreprise], ['Échéance', estJour(r.echeance) ? dFr(r.echeance) + '/' + String(r.echeance).slice(0, 4) : '']].filter(x => x[1]);
  const parRap = L => { const m = {}; L.forEach(r => { const k = resCle(r); (m[k] = m[k] || { k, r, L: [] }).L.push(r); }); return Object.values(m); };
  const ouv = R.filter(rapResOuverte), CS = ouv.filter(rapResCommission), AUT = ouv.filter(r => !rapResCommission(r));

  // n° 51 · prescriptions de la commission de sécurité, une par une : critique dès l'échéance dépassée
  CS.forEach(r => {
    const j = estJour(r.echeance) ? ecartJ(r.echeance, auj) : null, a = age(r);
    if (j === null ? !(a !== null && a > S.resAncJours) : j > S.resCsJours) return;
    A.push({ id: 'rs-cs-' + r.id, dom: 'exploit', niv: j !== null && j < 0 ? 3 : 2, cat: 'Commission de sécurité',
      titre: (j !== null && j < 0 ? 'Prescription non levée à l\'échéance : ' : j !== null ? 'Prescription à lever : ' : 'Prescription non levée : ') + court(r.observation, 90),
      detail: [r.localisation, r.entreprise ? 'levée : ' + r.entreprise : '', 'statut « ' + r.statut + ' »'].filter(Boolean).join(' · '),
      val: j === null ? 'depuis ' + pl(a, 'jour') : j < 0 ? pl(-j, 'jour') + ' de retard' : 'dans ' + pl(j, 'jour'), go: ['res', { id: r.id }], tri: j === null ? a : -j,
      preuve: { src, regle: 'Prescription de la commission de sécurité non levée : critique après l\'échéance, à surveiller ' + S.resCsJours + ' jours avant (ou ' + S.resAncJours + ' jours après la visite s\'il n\'y a pas d\'échéance).', champs: champsR(r) } });
  });

  // n° 63 · échéance de levée dépassée : priorité haute une par une (critique), les autres regroupées par rapport
  AUT.filter(r => retard(r) && r.priorite === 'Haute').forEach(r => { const j = ecartJ(auj, r.echeance);
    A.push({ id: 'rs-ech-' + r.id, dom: 'exploit', niv: 3, cat: 'Réserve priorité haute', titre: 'Réserve prioritaire non levée à l\'échéance : ' + court(r.observation, 90),
      detail: [rapLib(r), r.localisation, r.entreprise ? 'levée : ' + r.entreprise : 'personne de chargé de la levée'].filter(Boolean).join(' · '), val: pl(j, 'jour') + ' de retard', go: ['res', { id: r.id }], tri: j,
      preuve: { src, regle: 'Réserve de priorité haute dont l\'échéance de levée est dépassée.', champs: champsR(r) } }); });
  parRap(AUT.filter(r => retard(r) && r.priorite !== 'Haute')).forEach(g => { const max = Math.max(...g.L.map(r => ecartJ(auj, r.echeance)));
    A.push({ id: 'rs-echr-' + hache(g.k), dom: 'exploit', niv: 2, cat: 'Réserves', titre: pl(g.L.length, 'réserve') + ' à échéance dépassée : ' + [g.r.organisme, g.r.domaine].filter(Boolean).join(' – '),
      detail: court(g.L.slice(0, 3).map(r => (r.ref ? r.ref + ' ' : '') + court(r.observation, 60)).join(' ; '), 170), val: 'jusqu\'à ' + pl(max, 'jour') + ' de retard', go: ['res', { rap: g.k, s: 'late' }], tri: max,
      preuve: { src, regle: 'Réserves ouvertes dont l\'échéance de levée est dépassée (priorité autre que haute : à surveiller).', champs: [['Rapport', rapLib(g.r)], ['Réserves en retard', String(g.L.length)], ['Plus gros retard', pl(max, 'jour')]] } }); });

  // n° 50 · observations ouvertes de priorité haute ou anciennes (hors échéance dépassée, déjà comptée au n° 63), par rapport
  parRap(AUT.filter(r => !retard(r) && (r.priorite === 'Haute' || (age(r) !== null && age(r) > S.resAncJours)))).forEach(g => {
    const h = g.L.filter(r => r.priorite === 'Haute').length, a = age(g.r);
    A.push({ id: 'rs-obs-' + hache(g.k), dom: 'exploit', niv: 2, cat: 'Réserves', titre: pl(g.L.length, 'observation') + ' non levée' + (g.L.length > 1 ? 's' : '') + ' : ' + [g.r.organisme, g.r.domaine].filter(Boolean).join(' – '),
      detail: [h ? h + ' de priorité haute' : '', a !== null && a > S.resAncJours ? 'rapport du ' + dFr(g.r.dateRapport) + '/' + String(g.r.dateRapport).slice(0, 4) : '', court(g.L.map(r => r.statut).filter((s, i, T) => T.indexOf(s) === i).join(', '), 80)].filter(Boolean).join(' · '),
      val: a !== null ? 'rapport à J+' + a : '', go: ['res', h && h === g.L.length ? { rap: g.k, s: 'ouv', pr: 'Haute' } : { rap: g.k, s: 'ouv' }], tri: a || 0,
      preuve: { src, regle: 'Observation non levée de priorité haute, ou ouverte plus de ' + S.resAncJours + ' jours après le rapport.', champs: [['Rapport', rapLib(g.r)], ['Observations concernées', String(g.L.length)], ['Dont priorité haute', String(h)], ['Ancienneté du rapport', a !== null ? pl(a, 'jour') : 'date inconnue']] } });
  });

  // n° 64 · aucune action engagée (« À faire » ou « Sans action ») longtemps après le rapport, par rapport
  parRap(AUT.filter(r => (r.statut === 'À faire' || r.statut === 'Sans action') && age(r) !== null && age(r) > S.resActionJours)).forEach(g => {
    const sp = g.L.filter(r => !String(r.entreprise || '').trim()).length;
    A.push({ id: 'rs-act-' + hache(g.k), dom: 'exploit', niv: 2, cat: 'Réserves', titre: pl(g.L.length, 'réserve') + ' sans action engagée : ' + [g.r.organisme, g.r.domaine].filter(Boolean).join(' – '),
      detail: [g.L.filter(r => r.statut === 'À faire').length + ' « À faire »', g.L.filter(r => r.statut === 'Sans action').length + ' « Sans action »', sp ? sp + ' sans chargé de la levée' : ''].filter(x => x && !/^0 /.test(x)).join(' · '),
      val: 'rapport à J+' + age(g.r), go: ['res', { rap: g.k, s: 'ouv' }], tri: age(g.r),
      preuve: { src, regle: 'Réserves toujours « À faire » ou « Sans action » plus de ' + S.resActionJours + ' jours après le rapport.', champs: [['Rapport', rapLib(g.r)], ['Réserves concernées', String(g.L.length)], ['Sans chargé de la levée', String(sp)]] } });
  });

  // n° 65 · à arbitrer : une seule ligne, c'est une décision à prendre
  const arb = ouv.filter(r => r.statut === 'À arbitrer');
  if (arb.length) A.push({ id: 'rs-arb', dom: 'exploit', niv: 2, cat: 'Réserves', titre: pl(arb.length, 'réserve') + ' à arbitrer',
    detail: court(arb.slice(0, 3).map(r => r.domaine + ' : ' + court(r.observation, 60)).join(' ; '), 170), val: [...new Set(arb.map(r => r.domaine))].length + ' famille(s)', go: ['res', { s: 'À arbitrer' }], tri: arb.length,
    preuve: { src, regle: 'Réserves au statut « À arbitrer » : une décision est attendue (faire, refuser, reporter).', champs: arb.slice(0, 8).map(r => [r.domaine || 'Réserve', court(r.observation, 120) + (r.localisation ? ' (' + r.localisation + ')' : '')]) } });

  // n° 66 · devis de levée reçus mais pas validés
  ((D && D.ResDevis) || []).filter(d => RES_DEV_ATTENTE.test(d.statut || '') && estJour(d.date) && ecartJ(auj, d.date) > S.resDevisJours).forEach(d => {
    const j = ecartJ(auj, d.date), n = R.filter(r => r.devisId === d.id).length;
    A.push({ id: 'rs-dev-' + d.id, dom: 'exploit', niv: 2, cat: 'Devis de levée', titre: 'Devis à valider : ' + [d.entreprise, d.numero].filter(Boolean).join(' '),
      detail: [d.objet, num(d.montant) ? eur(num(d.montant)) + ' HT' : '', n ? pl(n, 'réserve') : '', 'statut « ' + d.statut + ' »'].filter(Boolean).join(' · '), val: 'reçu il y a ' + pl(j, 'jour'), go: ['resDevis', d.id], tri: j,
      preuve: { src: src + ' › Devis', regle: 'Devis de levée de réserves pas validé ' + S.resDevisJours + ' jours après sa date.', champs: [['Entreprise', d.entreprise], ['N°', d.numero], ['Date', dFr(d.date) + '/' + String(d.date).slice(0, 4)], ['Montant HT', num(d.montant) ? eur(num(d.montant)) : ''], ['Réserves couvertes', String(n)], ['Statut', d.statut]].filter(x => x[1]) } });
  });

  // n° 67 · taux de levée trop bas longtemps après le rapport
  parRap(R).forEach(g => {
    const a = age(g.r); if (a === null || a < S.resTauxMois * 30.4) return;
    const tot = g.L.filter(r => r.statut !== 'Sans suite').length, lv = g.L.filter(r => r.statut === 'Levée').length; if (!tot) return;
    const p = lv / tot; if (p * 100 >= S.resTauxPct) return;
    A.push({ id: 'rs-taux-' + hache(g.k), dom: 'exploit', niv: 2, cat: 'Réserves', titre: 'Seulement ' + Math.round(p * 100) + ' % de réserves levées : ' + [g.r.organisme, g.r.domaine].filter(Boolean).join(' – '),
      detail: lv + ' levée' + (lv > 1 ? 's' : '') + ' sur ' + tot + ' · rapport du ' + dFr(g.r.dateRapport) + '/' + String(g.r.dateRapport).slice(0, 4), val: Math.round(p * 100) + ' %', go: ['res', { rap: g.k, s: 'ouv' }], tri: 100 - p * 100,
      preuve: { src, regle: 'Moins de ' + S.resTauxPct + ' % des réserves levées ' + S.resTauxMois + ' mois après le rapport (« Sans suite » non comptées).', champs: [['Rapport', rapLib(g.r)], ['Réserves', String(tot)], ['Levées', String(lv)], ['Taux de levée', Math.round(p * 100) + ' %']] } });
  });
  return A;
}

/* ================== DONNÉES DES AUTRES APPLIS (ext : voir reduire() plus bas) ================== */
// Salons présents sur une période : appli Conso (salons créés d'après le Planning EBMS) + états des lieux de la Régie
export function salonsPeriode(D, ext, du, au) {
  const P = [];
  ((ext && ext.salons) || []).forEach(s => { if (estJour(s.debut) && estJour(s.fin)) P.push({ nom: s.salon, debut: s.debut, fin: s.fin }); });
  const E = {}; ((D && D.EDL) || []).forEach(x => { if (x.statut === 'Annulé' || !estJour(x.date) || !x.salon) return; const k = String(x.salon).trim().toLowerCase();
    const o = E[k] || (E[k] = { nom: String(x.salon).trim(), debut: x.date, fin: x.date }); if (x.date < o.debut) o.debut = x.date; if (x.date > o.fin) o.fin = x.date; });
  Object.values(E).forEach(o => P.push(o));
  const vus = new Set(); return P.filter(p => p.debut <= au && p.fin >= du).filter(p => { const k = String(p.nom).toLowerCase().replace(/\s*20\d\d\s*$/, '').trim(); if (vus.has(k)) return false; vus.add(k); return true; });
}

export function alertesExternes(ext, S, auj, maintenant, D) {
  const A = []; if (!ext) return A;
  const now = maintenant || Date.now();

  /* --- Consommations des salons --- */
  (ext.salons || []).forEach(s => {
    if (!estJour(s.debut) || !estJour(s.fin) || s.debut > auj) return;
    const fini = s.fin < auj, depuis = fini ? ecartJ(auj, s.fin) : 0;
    if (depuis > S.consoJours) return;
    const quand = fini ? 'terminé le ' + dFr(s.fin) : 'en cours jusqu\'au ' + dFr(s.fin);
    const complet = s.fige === 'OUI' || (s.saisies > 0 && !s.incompl);
    if (s.negatifs > 0) A.push({ id: 'cs-' + s.id + '-neg', dom: 'energie', niv: 2, cat: 'Index', titre: 'Index incohérents : ' + s.salon,
      detail: pl(s.negatifs, 'ligne') + ' de comptage avec une consommation négative (' + quand + ').', val: 'à corriger', go: ['tab', 'Conso'], tri: 5 });
    if (fini && !complet && depuis >= S.consoIndexJours) A.push({ id: 'cs-' + s.id + '-idx', dom: 'energie', niv: 2, cat: 'Index',
      titre: 'Index de fin de salon à compléter : ' + s.salon,
      detail: (s.saisies ? pl(s.incompl, 'ligne') + ' incomplète' + (s.incompl > 1 ? 's' : '') : 'Aucun index saisi') + ' (' + quand + ').', val: pl(depuis, 'jour') + ' après le salon', go: ['tab', 'Conso'], tri: depuis });
    if (!fini || !complet) return; // le bilan ne se juge que sur un salon terminé et relevé
    const motifs = []; let pire = 0;
    if (typeof s.ecart === 'number' && s.ecart * 100 > S.consoEcartPrev) { motifs.push(pct(s.ecart) + ' par rapport à la prévision (' + fr(s.cvcGaz, 1) + ' MWh CVC + gaz pour ' + fr(s.prevision, 1) + ' prévus)'); pire = Math.max(pire, s.ecart * 100 / S.consoEcartPrev); }
    const p = s.prec;
    if (p) {
      const k = typeof s.kwhM2DJU === 'number' && typeof p.kwhM2DJU === 'number' && p.kwhM2DJU > 0 ? 'kwhM2DJU'
        : typeof s.kwhM2Jour === 'number' && typeof p.kwhM2Jour === 'number' && p.kwhM2Jour > 0 ? 'kwhM2Jour' : '';
      if (k) { const e = s[k] / p[k] - 1;
        if (e * 100 > S.consoEcartEdition) { motifs.push(pct(e) + ' par rapport à l\'édition ' + String(p.debut).slice(0, 4) + ' (' + fr(s[k], 2) + ' contre ' + fr(p[k], 2) + (k === 'kwhM2DJU' ? ' kWh/m²/DJU' : ' kWh/m²/jour') + ')'); pire = Math.max(pire, e * 100 / S.consoEcartEdition); } }
    }
    if (motifs.length) A.push({ id: 'cs-' + s.id + '-ecart', dom: 'energie', niv: 2, cat: 'Élec + gaz', titre: 'Surconsommation : ' + s.salon,
      detail: motifs.join(' ; ') + ' — ' + quand + '.', val: typeof s.ecart === 'number' && s.ecart * 100 > S.consoEcartPrev ? pct(s.ecart) + ' / prévision' : 'au-dessus de l\'édition précédente', go: ['tab', 'Conso'], tri: pire * 100 });
  });

  /* --- PV hall 4.3 : jours sans production (FusionSolar) --- */
  if (ext.pv && ext.pv.jours) {
    const J = ext.pv.jours, dates = Object.keys(J).sort(), der = dates[dates.length - 1];
    if (der) {
      const nuls = []; for (let i = 1; i <= S.pvJours; i++) { const d = plus(auj, -i); if (d <= der && J[d] !== undefined && !(J[d] > 0)) nuls.push(d); }
      if (nuls.length) A.push({ id: 'pv43-nul-' + nuls[0], dom: 'energie', niv: 2, cat: 'PV', titre: 'PV hall 4.3 : production nulle',
        detail: 'Aucune production le ' + nuls.slice(0, 5).map(dFr).reverse().join(', ') + (nuls.length > 5 ? '…' : '') + ' : onduleur ou comptage à vérifier.', val: pl(nuls.length, 'jour'), go: ['tab', 'Conso'], tri: nuls.length });
      const trou = ecartJ(auj, der) - 1;
      if (trou >= Math.max(3, S.pvJours)) A.push({ id: 'pv43-trou-' + der, dom: 'energie', niv: 1, cat: 'PV', titre: 'PV hall 4.3 : données FusionSolar plus à jour',
        detail: 'Dernière production reçue le ' + dFr(der) + '.', val: pl(trou, 'jour') + ' sans donnée', go: ['tab', 'Conso'], tri: trou });
    }
  }

  /* --- Températures des halls (plage de confort de l'appli Dalkia) --- */
  if (ext.temp && (ext.temp.hors || []).length) {
    const H = ext.temp.hors, sal = [...new Set(H.map(h => h.salon).filter(Boolean))];
    A.push({ id: 'tp-' + H.map(h => h.point).sort().join('|').slice(0, 80), dom: 'energie', niv: H.some(h => h.ecart >= 3) ? 3 : 2, cat: 'Températures',
      titre: pl(H.length, 'point') + ' de mesure hors plage (' + fr(ext.temp.min, 1) + ' – ' + fr(ext.temp.max, 1) + ' °C)',
      detail: court(H.slice().sort((a, b) => b.ecart - a.ecart).map(h => h.point + ' ' + fr(h.v, 1) + ' °C').join(', '), 170) + (sal.length ? ' — ' + sal.join(', ') : '') + '.',
      val: 'dernier relevé ' + String(H[0].at).slice(11, 16), go: ['tab', 'Conso'], tri: H.length });
  }

  /* --- Compteurs : fuites d'eau (synthèse Eau) et relevés signalés --- */
  // « 148 m³ contre ~4 m³/mois » ou « 3 988 m³ le mois dernier (habituellement ~0) » : surplus du mois
  const m3 = s => { const m = /(\d[\d\s\u00a0\u202f]*(?:,\d+)?)\s*m³/.exec(s || ''); return m ? num(m[1]) : null; };
  const surplus = t => { const v = m3(t); if (v == null) return null; const h = /~\s*(\d[\d\s\u00a0\u202f]*(?:,\d+)?)/.exec(t); return v - (h ? num(h[1]) : 0); };
  // Mois avec salons : la hausse est normale (simple info). On n'alerte que sur l'eau consommée sans salon.
  const mDu = ext.eauMois ? ext.eauMois + '-01' : '', mAu = mDu ? plus(plus(mDu, 32).slice(0, 8) + '01', -1) : '';
  const salonsMois = mDu ? salonsPeriode(D, ext, mDu, mAu) : [];
  (ext.eau || []).forEach((a, i) => {
    const sp = surplus(a.detail);
    let niv = a.niveau === 'haute' ? (sp == null || sp >= S.eauCritM3 ? 3 : 2) : a.niveau === 'moyenne' ? 2 : 1;
    if (salonsMois.length) niv = 1;
    A.push({ id: 'eau-' + (ext.eauMois || '') + '-' + (a.num || 'bilan') + '-' + i, dom: 'eau', niv, cat: a.num ? 'Compteur ' + a.num : 'Bilan',
      titre: a.titre, detail: court(a.detail, 200) + (salonsMois.length ? ' — Mois avec salons (' + court(salonsMois.map(p => p.nom).join(', '), 90) + ') : hausse considérée normale.' : ' — Aucun salon ce mois-là.'),
      preuve: { src: 'Relevés compteurs + salons (Conso / EDL)', regle: 'Hausse d\'eau : simple info si des salons ont eu lieu ce mois-là ; sinon alerte, critique à partir de ' + S.eauCritM3 + ' m³ de surplus.', champs: [['Compteur', a.titre], ['Constat', a.detail], ['Mois', ext.eauMois], ['Salons du mois', salonsMois.map(p => p.nom + ' (' + dFr(p.debut) + ' → ' + dFr(p.fin) + ')').join(', ') || 'aucun']] },
      val: ext.eauMois ? 'relevés de ' + ext.eauMois.slice(5, 7) + '/' + ext.eauMois.slice(0, 4) : '', go: ['tab', 'Compteurs'], tri: 0 });
  });
  const TYPE = { EAU: ['eau', 'Eau'], GAZ: ['energie', 'Gaz'], ELC: ['energie', 'Élec'], FUEL: ['energie', 'Fioul'] };
  const C = ext.ctrl;
  if (C) {
    (C.signales || []).forEach(r => { const t = TYPE[r.type] || ['energie', r.type || 'Compteur'];
      A.push({ id: 'cp-' + r.num + '-' + r.per, dom: t[0], niv: 2, cat: t[1], titre: 'Relevé à vérifier : ' + (r.designation || 'compteur ' + r.num),
        detail: [r.ctrl, r.conso != null ? 'conso ' + fr(r.conso, 1) + ' ' + (r.unite || '') : '', r.localisation, r.com].filter(Boolean).join(' · '), val: 'période ' + String(r.per).slice(5, 7) + '/' + String(r.per).slice(0, 4), go: ['tab', 'Compteurs'], tri: 0 }); });
    if (C.manquants > 0) {
      const par = Object.keys(C.manquantsType || {}).map(k => C.manquantsType[k] + ' ' + ((TYPE[k] || [0, k])[1] || k).toLowerCase()).join(', ');
      A.push({ id: 'cp-manq-' + C.periode, dom: (C.manquantsType || {}).EAU === C.manquants ? 'eau' : 'energie', niv: 2, cat: 'Relevés',
        titre: pl(C.manquants, 'compteur') + ' pas encore relevé' + (C.manquants > 1 ? 's' : '') + ' pour ' + String(C.periode).slice(5, 7) + '/' + String(C.periode).slice(0, 4),
        detail: 'Sur ' + pl(C.actifs, 'compteur') + ' actif' + (C.actifs > 1 ? 's' : '') + (par ? ' : ' + par : '') + '. Relevé mensuel Dalkia.', val: C.manquants + '/' + C.actifs, go: ['tab', 'Compteurs'], tri: C.manquants });
    }
  }

  /* --- Tickets (signalements aux entreprises) --- */
  (ext.tickets || []).forEach(t => {
    if (!['Nouveau', 'Envoyé'].includes(t.statut)) return;
    const min = (now - new Date(t.creeLe).getTime()) / 60000, urg = t.priorite === 'Urgente', lim = urg ? S.ticketUrgMin : S.ticketMin;
    if (!(min > lim)) return;
    A.push({ id: 'tk-' + t.numero, dom: 'exploit', niv: urg || min > lim * 4 ? 3 : 2, cat: urg ? 'Ticket urgent' : 'Ticket', titre: (t.numero || 'Ticket') + ' pas pris en charge' + (t.entreprise ? ' par ' + t.entreprise : ''),
      detail: court([t.hall, t.salon, t.description].filter(Boolean).join(' · '), 170) + (t.statut === 'Nouveau' ? ' — pas encore envoyé sur WhatsApp' : ''), val: 'en attente depuis ' + duree(min), go: ['tab', 'Tickets'], tri: min });
  });

  /* --- Demandes de travaux --- */
  (ext.demandes || []).forEach(d => {
    if (['Terminée', 'Refusée'].includes(d.statut)) return;
    const cree = String(d.creeLe || '').slice(0, 10), nom = (d.numero ? d.numero + ' · ' : '') + (d.intitule || '');
    if (estJour(d.dateImperative)) { const j = ecartJ(d.dateImperative, auj);
      if (j <= S.demandeImpJours && !['En cours'].includes(d.statut) || j < 0) { A.push({ id: 'dt-' + d.numero + '-imp', dom: 'exploit', niv: j <= 2 ? 3 : 2, cat: 'Demande', titre: 'Date impérative ' + (j < 0 ? 'dépassée' : 'proche') + ' : ' + nom,
        detail: [d.service, d.lieu, 'statut « ' + d.statut + ' »', d.chargeDe ? 'suivie par ' + d.chargeDe : 'personne en charge'].filter(Boolean).join(' · '), val: j < 0 ? pl(-j, 'jour') + ' de retard' : j === 0 ? 'aujourd\'hui' : 'dans ' + pl(j, 'jour'), go: ['tab', 'Demandes'], tri: 100 - j }); return; } }
    if (d.statut === 'Nouvelle' && estJour(cree)) { const j = ecartJ(auj, cree);
      if (j >= S.demandeJours) A.push({ id: 'dt-' + d.numero + '-new', dom: 'exploit', niv: 2, cat: 'Demande', titre: 'Demande de travaux sans suite : ' + nom,
        detail: [d.service, d.demandeur, d.lieu].filter(Boolean).join(' · '), val: 'reçue il y a ' + pl(j, 'jour'), go: ['tab', 'Demandes'], tri: j }); }
  });

  /* --- Sources illisibles : on le dit plutôt que d'afficher « tout va bien » --- */
  const NOMS = { conso: ['energie', 'Consommations des halls'], cpt: ['eau', 'Relevés de compteurs'], temp: ['energie', 'Températures des halls'], tickets: ['exploit', 'Ticketing'], demandes: ['exploit', 'Demandes de travaux'], devis: ['edl', 'Réserves (Devis EDL)'] };
  Object.keys(ext.errs || {}).forEach(k => { const n = NOMS[k] || ['exploit', k];
    A.push({ id: 'err-' + k, dom: n[0], niv: 1, cat: 'Données', titre: n[1] + ' : données non lues', detail: 'Ces alertes ne sont pas à jour (' + court(ext.errs[k], 120) + ').', val: '', go: ['recharger'], tri: -1 }); });
  return A;
}

/* ================== Réduction des données lues (pour les garder en mémoire de l'appareil) ==================
 * brut = { conso: { tous (salons calculés par conso/metier.js) }, h43, cptEau, cptCtrl (contrôles de la période cible), cptActifs,
 *          temp: { pts, seuils, releves }, tickets, demandes, errs } */
// Période de relevés de compteurs qui doit être complète : le mois dernier à partir du « jour du mois » réglé, sinon celui d'avant
export function periodeCible(auj, S) {
  let y = +auj.slice(0, 4), m = +auj.slice(5, 7) - (+auj.slice(8, 10) >= S.cptJourMois ? 1 : 2);
  while (m < 1) { m += 12; y--; }
  return y + '-' + String(m).padStart(2, '0') + '-01';
}
export function reduire(brut, auj, editionPrecedente) {
  const ext = { at: Date.now(), errs: brut.errs || {} };
  if (brut.conso) {
    const tous = brut.conso.tous || [], lim = plus(auj, -200);
    ext.salons = tous.filter(s => estJour(s.debut) && estJour(s.fin) && s.fin >= lim && s.debut <= auj).map(s => {
      const o = s.ind || {}, p = editionPrecedente ? editionPrecedente(s, tous) : null;
      return { id: s.id, salon: s.salon, debut: s.debut, fin: s.fin, fige: s.fige, ecart: o.ecart, cvcGaz: o.cvcGaz, prevision: o.prevision, kwhM2Jour: o.kwhM2JourCvc, kwhM2DJU: o.kwhM2DJU,
        saisies: o.lignesSaisies || 0, incompl: o.lignesIncompletes || 0, negatifs: o.negatifs || 0,
        prec: p && p.ind ? { salon: p.salon, debut: p.debut, kwhM2Jour: p.ind.kwhM2JourCvc, kwhM2DJU: p.ind.kwhM2DJU } : null };
    });
  }
  if (brut.h43) { const J = {}, lim = plus(auj, -40); Object.keys(brut.h43).forEach(d => { if (d >= lim && d <= auj) J[d] = brut.h43[d]; }); ext.pv = { jours: J }; }
  if (brut.cptEau) { ext.eau = (brut.cptEau.alertes || []).map(a => ({ niveau: a.niveau, num: a.num, titre: a.titre, detail: a.detail })); const m = brut.cptEau.mois || []; ext.eauMois = m.length ? String(m[m.length - 1]).slice(0, 7) : ''; }
  if (brut.cptCtrl) {
    const c = brut.cptCtrl, depuis = String(c.periode).slice(0, 7);
    const mt = {}; (c.manquants || []).forEach(x => { mt[x.type || '?'] = (mt[x.type || '?'] || 0) + 1; });
    ext.ctrl = { periode: String(c.periode).slice(0, 7), manquants: (c.manquants || []).length, manquantsType: mt, actifs: brut.cptActifs || 0,
      signales: (c.signales || []).filter(r => String(r.per).slice(0, 7) >= depuis).slice(0, 40)
        .map(r => ({ num: r.num, designation: r.designation, localisation: r.localisation, type: r.type, unite: r.unite, per: String(r.per).slice(0, 7), conso: r.conso, ctrl: r.ctrl, com: r.com })) };
  }
  if (brut.temp) {
    const t = brut.temp, s = t.seuils || {}, lab = {}; (t.pts || []).forEach(p => { lab[p[0]] = p[1]; });
    ext.temp = { min: s.min, max: s.max, hors: [] };
    if (typeof s.min === 'number' && typeof s.max === 'number') {
      const R = (t.releves || []).filter(r => r.at).sort((a, b) => String(b.at).localeCompare(String(a.at))), vus = {};
      const heure = iso => { const d = new Date(iso); return isNaN(d) ? String(iso) : new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' }).format(d).replace(' ', 'T'); };
      R.forEach(r => Object.keys(r.values || {}).forEach(id => { if (vus[id] || !lab[id] || typeof r.values[id] !== 'number') return; vus[id] = 1; const v = r.values[id];
        if (v < s.min || v > s.max) ext.temp.hors.push({ point: lab[id], v, ecart: v < s.min ? s.min - v : v - s.max, at: heure(r.at), salon: String(r.salon || '') }); }));
    }
  }
  if (brut.tickets) ext.tickets = brut.tickets.map(t => ({ numero: t.numero, statut: t.statut, priorite: t.priorite, creeLe: t.creeLe, hall: t.hall, entreprise: t.entreprise, salon: t.salon, description: court(t.description, 140) }));
  if (brut.demandes) ext.demandes = brut.demandes.filter(d => !['Terminée', 'Refusée'].includes(d.statut))
    .map(d => ({ numero: d.numero, statut: d.statut, creeLe: d.creeLe, intitule: d.intitule, dateImperative: d.dateImperative, chargeDe: d.chargeDe, service: d.service, demandeur: d.demandeur, lieu: d.lieu }));
  if (brut.devis) ext.devis = {
    reserves: (brut.devis.reserves || []).map(r => ({ num: r.num, ev: r.ev, lot: r.lot, int: court(r.int, 120), obs: court(r.obs, 120), cre: r.cre, etat: r.etat, plan: r.plan, emp: r.emp })),
    registre: (brut.devis.registre || []).map(r => ({ salon: r.salon, num: r.num, statut: r.statut, envoyeLe: r.envoyeLe })) };
  return ext;
}

/* ================== ÉTATS DES LIEUX (Régie + réserves de l'appli Devis EDL) ==================
 * EDL : fiches de la Régie (D.EDL) : salon, type (Entrée / Sortie / Intermédiaire), date, heure, halls, responsable,
 *       coordinateur, confirmation, presenceClient, statut (Planifié / Fait / Fait avec réserves / Annulé), note, majPar.
 * Réserves : ext.devis.reserves (appli Devis EDL, import BatiScript) : num, ev (salon), lot, int, obs, cre, etat, plan, emp.
 * Devis : ext.devis.registre : salon, num, statut (Brouillon / Envoyé), envoyeLe.
 * Une réserve est « ouverte » tant qu'elle n'est ni corrigée, ni validée, ni abandonnée : mêmes règles que les camemberts de la
 * Supervision et que le Dashboard de l'appli Devis EDL (états BatiScript : À corriger, En attente, Corrigée, Validée, Abandonnée). */
const nrm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const edlFait = s => s === 'Fait' || s === 'Fait avec réserves';
const resOuverte = r => !/^(corrig|valid|lev|clotur|realis|termin|abandon|sold|repar|trait)/.test(nrm(r.etat));
const resAbandon = r => nrm(r.etat).indexOf('abandon') === 0;
// Réserve qui touche la sécurité incendie ou l'évacuation : responsabilité de l'exploitant tant qu'elle n'est pas levée
const SECU = /issue|degagement|extincteur|\bdas\b|coupe[- ]?feu|baes|eclairage de secu|\bria\b|desenfum|sprinkl|detecteur|detection|anti[- ]?panique|porte de secours|evacuation|signaletique de secu|cmsi|declencheur/;
export const estSecu = r => SECU.test(nrm((r.int || '') + ' ' + (r.obs || '')));
// « Hall 4.1 - 4.2 - 5.1 », « 3, Hall 2, Hall 2.1 AB », « Hall 1-2.1-2.2 » → ['Hall 4.1','Hall 4.2','Hall 5.1']…
export function hallsDe(s) {
  const t = String(s || ''), out = [];
  (t.match(/(?:^|[^\d.])([1-7](?:\.[1-3])?)(?![\d.])/g) || []).forEach(m => { const h = 'Hall ' + m.replace(/[^\d.]/g, ''); if (out.indexOf(h) < 0) out.push(h); });
  return out.length ? out : (t.trim() ? [t.trim()] : []);
}
const quandEdl = x => x.date + 'T' + (/^\d{2}:\d{2}/.test(x.heure || '') ? x.heure.slice(0, 5) : '09:00');
const hLoc = s => Date.parse(String(s).slice(0, 16) + ':00Z') / 3600000; // heures, sur une heure locale « AAAA-MM-JJTHH:MM »
const maintenantLoc = ms => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' }).format(new Date(ms)).replace(' ', 'T');
const dateRes = s => { s = String(s || ''); let m = /^(\d{4}-\d{2}-\d{2})/.exec(s); if (m) return m[1]; m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return m ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : ''; };
const dhFr = q => dFr(q) + ' ' + String(q).slice(11, 16);
export function preuveEdl(x) {
  return { src: 'Régie évènementielle › États des lieux', par: x.majPar || x.responsable || '', le: x.majLe || '',
    champs: [['Salon', x.salon], ['Type', x.type], ['Date', dFr(x.date)], ['Heure', x.heure], ['Halls / zones', x.halls], ['Fait par', x.responsable],
      ['Coordinateur', x.coordinateur], ['État de l\'état des lieux', x.confirmation], ['Présence client', x.presenceClient], ['Statut', x.statut], ['Note', x.note]].filter(c => c[1]) };
}
export function preuveRes(L, salon) {
  return { src: 'Devis EDL (réserves importées de BatiScript)' + (salon ? ' › ' + salon : ''),
    champs: L.slice(0, 30).map(r => ['N° ' + r.num, [r.lot, court(r.int, 90), r.emp || r.plan, r.etat, dFr(dateRes(r.cre))].filter(Boolean).join(' · ')]) };
}
const parLot = L => { const o = {}; L.forEach(r => { const k = r.lot || 'Sans lot'; o[k] = (o[k] || 0) + 1; }); return o; };
const lotsTxt = o => Object.keys(o).sort((a, b) => o[b] - o[a]).map(k => k + ' ' + o[k]).join(', ');

/* Un même salon est écrit différemment dans la Régie et dans BatiScript (« Eurepean Rotors », « European Rotors 2026 »…).
   Deux noms sont réunis s'ils se ressemblent ET si leurs dates sont à moins de 45 jours. Les visites hors salon sont mises à part. */
export const horsSalon = nom => /^(regie|maintenance( batiment)?)$/.test(nrm(nom));
const nomCourt = s => nrm(s).replace(/\b20\d\d\b/g, ' ').replace(/\bhalls? *[\d. ]+[a-c]?\b/g, ' ').replace(/^\s*salon (de l.|du |des |de la |de )?/, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(m => m.length > 4 ? m.replace(/s$/, '') : m).join(' ');
function distance(a, b) { // nombre de lettres à changer
  let p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const l = [i]; for (let j = 1; j <= b.length; j++) l[j] = Math.min(p[j] + 1, l[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = l; }
  return p[b.length];
}
export function memeSalon(a, b) {
  const an = s => (String(s).match(/\b20\d\d\b/) || [])[0], x = nomCourt(a), y = nomCourt(b);
  if (!x || !y || (an(a) && an(b) && an(a) !== an(b))) return false;
  const u = x.replace(/ /g, ''), v = y.replace(/ /g, ''), n = Math.min(u.length, v.length);
  return u === v || (n >= 8 && distance(u, v) <= 1) || (n >= 5 && (x.startsWith(y + ' ') || y.startsWith(x + ' ')));
}

/* Synthèse : par salon, par hall, par lot (lue aussi par l'écran du Dashboard) */
export function edlSynthese(D, ext, auj, maintenant) {
  const now = maintenantLoc(maintenant || Date.now()), E = (D.EDL || []).filter(x => x.date && x.statut !== 'Annulé');
  const R = ((ext && ext.devis && ext.devis.reserves) || []).filter(r => !resAbandon(r)), REG = (ext && ext.devis && ext.devis.registre) || [];
  // noms du même salon réunis : cle[nom] = nom retenu
  const noms = {}, cle = {}, vu = (nom, d) => { const k = nrm(nom); if (!k) return; const o = noms[k] || (noms[k] = { k, nom: String(nom).trim(), a: '', z: '' }); if (d) { if (!o.a || d < o.a) o.a = d; if (d > o.z) o.z = d; } };
  E.forEach(x => vu(x.salon, x.date)); R.forEach(r => { if (!horsSalon(r.ev)) vu(r.ev, dateRes(r.cre)); });
  const groupes = [];
  Object.values(noms).sort((a, b) => String(a.a).localeCompare(String(b.a))).forEach(o => {
    const g = groupes.find(g => g.L.some(m => memeSalon(m.nom, o.nom)) && (!g.z || !o.a || (ecartJ(o.a, g.z) <= 45 && ecartJ(g.a, o.z) <= 45)));
    if (g) { g.L.push(o); if (o.z > g.z) g.z = o.z; if (o.a && o.a < g.a) g.a = o.a; cle[o.k] = g.k; } else { groupes.push({ k: o.k, L: [o], a: o.a, z: o.z }); cle[o.k] = o.k; } });
  const kDe = nom => cle[nrm(nom)] || nrm(nom);
  const S = {};
  E.forEach(x => { const k = kDe(x.salon); if (!k) return; const s = S[k] || (S[k] = { salon: x.salon.trim(), edl: [], halls: [] });
    s.edl.push(x); hallsDe(x.halls).forEach(h => { if (s.halls.indexOf(h) < 0) s.halls.push(h); }); });
  R.forEach(r => { const k = kDe(r.ev); if (!k || horsSalon(r.ev)) return; (S[k] || (S[k] = { salon: r.ev, edl: [], halls: [] })); });
  // nom affiché : celui avec l'année s'il existe (BatiScript), sinon celui de la Régie
  groupes.forEach(g => { if (!S[g.k]) return; S[g.k].noms = g.L.map(o => o.nom); const a = g.L.find(o => /\b20\d\d\b/.test(o.nom)); if (a) S[g.k].salon = a.nom; S[g.k].k = g.k; });
  const salons = Object.values(S).map(s => {
    s.edl.sort((a, b) => quandEdl(a).localeCompare(quandEdl(b)));
    const ent = s.edl.filter(x => x.type === 'Entrée')[0], sor = s.edl.filter(x => x.type === 'Sortie').slice(-1)[0];
    const res = R.filter(r => kDe(r.ev) === s.k), ouv = res.filter(resOuverte), DV = REG.filter(r => kDe(r.salon) === s.k), dv = DV.find(r => nrm(r.statut) === 'envoye') || DV[0], envoye = !!dv && nrm(dv.statut) === 'envoye';
    let etat;
    if (sor && sor.statut === 'Fait' && !ouv.length) etat = 'Clôturé';
    else if (sor && edlFait(sor.statut)) etat = envoye || !ouv.length ? 'Clôturé' : 'Réserves en cours';
    else if (ent ? edlFait(ent.statut) || quandEdl(ent) <= now : !!sor || s.edl.some(x => quandEdl(x) <= now)) etat = sor && quandEdl(sor) <= now ? 'Sortie à faire' : 'En cours';
    else if (!s.edl.length) etat = ouv.length && !envoye ? 'Réserves en cours' : 'Clôturé';
    else etat = 'À venir';
    return { salon: s.salon, noms: s.noms || [s.salon], salonRegie: s.edl.length ? s.edl[0].salon : '', halls: s.halls, ids: s.edl.map(x => x.id), entree: ent || null, sortie: sor || null, inter: s.edl.filter(x => x.type === 'Intermédiaire').length,
      reserves: res.length, ouvertes: ouv.length, secu: ouv.filter(estSecu).length, lots: parLot(ouv), devis: dv ? (dv.num ? dv.num + ' · ' : '') + dv.statut : '', envoye, etat,
      d0: s.edl.length ? s.edl[0].date : '', d1: s.edl.length ? s.edl[s.edl.length - 1].date : dateRes((res[0] || {}).cre) };
  }).filter(s => !s.d1 || s.d1 >= plus(auj, -120)).sort((a, b) => String(b.d0 || b.d1).localeCompare(String(a.d0 || a.d1)));
  // halls : salon en place (entrée passée, sortie pas faite), prochain EDL, réserves ouvertes et cumul 6 mois
  const lim6 = plus(auj, -183), H = {};
  const hallRes = r => { const h = hallsDe(r.emp || r.plan).filter(x => /^Hall /.test(x)); if (h.length) return h; const s = S[kDe(r.ev)]; return s && s.halls.length === 1 ? s.halls : []; };
  E.forEach(x => hallsDe(x.halls).forEach(h => { (H[h] || (H[h] = { hall: h, occupe: '', prochain: null, ouvertes: 0, secu: 0, six: 0, lots: {} })); }));
  salons.forEach(s => { if (s.etat === 'En cours' || s.etat === 'Sortie à faire') s.halls.forEach(h => { if (H[h]) H[h].occupe = (H[h].occupe ? H[h].occupe + ', ' : '') + s.salon; }); });
  E.filter(x => quandEdl(x) >= now && !edlFait(x.statut)).sort((a, b) => quandEdl(a).localeCompare(quandEdl(b)))
    .forEach(x => hallsDe(x.halls).forEach(h => { if (H[h] && !H[h].prochain) H[h].prochain = { id: x.id, type: x.type, salon: x.salon, quand: quandEdl(x), conf: x.confirmation }; }));
  R.forEach(r => hallRes(r).forEach(h => { const o = H[h] || (H[h] = { hall: h, occupe: '', prochain: null, ouvertes: 0, secu: 0, six: 0, lots: {} });
    if (resOuverte(r)) { o.ouvertes++; if (estSecu(r)) o.secu++; }
    const d = dateRes(r.cre); if (!d || d >= lim6) { o.six++; const k = r.lot || 'Sans lot'; o.lots[k] = (o.lots[k] || 0) + 1; } }));
  const halls = Object.values(H).sort((a, b) => a.hall.localeCompare(b.hall, 'fr', { numeric: true }));
  // lots : réserves ouvertes et salons concernés
  const LO = {};
  R.forEach(r => { const k = r.lot || 'Sans lot', o = LO[k] || (LO[k] = { lot: k, total: 0, ouvertes: 0, secu: 0, salons: [] }); o.total++;
    if (resOuverte(r)) { o.ouvertes++; if (estSecu(r)) o.secu++; if (o.salons.indexOf(r.ev) < 0) o.salons.push(r.ev); } });
  const lots = Object.values(LO).sort((a, b) => b.ouvertes - a.ouvertes || b.total - a.total);
  const n = e => salons.filter(s => s.etat === e).length;
  const HS = R.filter(r => horsSalon(r.ev) && resOuverte(r));
  return { salons, halls, lots, hors: { ouvertes: HS.length, secu: HS.filter(estSecu).length, noms: [...new Set(HS.map(r => r.ev))] }, compte: { enCours: n('En cours') + n('Sortie à faire'), reserves: n('Réserves en cours'), clotures: n('Clôturé'), aVenir: n('À venir') }, devisLu: !!(ext && ext.devis) };
}

export function alertesEDL(D, ext, S, auj, maintenant) {
  const A = [], now = maintenantLoc(maintenant || Date.now()), hNow = hLoc(now);
  const E = (D.EDL || []).filter(x => x.date && x.statut !== 'Annulé');
  const planifie = x => !x.statut || x.statut === 'Planifié', nom = x => x.salon || 'salon non précisé', deTyp = x => ({ 'Entrée': 'd\'entrée ', 'Sortie': 'de sortie ', 'Intermédiaire': 'intermédiaire ' })[x.type] || '';
  const enRetard = new Set();
  // 1. EDL en cours : prévu, heure passée, toujours « Planifié »
  E.filter(planifie).forEach(x => { const q = quandEdl(x), h = hNow - hLoc(q); if (h < S.edlRetardH) return; enRetard.add(x.id);
    A.push({ id: 'edl-retard-' + x.id, dom: 'edl', niv: h >= 24 ? 3 : 2, cat: 'En cours', titre: 'EDL ' + deTyp(x) + 'non réalisé : ' + nom(x),
      detail: [x.halls, 'prévu le ' + dhFr(q), x.responsable ? 'fait par ' + x.responsable : 'personne désignée'].filter(Boolean).join(' · '),
      val: duree(h * 60) + ' de retard', go: ['edl', x.id], tri: h,
      preuve: Object.assign(preuveEdl(x), { regle: 'Statut toujours « Planifié » ' + S.edlRetardH + ' h après l\'heure prévue (critique au-delà de 24 h).' }) }); });
  // 2. EDL à confirmer dans les prochains jours
  E.filter(x => planifie(x) && x.confirmation !== 'Confirmé' && !enRetard.has(x.id) && x.date >= auj && ecartJ(x.date, auj) <= S.edlConfJours).forEach(x => { const j = ecartJ(x.date, auj);
    A.push({ id: 'edl-conf-' + x.id, dom: 'edl', niv: j === 0 ? 3 : 2, cat: 'En cours', titre: 'EDL ' + deTyp(x) + 'à confirmer : ' + nom(x),
      detail: [x.halls, 'le ' + dhFr(quandEdl(x)), x.coordinateur ? 'coordinateur ' + x.coordinateur : '', 'présence client : ' + (x.presenceClient || 'non renseignée')].filter(Boolean).join(' · '),
      val: j === 0 ? 'aujourd\'hui' : 'dans ' + pl(j, 'jour'), go: ['edl', x.id], tri: -j,
      preuve: Object.assign(preuveEdl(x), { regle: 'EDL « ' + (x.confirmation || 'non confirmé') + ' » à moins de ' + S.edlConfJours + ' jours.' }) }); });
  // 3. Enchaînement sortie / entrée sur un même hall
  E.filter(x => x.type === 'Sortie' && !edlFait(x.statut)).forEach(s => { const hs = hallsDe(s.halls);
    E.filter(e => e.type === 'Entrée' && nrm(e.salon) !== nrm(s.salon) && !memeSalon(e.salon, s.salon) && quandEdl(e) >= quandEdl(s) && hallsDe(e.halls).some(h => hs.indexOf(h) >= 0)).forEach(e => {
      const reste = hLoc(quandEdl(e)) - hNow; if (reste > S.edlEnchH || reste < -48) return;
      const communs = hallsDe(e.halls).filter(h => hs.indexOf(h) >= 0).join(', ');
      A.push({ id: 'edl-ench-' + s.id + '-' + e.id, dom: 'edl', niv: reste <= 0 ? 3 : 2, cat: 'Enchaînement', titre: communs + ' : sortie ' + nom(s) + ' pas faite avant l\'entrée ' + nom(e),
        detail: 'Sortie prévue le ' + dhFr(quandEdl(s)) + ' (' + (s.statut || 'Planifié') + '), entrée ' + nom(e) + ' le ' + dhFr(quandEdl(e)) + '. Dégradations non imputables si le hall change de main sans EDL de sortie.',
        val: reste <= 0 ? 'entrée passée' : 'entrée dans ' + duree(reste * 60), go: ['edl', s.id], tri: -reste,
        preuve: { src: 'Régie évènementielle › États des lieux', regle: 'Sortie non faite moins de ' + S.edlEnchH + ' h avant l\'entrée suivante sur le même hall.',
          champs: [...preuveEdl(s).champs.map(c => ['Sortie · ' + c[0], c[1]]), ...preuveEdl(e).champs.map(c => ['Entrée · ' + c[0], c[1]])], par: s.majPar || '' } }); }); });
  // 4. Réserves (appli Devis EDL)
  if (ext && ext.devis) {
    const syn = edlSynthese(D, ext, auj, maintenant), R = (ext.devis.reserves || []).filter(r => !resAbandon(r));
    // réserves sécurité ouvertes, regroupées par salon : critiques seulement là où il y a (ou va y avoir) du monde
    const occ = {}; syn.halls.forEach(h => { if (h.occupe) occ[h.hall] = h.occupe;
      else if (h.prochain && h.prochain.type === 'Entrée' && hLoc(h.prochain.quand) - hNow <= S.edlSecuH) occ[h.hall] = h.prochain.salon + ' (entrée ' + dhFr(h.prochain.quand) + ')'; });
    const memeHall = (a, b) => a === b || a.indexOf(b + '.') === 0 || b.indexOf(a + '.') === 0; // « Hall 4 » ↔ « Hall 4.1 »
    const hallsRes = t => (nrm(t).match(/hall\s*[1-7](?:\.[1-3])?(?![\d.])/g) || []).map(x => 'Hall ' + x.replace(/[^\d.]/g, '')); // « Salle 1 », « Porte N6 » ne sont pas des halls
    const occupant = r => { for (const h of hallsRes(r.emp || r.plan)) { const k = Object.keys(occ).find(o => memeHall(o, h)); if (k) return k + ' : ' + occ[k]; } return ''; };
    const G = {};
    R.filter(r => resOuverte(r) && estSecu(r)).forEach(r => { const o = /^corrig/.test(nrm(r.etat)) ? '' : occupant(r), niv = 2, k = (r.ev || 'Sans salon') + '|' + (o ? 'occ' : 'libre');
      const g = G[k] || (G[k] = { ev: r.ev || 'Sans salon', niv, L: [], occ: [] }); g.L.push(r); if (o && g.occ.indexOf(o) < 0) g.occ.push(o); });
    Object.values(G).forEach(g => { const n = g.L.length, un = n === 1 ? g.L[0] : null, quoi = {}; g.L.forEach(r => { const k = court(r.int, 30); quoi[k] = (quoi[k] || 0) + 1; });
      A.push({ id: 'edl-secu-' + nrm(g.ev) + '-' + (g.occ.length ? 'occ' : 'libre'), dom: 'edl', niv: g.niv, cat: 'Réserve sécurité',
        titre: (un ? 'Réserve sécurité ouverte : ' + court(un.int, 60) : pl(n, 'réserve') + ' sécurité ouvertes') + (g.occ.length ? ' · hall occupé' : '') + ' — ' + g.ev,
        detail: g.occ.length ? 'Public ou salon dans le hall : ' + g.occ.join(' ; ') + (un ? '' : ' · ' + lotsTxt(quoi))
          : (un ? [un.lot, un.emp || un.plan, 'créée le ' + dFr(dateRes(un.cre)), 'état « ' + (un.etat || '?') + ' »'].filter(Boolean).join(' · ') : lotsTxt(quoi)) + ' · aucun salon dans ces halls d\'ici ' + S.edlSecuH + ' h (ou correction faite à valider)',
        val: g.occ.length ? 'à lever avant ouverture' : 'à lever', go: ['devis', g.ev], tri: n,
        preuve: Object.assign(preuveRes(g.L, g.ev), { regle: 'Réserve ouverte qui touche un équipement de sécurité ou l\'évacuation. À surveiller (jamais critique) ; signalée « hall occupé » quand un salon est en place ou entre dans moins de ' + S.edlSecuH + ' h.' }) }); });
    // par salon / par lot : réserves sans devis envoyé après la sortie
    syn.salons.filter(s => s.ouvertes && !s.envoye).forEach(s => {
      const ref = s.sortie && edlFait(s.sortie.statut) ? s.sortie.date : s.d1; if (!ref) return; const j = ecartJ(auj, ref); if (j < S.edlDevisJours) return;
      const L = R.filter(r => s.noms.some(n => nrm(n) === nrm(r.ev)) && resOuverte(r));
      A.push({ id: 'edl-devis-' + nrm(s.salon), dom: 'edl', niv: 2, cat: 'Par lot', titre: 'Réserves sans devis envoyé : ' + s.salon,
        detail: pl(s.ouvertes, 'réserve') + ' ouverte' + (s.ouvertes > 1 ? 's' : '') + ' · par lot : ' + lotsTxt(s.lots) + (s.devis ? ' · devis ' + s.devis : ' · aucun devis'),
        val: 'J+' + j + ' après la sortie', go: ['devis', s.salon], tri: j, clot: j >= S.edlClotJours,
        preuve: Object.assign(preuveRes(L, s.salon), { regle: 'Réserves ouvertes et devis non envoyé ' + S.edlDevisJours + ' jours après la sortie (à surveiller : retard administratif, pas un danger).' }) }); });
    // EDL « Fait avec réserves » sans aucune réserve dans l'appli Devis
    syn.salons.filter(s => s.sortie && s.sortie.statut === 'Fait avec réserves' && !s.reserves && ecartJ(auj, s.sortie.date) >= 2).forEach(s => A.push({ id: 'edl-import-' + s.sortie.id, dom: 'edl', niv: 1,
      cat: 'Par salon', titre: 'Sortie « avec réserves » sans réserve importée : ' + s.salon, detail: 'Aucune réserve de ce salon dans l\'appli Devis EDL : import BatiScript à faire ou nom du salon différent.',
      val: 'J+' + ecartJ(auj, s.sortie.date), go: ['edl', s.sortie.id], tri: 0, preuve: Object.assign(preuveEdl(s.sortie), { regle: 'Sortie « Fait avec réserves » et aucune réserve du salon dans Devis EDL après 2 jours.' }) }));
    // par hall : même lot qui revient
    syn.halls.forEach(h => Object.keys(h.lots).forEach(k => { const n = h.lots[k]; if (n < S.edlRecur || k === 'Sans lot') return;
      const L = R.filter(r => (r.lot || 'Sans lot') === k && hallsDe(r.emp || r.plan).indexOf(h.hall) >= 0);
      A.push({ id: 'edl-recur-' + nrm(h.hall + k), dom: 'edl', niv: 1, cat: 'Par hall', titre: h.hall + ' : réserves « ' + k + ' » à répétition',
        detail: pl(n, 'réserve') + ' de ce lot en 6 mois : point à traiter en travaux ou en CAPEX plutôt que salon par salon.', val: n + ' en 6 mois', go: ['tab', 'Devis'], tri: n,
        preuve: Object.assign(preuveRes(L), { regle: 'Au moins ' + S.edlRecur + ' réserves du même lot sur le même hall en 6 mois.' }) }); }));
  }
  return A;
}

/* ================== Tout ensemble ================== */
export function calculer({ D, ext, regl, auj, maintenant, moi, manquesPav }) {
  const S = seuils(regl);
  const A = [...alertesExternes(ext, S, auj, maintenant, D), ...alertesBudget(D, S, auj, moi), ...alertesSurete(D, S, auj, moi), ...alertesEDL(D, ext, S, auj, maintenant), ...alertesExploitInternes(D, S, auj, manquesPav), ...alertesReserves(D, S, auj)];
  const od = DOMAINES.map(d => d.id);
  const cmp = (a, b) => typeof a === 'string' || typeof b === 'string' ? String(b).localeCompare(String(a)) : (b || 0) - (a || 0);
  A.sort((a, b) => b.niv - a.niv || od.indexOf(a.dom) - od.indexOf(b.dom) || cmp(a.tri, b.tri));
  return A;
}
export function compter(A) {
  const c = {}; DOMAINES.forEach(d => { c[d.id] = { 3: 0, 2: 0, 1: 0, n: 0 }; });
  A.forEach(a => { c[a.dom][a.niv]++; c[a.dom].n++; });
  return c;
}
// Qui voit le tableau de bord : les personnes choisies dans les réglages ; tant que rien n'est choisi, les responsables
export function aAcces(regl, moi, role) {
  const L = liste(regl && regl.acces);
  return !!moi && (L.length ? L.includes(moi) : role === 'Responsable');
}
