/* Supervision Eurexpo : calcule l'état des indicateurs du cahier des charges (supervision-indicateurs.js).
 * Module pur (aucun accès à l'écran ni à Firebase) : testable avec Node.
 *
 * État d'un indicateur :
 *   rouge  : au moins un point critique remonté
 *   orange : au moins un point à surveiller
 *   vert   : source reliée, contrôlée, rien à signaler (le bouton Vérifier montre ce qui a été contrôlé)
 *   gris   : non vérifiable (source pas reliée, données non lues, ou seuls des signalements indirects)
 * Règle du cahier des charges : un point sans preuve ne passe jamais au vert. */
import { INDICATEURS, MODULES } from './supervision-indicateurs.js';
import { calculer, seuils, edlSynthese, rapResActives, rapResOuverte, rapResCommission } from './alertes.js';

export { INDICATEURS, MODULES };
const nrm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const ecartJ = (a, b) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 864e5);
const dFr = s => s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '';

/* ---------- Rattacher chaque alerte de l'appli à un indicateur du cahier des charges ---------- */
const MOTS_TECH = [ // tickets et demandes de travaux : l'ordre compte (du plus précis au plus large)
  [/ascenseur|monte[- ]?charge|elevateur|personne bloquee/, 10],
  [/groupe electrogene|\bge\b|tgbt|inverseur de source/, 11],
  [/sprinkl|motopompe|poste de controle sprink|reserve d.eau incendie/, 5],
  [/desenfum|exutoire|tourelle|ventilateur de fumee/, 6],
  [/\bdas\b|clapet|porte coupe[- ]?feu|ventouse|rideau coupe/, 4],
  [/zone (de detection )?(hs|hors service)|mise hors service|isolement de zone|zone isolee/, 3],
  [/derangement|defaut (ssi|cmsi|ecs)|(ssi|cmsi|ecs) en defaut|alimentation ssi|batterie ssi/, 2],
  [/alarme feu|alarme incendie|declenchement|detecteur|detection incendie|\bssi\b|cmsi|\becs\b|fumee/, 1],
  [/issue de secours|porte de secours|anti[- ]?panique|degagement|sortie de secours/, 7],
  [/camera|video|lecteur de badge|controle d.acces|interphon|\bpti\b/, 28]
];
const MOTS_VEILLE = [ // bulletins de veille et mémos : l'ordre compte
  [/greve|tcl|sncf|transport|navette|\bt5\b|\bbus\b|metro|tram/, 43],
  [/match|concert|stade|arena|groupama|ldlc|festival|fete des lumieres|grand evenement/, 42],
  [/manifest|arrete prefect|rassemblement|cortege/, 44],
  [/vigipirate|posture|dipn|menace|attentat|sgdsn|drone|synthese veille/, 46],
  [/voirie|coupure|enedis|fermeture (d.un |de la |du )?(axe|route|rocade|bretelle)/, 45],
  [/meteo|vent|rafale|orage|neige|canicule|vigilance (jaune|orange|rouge)/, 14]
];
const parMots = (txt, T) => { const t = nrm(txt); const m = T.find(([re]) => re.test(t)); return m ? m[1] : null; };

export function indicateurDe(a) {
  const id = a.id || '', txt = [a.titre, a.detail, a.cat].join(' ');
  if (/^bt-[^-]+-fin-/.test(id)) return 34;
  if (/^(bl|bt)-/.test(id)) return 32;
  if (/^pj-/.test(id)) return 33;
  if (/^cs-.*-ecart$/.test(id)) return /gaz/.test(nrm(txt)) && !/elec/.test(nrm(a.titre)) ? 56 : 15;
  if (/^cs-/.test(id)) return 20;
  if (/^pv43-/.test(id)) return 15;
  if (/^eau-/.test(id)) return 18;
  if (/^cp-/.test(id)) return a.dom === 'eau' ? 18 : /gaz/.test(nrm(txt)) ? 56 : 19;
  if (/^(tk|dt)-/.test(id)) return parMots(txt, MOTS_TECH);
  if (/^mm-/.test(id)) { const n = parMots(txt, MOTS_VEILLE); return n || (a.cat === 'Veille sûreté' ? 47 : null); }
  if (/^ta-/.test(id)) { const t = nrm(txt); return /observation|lever|levee|prescription|non[- ]conformite|reserve du bureau/.test(t) ? 50 : /verification|controle periodique|bureau de controle|apave|socotec|veritas|dekra|qualiconsult|rapport de controle/.test(t) ? 49 : null; }
  if (/^desp-/.test(id)) return 49;
  if (/^rs-/.test(id)) return { cs: 51, obs: 50, ech: 63, echr: 63, act: 64, arb: 65, dev: 66, taux: 67 }[id.split('-')[1]] || 50;
  if (/^edl-(retard|conf)-/.test(id)) return 57;
  if (/^edl-ench-/.test(id)) return 60;
  if (/^edl-secu-/.test(id)) return 58;
  if (/^edl-devis-/.test(id)) return a.clot ? 59 : 58;
  if (/^edl-import-/.test(id)) return 62;
  if (/^edl-recur-/.test(id)) return 61;
  return null; // hors cahier des charges : affiché à part, jamais perdu
}

/* ---------- Contrôles propres à la supervision (en plus des alertes de l'appli) ---------- */
// env (fourni par l'écran) : { salons: [{nom, halls[], ph, debut, fin, pub, trav[]}], syntheseLe, bulletins }
function coactivite(env, auj) {
  const A = [], S = (env.salons || []).filter(s => s.ph && s.ph !== 'À venir' && s.ph !== 'Terminé');
  S.forEach(s => (s.trav || []).forEach(c => A.push({ id: 'sup-coact-' + nrm(s.nom) + '-' + (c.id || nrm(c.titre)), dom: 'sup', niv: 2, cat: 'Coactivité travaux',
    titre: 'Travaux pendant ' + s.nom + ' : ' + (c.titre || 'chantier'), detail: [s.ph, s.halls.join(', '), c.entreprise, 'du ' + dFr(c.dateDebut) + ' au ' + dFr(c.dateFin || c.dateDebut)].filter(Boolean).join(' · '),
    val: s.ph === 'Ouvert au public' ? 'public présent' : s.ph, go: ['chantier', c.id],
    preuve: { src: 'Veille sûreté › Salons sur le parc + Travaux', regle: 'Chantier actif sur un hall du salon pendant sa présence sur site (à surveiller, renforcé pendant l\'ouverture au public).',
      champs: [['Salon', s.nom], ['Phase', s.ph], ['Halls du salon', s.halls.join(', ')], ['Chantier', c.titre], ['Espaces du chantier', [].concat(c.espace || []).join(', ')], ['Entreprise', c.entreprise], ['Dates', dFr(c.dateDebut) + ' → ' + dFr(c.dateFin || c.dateDebut)], ['Statut', c.statut]].filter(x => x[1]) } })));
  // deux salons dans un même hall, l'un ouvert au public, l'autre en montage ou démontage
  S.filter(s => s.ph === 'Ouvert au public').forEach(o => S.filter(m => m !== o && /Montage|Démontage|Sur site/.test(m.ph)).forEach(m => {
    const h = o.halls.filter(x => m.halls.includes(x)); if (!h.length) return;
    A.push({ id: 'sup-coact2-' + nrm(o.nom + m.nom), dom: 'sup', niv: 2, cat: 'Coactivité salons', titre: h.join(', ') + ' : ' + m.nom + ' (' + m.ph.toLowerCase() + ') pendant l\'ouverture de ' + o.nom,
      detail: 'Montage ou démontage dans un hall ouvert au public : plan de prévention et séparation des flux à vérifier.', val: 'public présent', go: ['tab', 'Surete'],
      preuve: { src: 'Veille sûreté › Salons sur le parc', regle: 'Montage ou démontage dans un hall où un autre salon est ouvert au public.', champs: [['Salon ouvert', o.nom + ' · ' + o.halls.join(', ')], ['Salon en ' + m.ph.toLowerCase(), m.nom + ' · ' + m.halls.join(', ')]] } }); }));
  return A;
}

/* ---------- Supervision complète ---------- */
export function superviser({ D, ext, regl, auj, maintenant, moi, manquesPav, env = {} }) {
  const S = seuils(regl), A = calculer({ D, ext, regl, auj, maintenant, moi, manquesPav }).concat(coactivite(env, auj));
  const errs = (ext && ext.errs) || {}, lu = ext && ext.at ? ext.at : null;
  const syn = edlSynthese(D, ext, auj, maintenant);
  const veilleJ = env.syntheseLe ? ecartJ(auj, String(env.syntheseLe).slice(0, 10)) : null, veilleOk = veilleJ !== null && veilleJ <= (S.veilleJours || 3);
  const par = {}, horsGrille = [];
  A.forEach(a => { if (/^err-/.test(a.id)) return; const n = /^sup-coact/.test(a.id) ? 39 : indicateurDe(a); if (n) (par[n] = par[n] || []).push(a); else horsGrille.push(a); });
  // veille pas à jour : remonte sur Vigipirate / DIPN
  if (env.bulletins !== undefined && !veilleOk) (par[46] = par[46] || []).push({ id: 'sup-veille-' + auj, dom: 'sup', niv: 2, cat: 'Veille', titre: veilleJ === null ? 'Aucune synthèse de veille' : 'Synthèse de veille pas à jour',
    detail: veilleJ === null ? 'Pas de bulletin « Synthèse veille » dans Veille sûreté.' : 'Dernière synthèse le ' + dFr(env.syntheseLe) + ', il y a ' + veilleJ + ' jours.', val: veilleJ === null ? '' : 'J+' + veilleJ, go: ['tab', 'Surete'],
    preuve: { src: 'Veille sûreté › bulletins', regle: 'Une synthèse de veille au moins tous les ' + (S.veilleJours || 3) + ' jours.', champs: [['Dernière synthèse', env.syntheseLe ? dFr(env.syntheseLe) : 'aucune']] } });

  const nb = L => L.length, pl = (n, m) => n + ' ' + m + (n > 1 ? 's' : '');
  const auJour = (env.salons || []).filter(s => s.ph && s.ph !== 'À venir' && s.ph !== 'Terminé');
  // ce qui a été contrôlé quand tout est vert : la preuve du vert
  const CTRL = {
    15: () => ['Consommations des halls (appli Conso)', 'Index et écarts des salons'],
    18: () => ['Relevés de compteurs (appli Compteurs)', 'Bilan eau du mois et relevés à vérifier'],
    20: () => ['Consommations des halls (appli Conso)', 'Index de début et de fin de salon'],
    32: () => ['Budget', pl(nb(D.BudgetLignes || []), 'ligne budgétaire') + ' contrôlée' + (nb(D.BudgetLignes || []) > 1 ? 's' : '')],
    33: () => ['Suivi projets', pl(nb(D.Projets || []), 'projet') + ' contrôlé' + (nb(D.Projets || []) > 1 ? 's' : '')],
    34: () => ['Budget', 'Enveloppes Entretien et Contrat, fin d\'exercice'],
    36: () => ['Veille sûreté › Salons sur le parc', auJour.length ? auJour.map(s => s.nom + ' (' + s.ph.toLowerCase() + ')').join(', ') : 'aucun salon sur le parc aujourd\'hui'],
    39: () => ['Veille sûreté › Salons sur le parc + Travaux', pl(auJour.length, 'salon') + ' sur le parc croisé' + (auJour.length > 1 ? 's' : '') + ' avec ' + pl(nb((D.Chantiers || []).filter(c => !['Annulé', 'Terminé'].includes(c.statut))), 'chantier') + ' actif' + (nb((D.Chantiers || []).filter(c => !['Annulé', 'Terminé'].includes(c.statut))) > 1 ? 's' : '')],
    veille: () => ['Veille sûreté', 'Synthèse du ' + dFr(env.syntheseLe) + ', ' + pl(nb(env.bulletins || []), 'bulletin') + ' en cours'],
    57: () => { const k = nb((D.EDL || []).filter(x => x.statut !== 'Annulé')); return ['Régie évènementielle › États des lieux', k + (k > 1 ? ' fiches EDL examinées' : ' fiche EDL examinée') + ' · ' + syn.compte.enCours + ' salon(s) en cours']; },
    58: () => ['Devis EDL (réserves BatiScript)', syn.lots.reduce((t, l) => t + l.ouvertes, 0) + ' réserve(s) ouverte(s) sur ' + syn.lots.reduce((t, l) => t + l.total, 0)],
    59: () => ['Régie + Devis EDL', syn.compte.clotures + ' salon(s) clôturé(s), ' + syn.compte.reserves + ' avec réserves en cours'],
    60: () => ['Régie évènementielle › États des lieux', 'Sorties et entrées croisées par hall'],
    61: () => ['Régie + Devis EDL', syn.halls.filter(h => h.occupe).length + ' hall(s) occupé(s) sur ' + syn.halls.length + ' suivis'],
    62: () => ['Régie + Devis EDL', pl(syn.salons.length, 'salon') + ' suivi' + (syn.salons.length > 1 ? 's' : '')]
  };
  // Conformité › Réserves des rapports
  const RS = rapResActives(D), RSo = RS.filter(rapResOuverte), RScs = RS.filter(rapResCommission), nRap = L => new Set(L.map(r => [r.organisme, r.numRapport, r.dateRapport, r.domaine].join('|'))).size;
  const rsVide = m => env.resErr ? 'Réserves des rapports non lues (' + String(env.resErr).slice(0, 100) + ') :' : !RS.length && m;
  const rsCtl = (L, mot) => ['Gestion conformité › Réserves des rapports', pl(L.length, mot) + ' examinée' + (L.length > 1 ? 's' : '') + ' sur ' + pl(nRap(RS), 'rapport')];
  Object.assign(CTRL, {
    50: () => rsCtl(RSo.filter(r => !rapResCommission(r)), 'réserve ouverte'),
    51: () => ['Gestion conformité › Réserves des rapports', pl(RScs.filter(rapResOuverte).length, 'prescription') + ' non levée(s) sur ' + RScs.length + ' (commission de sécurité)'],
    63: () => rsCtl(RSo.filter(r => r.echeance), 'échéance'),
    64: () => rsCtl(RSo, 'réserve ouverte'),
    65: () => ['Gestion conformité › Réserves des rapports', 'aucune réserve « À arbitrer » sur ' + pl(RSo.length, 'ouverte')],
    66: () => ['Gestion conformité › Réserves des rapports › Devis', (D.ResDevis || []).length + ' devis contrôlé' + ((D.ResDevis || []).length > 1 ? 's' : '')],
    67: () => { const lv = RS.filter(r => r.statut === 'Levée').length, t = RS.filter(r => r.statut !== 'Sans suite').length; return ['Gestion conformité › Réserves des rapports', pl(nRap(RS), 'rapport') + ' · ' + (t ? Math.round(lv / t * 100) : 0) + ' % de réserves levées (' + lv + '/' + t + ')']; }
  });
  const VEILLE = [42, 43, 44, 45, 46, 47];
  const DATA_EXT = { conso: () => ext && ext.salons !== undefined, cpt: () => ext && (ext.eau !== undefined || ext.ctrl !== undefined), tickets: () => ext && ext.tickets !== undefined, devis: () => ext && ext.devis !== undefined };
  const VIDE = { 32: () => !nb(D.BudgetLignes || []) && 'Aucune ligne budgétaire saisie dans Budget.', 34: () => !nb(D.BudgetLignes || []) && 'Aucune ligne budgétaire saisie dans Budget.',
    33: () => !nb(D.Projets || []) && 'Aucun projet saisi dans Suivi projets.',
    50: () => rsVide('Aucune réserve dans Gestion conformité › Réserves des rapports (importe les rapports de vérification).'),
    51: () => rsVide('') || (!RScs.length && 'Aucun rapport « Commission de sécurité » dans Gestion conformité › Réserves des rapports (saisis les prescriptions du dernier PV).'),
    63: () => rsVide('Aucune réserve importée.') || (!RSo.some(r => r.echeance) && 'Aucune échéance de levée renseignée sur les réserves ouvertes : à saisir pour suivre ce point.'), 64: () => rsVide('Aucune réserve importée.'), 65: () => rsVide('Aucune réserve importée.'), 67: () => rsVide('Aucune réserve importée.'),
    66: () => rsVide('') || (!nb(D.ResDevis || []) && 'Aucun devis de levée saisi.'), 57: () => !nb(D.EDL || []) && 'Aucune fiche EDL dans la Régie.', 60: () => !nb(D.EDL || []) && 'Aucune fiche EDL dans la Régie.' };

  const indicateurs = INDICATEURS.map(d => {
    const L = (par[d.n] || []).sort((a, b) => b.niv - a.niv), niv = L.reduce((m, a) => Math.max(m, a.niv), 0);
    const err = d.ext && errs[d.ext], nonLu = d.ext && !ext;
    let etat, raison = '', controle = null;
    const ctl = CTRL[VEILLE.includes(d.n) ? 'veille' : d.n];
    if (niv >= 3) etat = 'rouge'; else if (niv === 2) etat = 'orange';
    else if (err) { etat = 'gris'; raison = 'Données non lues (' + String(err).slice(0, 120) + ') : impossible de dire que tout va bien.'; }
    else if (nonLu || (d.ext && DATA_EXT[d.ext] && !DATA_EXT[d.ext]())) { etat = 'gris'; raison = 'Données de l\'autre appli pas encore lues : touche « Actualiser ».'; }
    else if (VIDE[d.n] && VIDE[d.n]()) { etat = 'gris'; raison = VIDE[d.n]() + ' Rien à contrôler, donc rien à prouver.'; }
    else if (d.lien === 'direct' && VEILLE.includes(d.n) && !veilleOk) { etat = 'gris'; raison = 'Veille pas à jour : pas de synthèse récente, rien ne prouve qu\'il n\'y a rien.'; }
    else if (d.lien === 'direct') { etat = 'vert'; }
    else if (d.lien === 'indirect') { etat = 'gris'; raison = 'Aucun signalement dans l\'appli, mais la source primaire (' + d.source + ') n\'est pas reliée : pas de preuve que tout va bien.'; }
    else { etat = 'gris'; raison = 'Source à brancher : ' + d.source + '.'; }
    if (ctl && (etat === 'vert' || etat === 'rouge' || etat === 'orange') && d.lien === 'direct') { const [src, examine] = ctl(); controle = { src, examine, lu: d.ext ? lu : 'en direct' }; }
    const valeur = etat === 'vert' ? (controle ? controle.examine : 'rien à signaler') : etat === 'gris' ? (d.lien === 'aucune' ? 'à brancher' : 'non vérifiable')
      : [L.filter(a => a.niv >= 3).length, L.filter(a => a.niv === 2).length].map((k, j) => k ? k + (j ? ' à surveiller' : ' critique' + (k > 1 ? 's' : '')) : '').filter(Boolean).join(' · ');
    return { ...d, etat, niv, alertes: L, raison, controle, valeur };
  });

  const compte = {}; MODULES.forEach(m => { compte[m.id] = { rouge: 0, orange: 0, vert: 0, gris: 0, n: 0, penalRouge: 0 }; });
  indicateurs.forEach(i => { const c = compte[i.mod]; c[i.etat]++; c.n++; if (i.penal && i.etat === 'rouge') c.penalRouge++; });
  const total = { rouge: 0, orange: 0, vert: 0, gris: 0, n: indicateurs.length };
  indicateurs.forEach(i => total[i.etat]++);
  return { indicateurs, horsGrille, compte, total, edl: syn, errs };
}
