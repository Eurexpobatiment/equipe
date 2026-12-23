/* Appli Équipe – Eurexpo · couche Firebase (connexion, données en direct, enregistrements)
 * Plus aucun script Google depuis déc. 2026 : les mails d'attribution et l'agenda GL events passent par la
 * fonction Firebase « equipe-api » (functions/equipe-api).
 */
const V = '10.14.1';
const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
const A = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`);
const F = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
// Storage : devis déposés dans les benchmarks (chargé à part : l'appli démarre même s'il manque)
const S = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-storage.js`).catch(() => null);
/* App Check (Fraud Defense / reCAPTCHA Enterprise) : prouve à Firebase que les requêtes viennent bien de nos pages.
   Sans réseau ou si le module ne se charge pas, l'appli continue normalement. */
const AC_SITE = '6Le3lBguAAAAAGb774RgCJp5Gd_jfG38Tks9out3';
const AC = await Promise.race([import(`https://www.gstatic.com/firebasejs/${V}/firebase-app-check.js`), new Promise(r => setTimeout(() => r(null), 4000))]).catch(() => null);
let acInst = null;
function appCheck(app) { if (!AC) return; try { acInst = AC.initializeAppCheck(app, { provider: new AC.ReCaptchaEnterpriseProvider(AC_SITE), isTokenAutoRefreshEnabled: true }); } catch (e) { console.warn('App Check :', e); } }
// Jeton App Check transmis à la fonction Firebase equipe-api
async function acJeton() {
  if (!acInst) return '';
  try { const r = await Promise.race([AC.getToken(acInst, false), new Promise(ok => setTimeout(() => ok(null), 4000))]); return (r && r.token) || ''; } catch (e) { return ''; }
}
import { SCHEMA, prepare, summary_, nouveauxAttribues, normaliserReprise, list_, estPerso_, accesProjet_, checkNacelle_, now_, newId, money_, HORS_SHEET } from './logic.js?v=31';

let app, auth, db, st, CFG;
let me = '', meEmail = '', meAcc = null;
const unsub = [];

export function init(cfg) {
  CFG = cfg;
  app = initializeApp(cfg.firebase);
  appCheck(app);
  // Connexion partagée entre toutes les applis eurexpobatiment.github.io : même rangement partout (sinon elles se « volent » la session)
  try { auth = A.initializeAuth(app, { persistence: [A.browserLocalPersistence, A.indexedDBLocalPersistence] }); } catch (e) { auth = A.getAuth(app); }
  try {
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch (e) { db = F.getFirestore(app); } // navigation privée : pas de copie locale
  try { if (S) st = S.getStorage(app); } catch (e) { st = null; }
}

/* ---------- Connexion ---------- */

const MSG = {
  'auth/invalid-email': 'Adresse e-mail invalide',
  'auth/invalid-credential': 'E-mail ou mot de passe incorrect',
  'auth/wrong-password': 'E-mail ou mot de passe incorrect',
  'auth/user-not-found': 'Aucun compte avec cette adresse : utilise « Première connexion »',
  'auth/email-already-in-use': 'Un compte existe déjà avec cette adresse : connecte-toi (ou « Mot de passe oublié »)',
  'auth/weak-password': 'Mot de passe trop court (6 caractères minimum)',
  'auth/too-many-requests': 'Trop d\'essais : patiente quelques minutes',
  'auth/network-request-failed': 'Pas de connexion internet',
  'permission-denied': 'Accès refusé (ton compte n\'a pas les droits pour cette action)',
  'unavailable': 'Serveur injoignable (pas de connexion ?)',
  'storage/unauthorized': 'Accès refusé au fichier (règles Storage à mettre à jour ?)',
  'storage/retry-limit-exceeded': 'Envoi du fichier interrompu (connexion ?)',
  'storage/quota-exceeded': 'Espace de stockage plein',
  'storage/object-not-found': 'Fichier introuvable (supprimé ?)'
};
export const errMsg = e => MSG[e && e.code] || (e && e.message) || String(e);
const wrap = p => p.catch(e => { throw new Error(errMsg(e)); });

export const login = (email, pw) => wrap(A.signInWithEmailAndPassword(auth, email.trim(), pw));
export async function signup(email, pw) {
  const c = await wrap(A.createUserWithEmailAndPassword(auth, email.trim(), pw));
  await wrap(A.sendEmailVerification(c.user, { url: location.href.split('#')[0] }));
}
export const resetPw = email => wrap(A.sendPasswordResetEmail(auth, email.trim(), { url: location.href.split('#')[0] }));
export const resendVerif = () => wrap(A.sendEmailVerification(auth.currentUser, { url: location.href.split('#')[0] }));
export async function logout() { stop(); me = ''; meAcc = null; await A.signOut(auth); }
export const whoami = () => ({ nom: me, email: meEmail, role: meAcc ? meAcc.role : '' });

/* cb({etat, email, nom, role})
 * etat : 'deconnecte' | 'non-verifie' | 'sans-acces' | 'ok' */
export function onAuth(cb) {
  let accUnsub = null, finPrec = null;
  A.onAuthStateChanged(auth, async u => {
    if (accUnsub) { accUnsub(); accUnsub = null; }
    if (finPrec) { finPrec(); finPrec = null; }
    if (!u || u.isAnonymous) { meEmail = ''; me = ''; meAcc = null; return cb({ etat: 'deconnecte' }); } // anonyme = session des applis de saisie (compteurs, températures…)
    meEmail = String(u.email || '').toLowerCase();
    if (!u.emailVerified) {
      await u.reload().catch(() => {});
      if (!auth.currentUser.emailVerified) return cb({ etat: 'non-verifie', email: meEmail });
    }
    // le jeton de connexion doit porter « e-mail vérifié » (il peut dater d'avant la vérification)
    try { const r = await u.getIdTokenResult(); if (r.claims.email_verified !== true) await u.getIdToken(true); } catch (e) {}
    let essai = 0, timer = 0, dejaOk = false;
    const relance = () => { clearTimeout(timer); timer = 0; if (auth.currentUser === u && !accUnsub) ecoute(); };
    // Retour sur l'onglet : on relance tout de suite l'écoute si elle était tombée
    const surVisible = () => { if (!document.hidden && auth.currentUser === u && !accUnsub) { essai = 0; relance(); } };
    document.addEventListener('visibilitychange', surVisible);
    const finVisible = () => { clearTimeout(timer); document.removeEventListener('visibilitychange', surVisible); };
    finPrec = finVisible;
    const ecoute = () => {
      accUnsub = F.onSnapshot(F.doc(db, 'Acces', meEmail), { includeMetadataChanges: true }, s => {
        const a = s.exists() ? s.data() : null;
        // Fiche absente du cache local : on attend la réponse du serveur avant de conclure
        if (!a && s.metadata.fromCache) return;
        essai = 0;
        const ok = a && a.actif !== 'non';
        const chg = !!ok !== !!(meAcc && meAcc.actif !== 'non') || (a && a.nom) !== me;
        meAcc = a; me = ok ? a.nom : '';
        if (ok) { if (chg || !dejaOk) { dejaOk = true; cb({ etat: 'ok', email: meEmail, nom: me, role: a.role }); } }
        else { dejaOk = false; cb({ etat: 'sans-acces', email: meEmail }); }
      }, async e => {
        accUnsub = null;
        if (auth.currentUser !== u) return finVisible();
        // Refus passager (jeton de connexion ou App Check expiré pendant que l'onglet était en arrière-plan, réseau…) :
        // on renouvelle les jetons et on réessaie, sans sortir l'utilisateur de l'appli
        essai++;
        if (e.code === 'permission-denied' || e.code === 'unauthenticated') {
          await u.getIdToken(true).catch(() => {});
          if (acInst) await AC.getToken(acInst, true).catch(() => {});
        }
        if (!dejaOk && essai > 5) { cb({ etat: 'sans-acces', email: meEmail, err: errMsg(e) }); }
        timer = setTimeout(relance, Math.min(30000, 800 * 2 ** Math.min(essai, 6)));
      });
    };
    ecoute();
  });
}

/* ---------- Données en direct ---------- */

// Collections visibles par leur propriétaire et les membres avec qui il les partage
const PARTAGES = ['Projets', 'ProjetMvts', 'Benchmarks', 'BenchOffres'];

let gen = 0; // change à chaque arrêt : les nouveaux essais en attente sont alors abandonnés
export function stop() { gen++; while (unsub.length) { try { unsub.pop()(); } catch (e) {} } }

// D : objet des listes de l'appli · onChange(premierChargementTerminé) · onErr(message)
export function start(D, onChange, onErr) {
  stop();
  const parts = {}; let pending = 0, done = false;
  const merge = (name) => {
    let L = []; Object.keys(parts).filter(k => k.split('|')[0] === name).forEach(k => L.push(...parts[k]));
    // Projets : mes projets + ceux partagés avec moi (deux requêtes qui peuvent se recouper)
    if (PARTAGES.indexOf(name) >= 0) { const vu = new Set(); L = L.filter(x => !vu.has(x.id) && vu.add(x.id)); }
    // Documents : l'index des dossiers Teams est rangé dans la même collection (fiches à part)
    // (le planning EBMS y est rangé aussi : kind « index » + ebms « oui », à part de l'index Teams)
    // (les évènements supprimés du Planning EBMS et de l'Agenda Eurexpo aussi : kind « index » + ebms « masque »)
    if (name === 'Documents') { D.Ebms = L.filter(x => x.kind === 'index' && x.ebms === 'oui'); D.Masques = L.filter(x => x.kind === 'index' && x.ebms === 'masque'); D.DocsIndex = L.filter(x => x.kind === 'index' && x.ebms !== 'oui' && x.ebms !== 'masque'); D[name] = L.filter(x => x.kind !== 'index'); }
    // Nacelle : sa position posée à la main sur le plan est rangée dans la même collection (document « position », à part des réservations)
    else if (name === 'Nacelle') { D.NacellePos = L.filter(x => x.kind === 'position'); D[name] = L.filter(x => x.kind !== 'position'); }
    // Clefs : les cylindres posés sur le plan des clefs sont rangés dans la même collection (documents kind « plan », à part de l'inventaire)
    else if (name === 'Clefs') { D.ClefsPlan = L.filter(x => x.kind === 'plan'); D[name] = L.filter(x => x.kind !== 'plan'); }
    else D[name] = L;
  };
  const sub = (name, q) => {
    const key = name + '|' + (pending++);
    let first = true, essais = 0;
    const g = gen;
    const go = () => unsub.push(F.onSnapshot(q, { includeMetadataChanges: false }, s => {
      essais = 0;
      parts[key] = s.docs.map(d => Object.assign({}, d.data(), { id: d.id }));
      if (name === 'Documents') globalThis.DOCS_ERR = '';
      if (name === 'Projets') globalThis.PROJ_ERR = '';
      if (name === 'Benchmarks') globalThis.BENCH_ERR = '';
      if (name === 'Desp') globalThis.DESP_ERR = '';
      if (name === 'Controles') globalThis.CTRL_ERR = '';
      if (name === 'Reserves' || name === 'ResDevis') globalThis.RES_ERR = '';
      if (name === 'Registre') globalThis.REG_ERR = '';
      merge(name);
      if (first) { first = false; pending--; }
      if (!done && pending === 0) done = true;
      if (done) onChange(true, s.metadata.fromCache);
    }, e => {
      // refus passager (accès en cours d'ouverture, jeton expiré pendant que l'onglet était en arrière-plan) : on réessaie sans fin, de plus en plus espacé
      essais++;
      if (e.code === 'permission-denied' || e.code === 'unauthenticated') { const u = auth.currentUser; if (u) u.getIdToken(true).catch(() => {}); if (acInst) AC.getToken(acInst, true).catch(() => {}); }
      if (auth.currentUser && !auth.currentUser.isAnonymous) setTimeout(() => { if (g === gen && auth.currentUser) go(); }, Math.min(30000, 1500 * essais));
      if (essais < 3 || !first) return; // l'erreur n'est signalée qu'au premier chargement, après 3 essais
      // Documents : nouvelle collection, les règles Firebase peuvent ne pas être encore publiées → on le signale dans l'onglet seulement
      // Bureaux de contrôle : nouvelle collection, signalé dans le Planning global seulement
      if (name === 'Registre') { globalThis.REG_ERR = errMsg(e); if (first) { first = false; pending--; } if (!done && pending === 0) { done = true; onChange(true, true); } return; }
      if (name === 'Reserves' || name === 'ResDevis') { globalThis.RES_ERR = errMsg(e); if (first) { first = false; pending--; } if (!done && pending === 0) { done = true; onChange(true, true); } return; }
      if (name === 'Controles') { globalThis.CTRL_ERR = errMsg(e); if (first) { first = false; pending--; } if (!done && pending === 0) { done = true; onChange(true, true); } return; }
      if (name === 'Desp' || name === 'DespOps') { globalThis.DESP_ERR = errMsg(e); if (first) { first = false; pending--; } if (!done && pending === 0) { done = true; onChange(true, true); } return; }
      if (name === 'Benchmarks' || name === 'BenchOffres') { globalThis.BENCH_ERR = errMsg(e); if (first) { first = false; pending--; } if (!done && pending === 0) { done = true; onChange(true, true); } return; }
      if (name === 'Projets' || name === 'ProjetMvts') { globalThis.PROJ_ERR = errMsg(e); if (first) { first = false; pending--; } if (!done && pending === 0) { done = true; onChange(true, true); } return; }
      if (name === 'Documents') { globalThis.DOCS_ERR = errMsg(e); if (first) { first = false; pending--; } if (!done && pending === 0) { done = true; onChange(true, true); } return; }
      if (first) { first = false; pending--; } onErr(errMsg(e)); if (!done && pending === 0) { done = true; onChange(true, true); }
    }));
    go();
  };
  Object.keys(SCHEMA).forEach(name => {
    const c = F.collection(db, name);
    if (name === 'Taches') {
      sub(name, F.query(c, F.where('prive', '==', 'non')));
      sub(name, F.query(c, F.where('prive', '==', 'oui'), F.where('creePar', '==', me)));
    } else if (name === 'Commentaires') {
      sub(name, F.query(c, F.where('prive', '==', 'non')));
      sub(name, F.query(c, F.where('prive', '==', 'oui'), F.where('proprio', '==', me)));
    } else if (PARTAGES.indexOf(name) >= 0) {
      sub(name, F.query(c, F.where('proprio', '==', me)));              // mes projets / benchmarks
      sub(name, F.query(c, F.where('acces', 'array-contains', me)));    // + ceux qu'on partage avec moi
    } else sub(name, c);
  });
}

/* ---------- Écritures ---------- */

let D_ = null;               // listes actuelles (pour les contrôles de doublons)
export const bind = D => { D_ = D; };
let onBgErr = () => {};
export const onBackgroundError = f => { onBgErr = f; };

const ref = (name, id) => F.doc(db, name, id);
const bg = p => p.catch(e => onBgErr(errMsg(e)));

function journal(action, name, id, detail) {
  bg(F.addDoc(F.collection(db, 'Journal'), { date: now_(), auteur: me, action, feuille: name, id: String(id || ''), detail: String(detail || '').slice(0, 200) }));
}

/** Appel de la fonction Firebase equipe-api (mails, agenda) avec le jeton de connexion et App Check */
export async function fn(action, p = {}) {
  if (!CFG.fnUrl) throw new Error('Adresse de la fonction equipe-api non renseignée');
  if (!auth.currentUser) throw new Error('Connexion nécessaire');
  const h = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await auth.currentUser.getIdToken() };
  const ac = await acJeton(); if (ac) h['X-Firebase-AppCheck'] = ac;
  const r = await fetch(CFG.fnUrl, { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ action, appUrl: location.href.split('#')[0] }, p)) });
  const j = await r.json().catch(() => ({ ok: false, error: 'Réponse illisible (' + r.status + ')' }));
  if (!j.ok) throw new Error(j.error || ('Erreur ' + r.status));
  return j.data;
}

async function notifier(o, nouveaux) {
  if (!nouveaux.length) return;
  try { await fn('notify', { id: o.id, nouveaux }); } catch (e) { /* le mail n'est pas indispensable */ console.warn('Mail d\'attribution :', e.message); }
}

async function save(name, item, opts = {}) {
  const L = (D_ && D_[name]) || [];
  const cur = item.id ? L.find(x => x.id === String(item.id)) || null : null;
  const o = prepare(name, item, me, cur, L, Object.assign({ taches: D_ && D_.Taches, projets: D_ && D_.Projets, benchmarks: D_ && D_.Benchmarks, equipe: D_ && D_.Equipe }, opts));

  if (name === 'Nacelle') { await saveNacelle(o); journal(cur ? 'modification' : 'ajout', name, o.id, summary_(name, o)); return o; }

  if (name === 'Equipe') {
    const b = F.writeBatch(db);
    b.set(ref('Equipe', o.id), o);
    if (cur && cur.email && cur.email !== o.email) b.delete(ref('Acces', cur.email));
    if (o.email) b.set(ref('Acces', o.email), { nom: o.nom, role: o.role, actif: o.actif, equipeId: o.id });
    await wrap(b.commit()); // les droits d'accès : on attend la confirmation du serveur
  } else if ((name === 'Projets' || name === 'Benchmarks') && cur && String(accesProjet_(cur)) !== String(o.acces)) {
    // partage modifié : les lignes du projet (devis, BDC…) ou les offres du benchmark suivent, dans la même écriture
    const [cn, ck] = name === 'Projets' ? ['ProjetMvts', 'projetId'] : ['BenchOffres', 'benchId'];
    const b = F.writeBatch(db);
    b.set(ref(name, o.id), o);
    (D_[cn] || []).filter(m => m[ck] === o.id).forEach(m => b.update(ref(cn, m.id), { acces: o.acces }));
    bg(b.commit());
  } else {
    const w = F.setDoc(ref(name, o.id), o);
    if (name === 'Taches') {
      const nv = nouveauxAttribues(o, cur, me);
      bg(w.then(() => notifier(o, nv)));
    } else bg(w);
  }
  journal(cur ? 'modification' : 'ajout', name, o.id, summary_(name, o));
  return o;
}

// La nacelle : contrôle des chevauchements fait au moment de l'écriture, sur les données du serveur
async function saveNacelle(o) {
  if (!navigator.onLine) throw new Error('Connexion internet nécessaire pour réserver la nacelle');
  const lock = ref('Verrous', 'nacelle');
  await wrap(F.runTransaction(db, async tx => {
    const lk = await tx.get(lock);
    const s = await F.getDocsFromServer(F.collection(db, 'Nacelle'));
    checkNacelle_(o, s.docs.filter(d => d.data().kind !== 'position').map(d => Object.assign({}, d.data(), { id: d.id })));
    tx.set(lock, { v: (lk.exists() ? Number(lk.data().v) || 0 : 0) + 1, par: me, le: now_() });
    tx.set(ref('Nacelle', o.id), o);
  }));
}

async function remove(name, id) {
  const L = (D_ && D_[name]) || [];
  const cur = L.find(x => x.id === String(id));
  if (!cur) throw new Error('Élément introuvable (déjà supprimé ?)');
  if (name === 'Equipe') throw new Error('Pour retirer quelqu\'un, utilise « Retirer »');
  if (name === 'Projets' && cur.proprio !== me) throw new Error('Seul ' + cur.proprio + ' (qui a créé le projet) peut le supprimer');
  if (name === 'Benchmarks' && cur.proprio !== me) throw new Error('Seul ' + cur.proprio + ' (qui a créé le benchmark) peut le supprimer');
  // devis déposés : effacés de Storage avant la fiche (ensuite les règles ne permettraient plus d'y toucher)
  if (name === 'Benchmarks') await Promise.all((D_.BenchOffres || []).filter(m => m.benchId === cur.id && m.fichier).map(m => effacerDevis(cur.id, m.fichier).catch(() => {})));
  if (name === 'BenchOffres' && cur.fichier) await effacerDevis(cur.benchId, cur.fichier).catch(() => {});
  if (name === 'ResDevis' && cur.fichier) await effacerFichierRes(cur.id, cur.fichier).catch(() => {});
  if (name === 'Reserves') await purgerPieces([cur.id]);
  const b = F.writeBatch(db);
  b.delete(ref(name, cur.id));
  const child = { Taches: ['Commentaires', 'tacheId'], BudgetLignes: ['BudgetMvts', 'ligneId'], Projets: ['ProjetMvts', 'projetId'], Benchmarks: ['BenchOffres', 'benchId'], Desp: ['DespOps', 'equipId'] }[name];
  if (child) (D_[child[0]] || []).filter(c => c[child[1]] === cur.id).forEach(c => b.delete(ref(child[0], c.id)));
  // devis supprimé : les réserves liées restent, sans devis
  if (name === 'ResDevis') (D_.Reserves || []).filter(r => r.devisId === cur.id).forEach(r => b.set(ref('Reserves', r.id), Object.assign({}, r, { devisId: '', majPar: me })));
  bg(b.commit());
  journal('suppression', name, cur.id, summary_(name, cur));
  return { id: cur.id };
}

/* Devis déposés dans un benchmark : Firebase Storage (bucket à Paris), benchmarks/{benchId}/{fid}
 * Mêmes droits que le benchmark (règles storage.rules : propriétaire et membres du partage). */
const devisRef = (bid, fid) => S.ref(st, `benchmarks/${bid}/${fid}`);
export const devisOk = () => !!(S && st);
export async function envoyerDevis(bid, file) {
  if (!devisOk()) throw new Error('Stockage des fichiers indisponible');
  if (!navigator.onLine) throw new Error('Pas de connexion : devis lu mais fichier non gardé');
  const fid = newId() + newId().slice(0, 6);
  const meta = { contentType: file.type || 'application/octet-stream', customMetadata: { nom: encodeURIComponent(String(file.name || 'devis').slice(0, 150)) } };
  try { await S.uploadBytes(devisRef(bid, fid), file, meta); }
  catch (e) { // fiche du benchmark tout juste créée : pas encore sur le serveur
    if (e && e.code === 'storage/unauthorized') { await new Promise(r => setTimeout(r, 2500)); await wrap(S.uploadBytes(devisRef(bid, fid), file, meta)); }
    else throw new Error(errMsg(e));
  }
  return fid;
}
export async function lireDevis(bid, fid) {
  if (!devisOk()) throw new Error('Stockage des fichiers indisponible');
  try { return await S.getBlob(devisRef(bid, fid)); } catch (e) { throw new Error(errMsg(e)); }
}
/* Devis de levée de réserves (Gestion conformité › Réserves) : Storage reserves/{devisId}/{fid} — lus et déposés par l'équipe */
const resRef = (did, fid) => S.ref(st, `reserves/${did}/${fid}`);
export async function envoyerFichierRes(did, file) {
  if (!devisOk()) throw new Error('Stockage des fichiers indisponible');
  if (!navigator.onLine) throw new Error('Pas de connexion');
  const fid = newId() + newId().slice(0, 6);
  const meta = { contentType: file.type || 'application/octet-stream', customMetadata: { nom: encodeURIComponent(String(file.name || 'devis').slice(0, 150)) } };
  try { await S.uploadBytes(resRef(did, fid), file, meta); } catch (e) { throw new Error(errMsg(e)); }
  return fid;
}
export async function lireFichierRes(did, fid) {
  if (!devisOk()) throw new Error('Stockage des fichiers indisponible');
  try { return await S.getBlob(resRef(did, fid)); } catch (e) { throw new Error(errMsg(e)); }
}
export async function effacerFichierRes(did, fid) {
  if (!devisOk()) return;
  try { await S.deleteObject(resRef(did, fid)); } catch (e) { if (!e || e.code !== 'storage/object-not-found') throw new Error(errMsg(e)); }
}
/* Rapports de levée de réserves joints aux réserves : Storage reserves/levees/{fid}, liste JSON dans Reserves.pieces [{ f, n, d, p }]
 * Un même rapport peut être joint à plusieurs réserves : le fichier n'est effacé que lorsqu'il n'est plus joint à aucune. */
const resPieces = r => { try { const P = JSON.parse((r && r.pieces) || '[]'); return Array.isArray(P) ? P : []; } catch (e) { return []; } };
async function purgerPieces(ids) {
  const A = D_.Reserves || [], reste = new Set(), morts = new Set();
  A.filter(r => ids.indexOf(r.id) < 0).forEach(r => resPieces(r).forEach(x => reste.add(x.f)));
  A.filter(r => ids.indexOf(r.id) >= 0).forEach(r => resPieces(r).forEach(x => { if (!reste.has(x.f)) morts.add(x.f); }));
  await Promise.all([...morts].map(f => effacerFichierRes('levees', f).catch(() => {})));
}
/* Plan topo des réseaux (onglet Documents › 🗺️ Plan topo) : un fichier plans/topo.bin dans Storage (règles : lu par l'équipe, déposé par le propriétaire).
 * Gardé sur l'appareil (Cache Storage) tant que le fichier ne change pas ; sans réseau, la dernière copie gardée. */
const planRef = n => S.ref(st, `plans/${n}`);
export async function lirePlan(n) {
  if (!devisOk()) throw new Error('Stockage des fichiers indisponible');
  const cache = await caches.open('equipe-plans').catch(() => null);
  let meta = null;
  try { meta = await S.getMetadata(planRef(n)); }
  catch (e) {
    if (cache) { const k = (await cache.keys()).find(r => r.url.includes('/plans/' + n)); if (k) return (await cache.match(k)).blob(); }
    throw new Error(e && e.code === 'storage/object-not-found' ? 'fichier introuvable dans l\'appli' : errMsg(e));
  }
  const key = `${location.origin}/__cache/plans/${n}?g=${meta.generation}`;
  if (cache) { const hit = await cache.match(key); if (hit) return hit.blob(); }
  let blob;
  try { blob = await S.getBlob(planRef(n)); } catch (e) { throw new Error(errMsg(e)); }
  if (cache) { for (const k of await cache.keys()) if (k.url.includes('/plans/' + n)) await cache.delete(k); await cache.put(key, new Response(blob)).catch(() => {}); }
  return blob;
}
export async function envoyerPlan(n, file) {
  if (!devisOk()) throw new Error('Stockage des fichiers indisponible');
  if (!navigator.onLine) throw new Error('Pas de connexion');
  const meta = { contentType: 'application/octet-stream', customMetadata: { nom: encodeURIComponent(String(file.name || n).slice(0, 150)), par: me || '' } };
  try { await S.uploadBytes(planRef(n), file, meta); } catch (e) { throw new Error(errMsg(e)); }
}
/* Charte des rapports (photo et logo de la page de garde), partagée avec l'appli Consommations : ConsoServeur/charte (lecture libre) */
export async function lireCharte() {
  try { const d = await F.getDoc(F.doc(db, 'ConsoServeur', 'charte')); return d.exists() ? d.data() : {}; } catch (e) { return {}; }
}
async function effacerDevis(bid, fid) {
  if (!devisOk()) return;
  try { await S.deleteObject(devisRef(bid, fid)); } catch (e) { if (!e || e.code !== 'storage/object-not-found') throw new Error(errMsg(e)); }
}

// Mise à jour qui part de la version du serveur (deux personnes peuvent cocher en même temps)
async function txUpdate(name, id, fn) {
  const r = ref(name, String(id));
  if (navigator.onLine) {
    try {
      return await F.runTransaction(db, async tx => {
        const s = await tx.get(r);
        if (!s.exists()) throw new Error('Élément introuvable (supprimé ?)');
        const n = fn(Object.assign({}, s.data(), { id: s.id }));
        tx.set(r, n); return n;
      });
    } catch (e) { if (e.code !== 'unavailable') throw new Error(errMsg(e)); }
  }
  const cur = ((D_ && D_[name]) || []).find(x => x.id === String(id));
  if (!cur) throw new Error('Élément introuvable (supprimé ?)');
  const n = fn(Object.assign({}, cur)); bg(F.setDoc(r, n)); return n;
}

/* États des lieux (« Planifié ») et mouvements de cloisons / tribune (« Prévu ») → « Fait » tout seuls dès le lendemain
 * de la date, ou de la date de fin pour un mouvement sur plusieurs jours (heure de Paris).
 * La fiche est relue sur le serveur juste avant : un report, une annulation ou un « Fait avec réserves » saisi ailleurs est respecté.
 * Seul le statut change (« Fait par » n'est pas rempli : personne ne l'a déclaré). Rien hors connexion. */
export async function agAutoFait() {
  if (!me || !navigator.onLine) return 0;
  const auj = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', dateStyle: 'short' }).format(new Date());
  const fin = x => { const d = String(x.date || '').slice(0, 10), f = String(x.dateFin || '').slice(0, 10); return f > d ? f : d; };
  const du = x => /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || '').slice(0, 10)) && fin(x) < auj && ['', 'Planifié', 'Prévu'].includes(x.statut || '');
  let n = 0;
  for (const name of ['EDL', 'Cloisons']) for (const x of ((D_ && D_[name]) || []).filter(du)) {
    try {
      const r = ref(name, x.id);
      const o = await F.runTransaction(db, async tx => {
        const s = await tx.get(r);
        if (!s.exists() || !du(s.data())) return null;
        tx.update(r, { statut: 'Fait', majPar: me });
        return Object.assign({}, s.data(), { id: s.id, statut: 'Fait' });
      });
      if (o) { n++; journal('modification', name, x.id, 'Fait automatiquement (date passée) · ' + summary_(name, o)); }
    } catch (e) { console.warn('Passage automatique en « Fait » :', name, e.message); }
  }
  return n;
}

async function partFaite(id, fait) {
  if (!me) throw new Error('Connexion nécessaire');
  const n = await txUpdate('Taches', id, cur => {
    if (estPerso_(cur) && cur.creePar !== me) throw new Error('Tâche introuvable (supprimée ?)');
    if (list_(cur.assigne).indexOf(me) < 0) throw new Error(me + " n'est pas attribué à cette tâche");
    const f = list_(cur.faitPar).filter(x => x !== me); if (fait) f.push(me);
    return prepare('Taches', Object.assign({}, cur, { faitPar: f.join(', ') }), me, cur, [], { part: true });
  });
  journal('modification', 'Taches', n.id, summary_('Taches', n));
  return n;
}

async function memoLu(id, lu) {
  if (!me) throw new Error('Connexion nécessaire');
  return txUpdate('Memos', id, cur => {
    const l = list_(cur.luPar).filter(x => x !== me); if (lu) l.push(me);
    return Object.assign({}, cur, { luPar: l.join(', ') });
  });
}

async function bulk(name, items) {
  for (let i = 0; i < items.length; i += 400) {
    const b = F.writeBatch(db);
    items.slice(i, i + 400).forEach(o => b.set(ref(name, o.id), o));
    await wrap(b.commit());
  }
}
const fill = (name, x) => { const o = {}; SCHEMA[name].forEach(k => { o[k] = x[k] === undefined || x[k] === null ? '' : String(x[k]); }); return o; };

// Conformité › DESP : reprise des équipements du dossier SOCOTEC (une seule fois) · items = [{ ...équipement, ops: [opérations] }]
async function importDesp(items) {
  if (!Array.isArray(items) || !items.length) throw new Error('Liste vide');
  if ((D_.Desp || []).length) throw new Error('Des équipements DESP existent déjà : reprise refusée');
  const E = [], O = [];
  items.forEach((x, i) => {
    const e = prepare('Desp', Object.assign({}, x, { ordre: String(i + 1) }), me, null, [], {}); E.push(e);
    (x.ops || []).forEach(op => O.push(prepare('DespOps', Object.assign({}, op, { equipId: e.id }), me, null, [], {})));
  });
  await bulk('Desp', E); await bulk('DespOps', O);
  journal('reprise', 'Desp', '', E.length + ' équipements, ' + O.length + ' opérations');
  return { equipements: E.length, operations: O.length };
}
// Conformité › DESP : ajout d'équipements à un suivi existant (sans doublon : même groupe + repère, ou même n° de série)
async function ajoutDesp(items) {
  if (!Array.isArray(items) || !items.length) throw new Error('Liste vide');
  const cur = D_.Desp || [], sn = v => String(v || '').trim().toLowerCase();
  const existe = x => cur.some(e => (e.groupe === x.groupe && e.repere === x.repere) || (sn(x.numSerie) && sn(e.numSerie) === sn(x.numSerie)));
  let n = cur.reduce((m, e) => Math.max(m, +e.ordre || 0), 0);
  const E = [], O = [];
  items.filter(x => !existe(x)).forEach(x => {
    const e = prepare('Desp', Object.assign({}, x, { ordre: String(++n) }), me, null, [], {}); E.push(e);
    (x.ops || []).forEach(op => O.push(prepare('DespOps', Object.assign({}, op, { equipId: e.id }), me, null, [], {})));
  });
  if (!E.length) throw new Error('Ces équipements sont déjà dans le suivi');
  await bulk('Desp', E); if (O.length) await bulk('DespOps', O);
  journal('ajout', 'Desp', '', E.length + ' équipements ajoutés');
  return { equipements: E.length, operations: O.length };
}
// Conformité › Réserves : import d'un tableau Excel (les lignes déjà présentes — même famille, rapport, réf., localisation et observation — sont ignorées)
// x.devis = { numero, entreprise, montant, bdc, date, statut } : devis créé une seule fois par n° (ou repris s'il existe déjà) et lié à la réserve
async function importReserves(items) {
  if (!Array.isArray(items) || !items.length) throw new Error('Aucune réserve à importer');
  const k = x => [x.domaine, x.numRapport, x.ref, x.localisation, String(x.observation || '').slice(0, 120)].map(v => String(v || '').trim().toLowerCase()).join('|');
  const vu = new Set((D_.Reserves || []).map(k)), R = [], DV = [], parNum = {};
  (D_.ResDevis || []).forEach(d => { if (d.numero) parNum[d.numero.trim().toLowerCase()] = d.id; });
  items.forEach(x => {
    const c = k(x); if (vu.has(c)) return; vu.add(c);
    const y = Object.assign({}, x); delete y.devis;
    if (x.devis && (x.devis.numero || x.devis.entreprise)) {
      const n = String(x.devis.numero || x.devis.entreprise).trim().toLowerCase();
      if (!parNum[n]) { const d = prepare('ResDevis', x.devis, me, null, [], {}); DV.push(d); parNum[n] = d.id; }
      y.devisId = parNum[n];
    }
    R.push(prepare('Reserves', y, me, null, [], {}));
  });
  if (!R.length) throw new Error('Ces réserves sont déjà dans le suivi');
  if (DV.length) await bulk('ResDevis', DV);
  await bulk('Reserves', R);
  journal('ajout', 'Reserves', '', R.length + ' réserves importées' + (DV.length ? ', ' + DV.length + ' devis' : ''));
  return { ajoutees: R.length, ignorees: items.length - R.length, devis: DV.length };
}
// Plusieurs réserves supprimées d'un coup (remplacement d'un import)
async function supprReserves(ids) {
  const L = (D_.Reserves || []).filter(r => ids.indexOf(r.id) >= 0);
  await purgerPieces(L.map(r => r.id));
  for (let i = 0; i < L.length; i += 400) { const b = F.writeBatch(db); L.slice(i, i + 400).forEach(r => b.delete(ref('Reserves', r.id))); await wrap(b.commit()); }
  journal('suppression', 'Reserves', '', L.length + ' réserves supprimées');
  return L.length;
}
// Ancien rapport remplacé par celui de l'année suivante : réserves supprimées pour de bon, avec leurs rapports de levée
// et leurs devis (fiche + fichier) qui ne sont plus liés à aucune réserve restante.
// garder = réserves du nouveau rapport qui viennent d'être écrites (pas forcément encore dans D_) : leurs pièces et devis repris sont conservés.
async function supprAncienRapport(ids, garder) {
  const L = (D_.Reserves || []).filter(r => ids.indexOf(r.id) >= 0);
  if (!L.length) return { reserves: 0, devis: 0, fichiers: 0 };
  const restent = (D_.Reserves || []).filter(r => ids.indexOf(r.id) < 0).concat(Array.isArray(garder) ? garder : []);
  const pReste = new Set(), dReste = new Set();
  restent.forEach(r => { resPieces(r).forEach(x => pReste.add(x.f)); if (r.devisId) dReste.add(r.devisId); });
  const pMorts = new Set(), dMorts = new Set();
  L.forEach(r => { resPieces(r).forEach(x => { if (!pReste.has(x.f)) pMorts.add(x.f); }); if (r.devisId && !dReste.has(r.devisId)) dMorts.add(r.devisId); });
  const DV = (D_.ResDevis || []).filter(d => dMorts.has(d.id));
  // fichiers d'abord (les règles Storage ne dépendent pas des fiches, mais on évite de laisser des fichiers orphelins si l'écriture échoue ensuite)
  await Promise.all([...pMorts].map(f => effacerFichierRes('levees', f).catch(() => {}))
    .concat(DV.filter(d => d.fichier).map(d => effacerFichierRes(d.id, d.fichier).catch(() => {}))));
  const docs = L.map(r => ['Reserves', r.id]).concat(DV.map(d => ['ResDevis', d.id]));
  for (let i = 0; i < docs.length; i += 400) { const b = F.writeBatch(db); docs.slice(i, i + 400).forEach(([c, id]) => b.delete(ref(c, id))); await wrap(b.commit()); }
  journal('suppression', 'Reserves', '', 'Ancien rapport remplacé : ' + L.length + ' réserves supprimées' + (DV.length ? ', ' + DV.length + ' devis' : '') + (pMorts.size ? ', ' + pMorts.size + ' rapport(s) de levée' : ''));
  return { reserves: L.length, devis: DV.length, fichiers: pMorts.size + DV.filter(d => d.fichier).length };
}
// Plusieurs réserves modifiées d'un coup (statut, priorité, devis lié…) : une seule écriture
async function majReserves(ids, patch) {
  const L = (D_.Reserves || []).filter(r => ids.indexOf(r.id) >= 0);
  if (!L.length) throw new Error('Aucune réserve sélectionnée');
  const ok = ['statut', 'priorite', 'devisId', 'entreprise', 'echeance', 'dateLevee', 'justificatif', 'archive', 'historique', 'commentaire', 'pieces'], p = {};
  Object.keys(patch || {}).forEach(c => { if (ok.indexOf(c) >= 0) p[c] = patch[c]; });
  // commentaireAjout : texte ajouté à la suite du commentaire existant de chaque réserve (rien n'est effacé)
  const aj = String((patch || {}).commentaireAjout || '').trim();
  // piecesAjout : rapports de levée joints (fichiers déjà déposés dans Storage reserves/levees/{f}), ajoutés à chaque réserve
  // piecesRetrait : identifiant d'un fichier à détacher (le fichier est effacé s'il n'est plus joint à aucune réserve)
  const pa = Array.isArray((patch || {}).piecesAjout) ? patch.piecesAjout : [], pr = String((patch || {}).piecesRetrait || '');
  const out = [];
  for (let i = 0; i < L.length; i += 400) {
    const b = F.writeBatch(db);
    L.slice(i, i + 400).forEach(r => { const q = Object.assign({}, p); if (aj) { const c = String(r.commentaire || '').trim(); q.commentaire = c ? c + '\n' + aj : aj; }
      if (pa.length || pr) { const P = resPieces(r).filter(x => x.f !== pr), vu = new Set(P.map(x => x.f)); pa.forEach(x => { if (x && x.f && !vu.has(x.f)) { P.push(x); vu.add(x.f); } }); q.pieces = P.length ? JSON.stringify(P) : ''; }
      const o = prepare('Reserves', Object.assign({}, r, q), me, r, D_.Reserves, {}); b.set(ref('Reserves', o.id), o); out.push(o); });
    await wrap(b.commit());
  }
  if (pr && !(D_.Reserves || []).some(r => ids.indexOf(r.id) < 0 && resPieces(r).some(x => x.f === pr))) await effacerFichierRes('levees', pr).catch(() => {});
  journal('modification', 'Reserves', '', out.length + ' réserves : ' + Object.entries(Object.assign({}, p, aj ? { 'commentaire ajouté': aj } : {}, pa.length ? { 'rapport de levée joint': pa.map(x => x.n).join(', ') } : {}, pr ? { 'rapport de levée retiré': pr } : {})).map(([c, v]) => c + ' = ' + (v || '—')).join(', '));
  return out.length;
}
// Opération saisie pour plusieurs équipements à la fois (+ mise à jour de leurs dates) : une seule écriture
async function saveDespOps(ops, equips) {
  const b = F.writeBatch(db), out = [];
  ops.forEach(op => { const o = prepare('DespOps', op, me, null, [], {}); b.set(ref('DespOps', o.id), o); out.push(o); });
  (equips || []).forEach(it => { const cur = (D_.Desp || []).find(x => x.id === String(it.id)); if (!cur) return;
    const o = prepare('Desp', it, me, cur, D_.Desp, {}); b.set(ref('Desp', o.id), o); });
  await wrap(b.commit());
  journal('ajout', 'DespOps', '', out.length + ' opération(s) ' + (out[0] ? out[0].type + ' du ' + out[0].date : ''));
  return out;
}

async function importDrapeaux(items) {
  if (!Array.isArray(items) || !items.length) throw new Error('Inventaire vide');
  if ((D_.Drapeaux || []).length) throw new Error("L'inventaire contient déjà des drapeaux : reprise refusée");
  const L = items.map((x, i) => { if (!x.nom || !x.format) throw new Error('Ligne ' + (i + 1) + ' : nom ou format manquant');
    return prepare('Drapeaux', Object.assign({}, x, { ordre: String(i + 1) }), me, null, [], {}); });
  await bulk('Drapeaux', L); journal('reprise', 'Drapeaux', '', L.length + ' lignes');
  return { lignes: L.length };
}

async function importBudget(data) {
  if (!data || !data.lignes) throw new Error('Données de reprise manquantes');
  if ((D_.BudgetLignes || []).length) throw new Error('Le budget contient déjà des lignes : reprise refusée');
  const L = [], M = [], now = now_(), id = () => newId();
  data.lignes.forEach(l => {
    const o = fill('BudgetLignes', { id: id(), type: l.type, famille: l.famille, code: l.code, prestataire: l.prestataire, intitule: l.intitule,
      budget: l.budget === '' || l.budget === undefined ? '' : money_(l.budget, 'Budget'), bc: l.bc || '', horsTotal: l.horsTotal || '',
      note: l.note || '', ordre: String(l.ordre || ''), majPar: me });
    L.push(o);
    (l.mvts || []).forEach(m => M.push(fill('BudgetMvts', { id: id(), ligneId: o.id, date: m.date, nature: m.nature, numero: m.numero || '',
      montant: money_(m.montant, 'Montant'), libelle: m.libelle || '', creeLe: now, majPar: me })));
  });
  await bulk('BudgetLignes', L); await bulk('BudgetMvts', M);
  if (data.inventaire && !(D_.Inventaire || []).length) await bulk('Inventaire', data.inventaire.map(x => fill('Inventaire', Object.assign({ majPar: me }, x, { id: id() }))));
  if (data.sap && !(D_.SAP || []).length) await bulk('SAP', data.sap.map(x => fill('SAP', Object.assign({ majPar: me }, x, { id: id() }))));
  journal('reprise', 'Budget', '', L.length + ' lignes, ' + M.length + ' mouvements');
  return { lignes: L.length, mvts: M.length };
}

// Reprise du classeur « CLEFS - Inventaire & suivi » (fichier clefs-reprise.json), une seule fois
async function importClefs(data) {
  if (!data || !Array.isArray(data.clefs) || !Array.isArray(data.prets)) throw new Error('Fichier de reprise illisible');
  if ((D_.Clefs || []).length || (D_.ClefsPrets || []).length) throw new Error('Les clefs sont déjà reprises : reprise refusée');
  const ids = new Set();
  const C = data.clefs.map(x => { const o = prepare('Clefs', x, me, null, [], { keepId: true }); ids.add(o.id); return o; });
  const P = data.prets.map((x, i) => {
    try { return prepare('ClefsPrets', Object.assign({}, x, { clefId: ids.has(x.clefId) ? x.clefId : '', datePrepa: x.datePrepa || x.renduLe || '2025-01-01' }), me, null, [], { keepId: true }); }
    catch (e) { throw new Error('Remise ' + (i + 1) + ' (' + (x.societe || '') + ' ' + (x.numero || '') + ') : ' + e.message); }
  });
  await bulk('Clefs', C); await bulk('ClefsPrets', P);
  journal('reprise', 'Clefs', '', C.length + ' clefs, ' + P.length + ' remises');
  return { clefs: C.length, prets: P.length };
}

// Plusieurs remises de clefs d'un coup (une ligne par clef), en un seul envoi
async function saveClefsLot(items) {
  if (!Array.isArray(items) || !items.length) throw new Error('Aucune clef');
  const L = D_.ClefsPrets || [];
  const out = items.map(it => { const cur = it.id ? L.find(x => x.id === String(it.id)) || null : null; return [prepare('ClefsPrets', it, me, cur, L, {}), cur]; });
  const b = F.writeBatch(db);
  out.forEach(([o]) => b.set(ref('ClefsPrets', o.id), o));
  bg(b.commit());
  out.forEach(([o, cur]) => journal(cur ? 'modification' : 'ajout', 'ClefsPrets', o.id, summary_('ClefsPrets', o)));
  return out.map(x => x[0]);
}

// Plusieurs clefs de l'inventaire d'un coup (import d'une liste, ex. armoire du PC sécurité), en un seul envoi
async function saveClefs(items) {
  if (!Array.isArray(items) || !items.length) throw new Error('Aucune clef');
  if (items.length > 450) throw new Error('450 clefs au plus par import');
  const L = D_.Clefs || [];
  const out = items.map(it => { const cur = it.id ? L.find(x => x.id === String(it.id)) || null : null; return [prepare('Clefs', it, me, cur, L, {}), cur]; });
  const b = F.writeBatch(db);
  out.forEach(([o]) => b.set(ref('Clefs', o.id), o));
  await wrap(b.commit());
  const n = out.filter(x => !x[1]).length;
  journal('ajout', 'Clefs', '', n + ' clefs ajoutées, ' + (out.length - n) + ' mises à jour (import ' + (out[0][0].lieu || '') + ')');
  return out.map(x => x[0]);
}

// Même interface que l'ancien api(action, p) de l'appli
export async function api(action, p = {}) {
  switch (action) {
    case 'save': return save(p.sheet, p.item);
    case 'delete': return remove(p.sheet, p.id);
    case 'partFaite': return partFaite(p.id, p.fait);
    case 'lu': return memoLu(p.id, p.lu);
    case 'importDrapeaux': return importDrapeaux(p.items);
    case 'importDesp': return importDesp(p.items);
    case 'ajoutDesp': return ajoutDesp(p.items);
    case 'importReserves': return importReserves(p.items);
    case 'majReserves': return majReserves(p.ids, p.patch);
    case 'supprReserves': return supprReserves(p.ids);
    case 'supprAncienRapport': return supprAncienRapport(p.ids, p.garder);
    case 'saveDespOps': return saveDespOps(p.ops, p.equips);
    case 'importBudget': return importBudget(p.data);
    case 'importClefs': return importClefs(p.data);
    case 'saveClefsLot': return saveClefsLot(p.items);
    case 'saveClefs': return saveClefs(p.items);
    default: throw new Error('Action inconnue : ' + action);
  }
}

/* ---------- Reprise des données du Google Sheet (une seule fois, par le propriétaire) ---------- */

async function oldCall(user) {
  if (!CFG.apiUrl) throw new Error('Ancien serveur (script Google) débranché depuis déc. 2026');
  const r = await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify({ action: 'all', user }) });
  if (!r.ok) throw new Error('Ancien serveur injoignable (' + r.status + ')');
  const j = await r.json(); if (!j.ok) throw new Error(j.error || 'Erreur de l\'ancien serveur'); return j.data;
}

// 1re étape : liste des membres du Sheet (pour que le propriétaire choisisse son nom)
export async function repriseMembres() { const d = await oldCall(''); return (d.Equipe || []).filter(e => e.actif !== 'non'); }

// true / false pour le propriétaire ; null si on n'a pas le droit de lire (pas propriétaire, accès pas encore ouvert)
export async function dejaRepris() {
  try {
    const s = await F.getDocsFromServer(F.query(F.collection(db, 'Equipe'), F.limit(1)));
    return !s.empty;
  } catch (e) { if (e.code === 'permission-denied') return null; throw new Error(errMsg(e)); }
}

export async function reprise(ownerNom, progress = () => {}) {
  if (await dejaRepris()) throw new Error('Les données ont déjà été reprises');
  progress('Lecture du Google Sheet…');
  const all = await oldCall(ownerNom);
  const noms = (all.Equipe || []).map(e => e.nom).filter(Boolean);
  const perso = {};
  for (let i = 0; i < noms.length; i += 4) {
    progress(`Tâches perso : ${Math.min(i + 4, noms.length)}/${noms.length} personnes…`);
    const r = await Promise.all(noms.slice(i, i + 4).map(n => oldCall(n).then(d => [n, d])));
    r.forEach(([n, d]) => { perso[n] = d; });
  }
  const data = normaliserReprise(all, perso);
  const moi = data.Equipe.find(e => e.nom === ownerNom);
  if (!moi) throw new Error('Nom introuvable dans l\'équipe : ' + ownerNom);
  data.Equipe.filter(e => e.email === meEmail && e !== moi).forEach(e => { e.email = ''; });
  moi.email = meEmail; moi.actif = 'oui'; if (!moi.role) moi.role = 'Responsable';

  progress('Création des accès…');
  const b = F.writeBatch(db);
  data.Equipe.forEach(e => { b.set(ref('Equipe', e.id), e); if (e.email) b.set(ref('Acces', e.email), { nom: e.nom, role: e.role, actif: e.actif, equipeId: e.id }); });
  await wrap(b.commit());

  const noms2 = Object.keys(SCHEMA).filter(k => k !== 'Equipe' && HORS_SHEET.indexOf(k) < 0);
  let n = 0;
  for (const k of noms2) {
    progress(`Copie : ${k} (${data[k].length})…`);
    await bulk(k, data[k]); n += data[k].length;
  }
  bg(F.addDoc(F.collection(db, 'Journal'), { date: now_(), auteur: ownerNom, action: 'reprise', feuille: 'Tout', id: '', detail: 'Reprise du Google Sheet : ' + n + ' éléments' }));
  return { elements: n, membres: data.Equipe.length, sansEmail: data.Equipe.filter(e => !e.email && e.actif !== 'non').map(e => e.nom) };
}

/* Mise à jour depuis le Google Sheet (au moment de la bascule) : le Sheet fait foi.
 * Ajoute / remplace chaque élément, supprime ceux qui n'existent plus dans le Sheet (hors tâches perso des autres). */
export async function resynchroniser(ownerNom, progress = () => {}) {
  progress('Lecture du Google Sheet…');
  const all = await oldCall(ownerNom);
  const noms = (all.Equipe || []).map(e => e.nom).filter(Boolean);
  const perso = {};
  for (let i = 0; i < noms.length; i += 4) {
    const r = await Promise.all(noms.slice(i, i + 4).map(n => oldCall(n).then(d => [n, d])));
    r.forEach(([n, d]) => { perso[n] = d; });
  }
  const data = normaliserReprise(all, perso);
  const moi = data.Equipe.find(e => e.nom === ownerNom);
  if (!moi) throw new Error('Nom introuvable dans l\'équipe : ' + ownerNom);
  data.Equipe.filter(e => e.email === meEmail && e !== moi).forEach(e => { e.email = ''; });
  moi.email = meEmail; moi.actif = 'oui';
  const bilan = {};
  // équipe et accès
  const accAvant = await F.getDocsFromServer(F.collection(db, 'Acces'));
  const b = F.writeBatch(db);
  const garder = new Set();
  data.Equipe.forEach(e => { b.set(ref('Equipe', e.id), e); if (e.email) { garder.add(e.email); b.set(ref('Acces', e.email), { nom: e.nom, role: e.role, actif: e.actif, equipeId: e.id }); } });
  accAvant.docs.forEach(d => { if (!garder.has(d.id)) b.delete(d.ref); });
  await wrap(b.commit());
  for (const k of Object.keys(SCHEMA).filter(k => HORS_SHEET.indexOf(k) < 0)) {
    progress('Mise à jour : ' + k + '…');
    const ids = new Set(data[k].map(o => o.id));
    let suppr = [];
    if (k === 'Taches' || k === 'Commentaires') {
      const s = await F.getDocsFromServer(F.query(F.collection(db, k), F.where('prive', '==', 'non')));
      suppr = s.docs.filter(d => !ids.has(d.id)).map(d => d.id);
    } else {
      const s = await F.getDocsFromServer(F.collection(db, k));
      suppr = s.docs.filter(d => !ids.has(d.id)).map(d => d.id);
    }
    if (k !== 'Equipe') await bulk(k, data[k]);
    for (let i = 0; i < suppr.length; i += 400) {
      const bb = F.writeBatch(db); suppr.slice(i, i + 400).forEach(id => bb.delete(ref(k, id))); await wrap(bb.commit());
    }
    bilan[k] = data[k].length + (suppr.length ? ' (−' + suppr.length + ')' : '');
  }
  bg(F.addDoc(F.collection(db, 'Journal'), { date: now_(), auteur: me || ownerNom, action: 'reprise', feuille: 'Tout', id: '', detail: 'Mise à jour depuis le Google Sheet (bascule)' }));
  return bilan;
}

/* ---------- Index des dossiers Teams / SharePoint (onglet Documents) ----------
 * idx = { root, web, url, folders:[chemins], files:[[iDossier, nom, UniqueId, date, taille]] }
 * Rangé en morceaux dans la collection Documents (kind = 'index'), remplacés à chaque mise à jour. */
export async function saveDocIndex(idx) {
  if (!me) throw new Error('Non connecté');
  const root = String(idx.root || ''), web = String(idx.web || '');
  if (!root || !/^https:\/\/[\w.-]+\.sharepoint\.com\//i.test(web)) throw new Error('Index invalide');
  const json = JSON.stringify({ folders: idx.folders, files: idx.files });
  const CH = 250000, parts = [];
  for (let i = 0; i < json.length; i += CH) parts.push(json.slice(i, i + CH));
  let h = 0; for (const c of root) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const base = 'idx-' + h.toString(36), date = now_();
  const old = ((D_ && D_.DocsIndex) || []).filter(x => x.root === root).map(x => x.id);
  const b = F.writeBatch(db);
  old.forEach(id => b.delete(ref('Documents', id)));
  parts.forEach((data, i) => b.set(ref('Documents', base + '-' + i), {
    kind: 'index', root, web, url: String(idx.url || '').slice(0, 1500), part: i, parts: parts.length,
    n: idx.files.length, data, titre: root.split('/').pop(), majLe: date, majPar: me }));
  await wrap(b.commit());
  journal('index', 'Documents', base, root + ' · ' + idx.files.length + ' fichiers');
}

/* ---------- Planning EBMS (Planning global › Planning EBMS) ----------
 * Une période importée = un document Documents/ebms-AAAAMMJJ-AAAAMMJJ :
 * { kind:'index', ebms:'oui', root, web:'', part:0, parts:1, debut, fin, n, data (JSON lu par ebData), titre, fichier, majLe, majPar }.
 * kind « index » sans adresse SharePoint : mêmes règles que les fiches, et une ancienne copie de l'appli l'ignore (ni fiche, ni dossier Teams).
 * Une période entièrement recouverte par un nouvel import est retirée. */
const ebId = p => 'ebms-' + String(p.debut).replace(/-/g, '') + '-' + String(p.fin).replace(/-/g, '');
export async function saveEbms(list) {
  if (!me) throw new Error('Connexion nécessaire');
  const okD = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  const P = (list || []).filter(p => p && okD(p.debut) && okD(p.fin) && p.debut <= p.fin && Array.isArray(p.T) && Array.isArray(p.esp));
  if (!P.length) throw new Error('Rien à enregistrer');
  const date = now_(), ids = new Set(P.map(ebId)), b = F.writeBatch(db);
  ((D_ && D_.Ebms) || []).filter(x => !ids.has(x.id) && P.some(p => p.debut <= x.debut && p.fin >= x.fin)).forEach(x => b.delete(ref('Documents', x.id)));
  P.forEach(p => {
    const data = JSON.stringify({ v: 1, debut: p.debut, fin: p.fin, fichier: p.fichier || '', esp: p.esp, titres: p.titres, cols: p.cols, T: p.T, P: p.P || [], J: p.J || [] });
    if (data.length > 900000) throw new Error('Export trop volumineux : ' + p.debut + ' → ' + p.fin + ' (essaie une période plus courte)');
    b.set(ref('Documents', ebId(p)), { kind: 'index', ebms: 'oui', root: 'ebms:' + p.debut, web: '', part: 0, parts: 1, debut: p.debut, fin: p.fin,
      n: p.titres.length, data, titre: 'Planning EBMS ' + p.debut + ' → ' + p.fin, fichier: String(p.fichier || '').slice(0, 120), majLe: date, majPar: me });
  });
  await wrap(b.commit());
  journal('import', 'Documents', 'ebms', 'Planning EBMS : ' + P.map(p => p.debut + ' → ' + p.fin).join(', '));
}
/* ---------- Salons de l'appli Consommations d'après le Planning EBMS (ebms-salons.js) ----------
 * Les salons (ConsoSalons) ne s'écrivent qu'avec le code des réglages de l'appli Consommations (règles « Consommations halls ») :
 * l'appareil qui l'a donné dans cette appli le garde (même adresse eurexpobatiment.github.io, même connexion). */
export const consoPeut = () => { try { return !!auth.currentUser && localStorage.getItem('conso_reglages_uid') === auth.currentUser.uid; } catch (e) { return false; } };
export async function consoSalonsLire() {
  if (!me) throw new Error('Connexion nécessaire');
  const [h, sal] = await Promise.all([wrap(F.getDoc(ref('ConsoConfig', 'halls'))), wrap(F.getDocs(F.collection(db, 'ConsoSalons')))]);
  return { halls: h.exists() ? (h.data().liste || []) : [], salons: sal.docs.map(d => Object.assign(d.data(), { id: d.id })) };
}
// docs : documents ConsoSalons complets (créations et salons dont les dates changent)
export async function consoSalonsEcrire(docs, resume) {
  if (!me) throw new Error('Connexion nécessaire');
  const L = (docs || []).filter(d => d && /^S\d{3,}$/.test(String(d.id)) && String(d.salon || '').trim());
  if (!L.length) throw new Error('Rien à enregistrer');
  const b = F.writeBatch(db); L.forEach(d => b.set(ref('ConsoSalons', d.id), d));
  try { await b.commit(); }
  catch (e) {
    if (e && e.code === 'permission-denied') throw new Error('Écriture refusée : ouvre l\'appli Consommations sur cet appareil, donne le code des réglages, puis réessaie.');
    throw new Error(errMsg(e));
  }
  journal('import', 'ConsoSalons', 'ebms', 'Salons Consommations d\'après le Planning EBMS : ' + String(resume || L.length + ' salon(s)').slice(0, 300));
}
export async function delEbms(id) {
  if (!me) throw new Error('Connexion nécessaire');
  if (!/^ebms-\d{8}-\d{8}$/.test(String(id))) throw new Error('Période inconnue');
  await wrap(F.deleteDoc(ref('Documents', String(id))));
  journal('suppression', 'Documents', String(id), 'Planning EBMS : période retirée');
}

/* ---------- Évènements supprimés du Planning EBMS et de l'Agenda Eurexpo ----------
 * Les deux listes sont rechargées (export EBMS, site GL events) : un évènement supprimé est donc noté à part, et reste masqué
 * après un nouvel import tant qu'il n'est pas rétabli. Un évènement = un document Documents/masque-<src>-<empreinte> :
 * { kind:'index', ebms:'masque', src:'eb'|'ag', cle, cle2, titre, root, web:'', part:0, parts:1, n:0, data:'', majLe, majPar }.
 * src « eb » : cle = titre de la réservation, normalisé · src « ag » : cle = nom + mois (agKey), cle2 = adresse de la fiche. */
const mqId = (src, cle) => { let h = 0; for (const c of cle) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 'masque-' + src + '-' + h.toString(36) + '-' + cle.length; };
export async function saveMasque(o) {
  if (!me) throw new Error('Connexion nécessaire');
  const src = String((o && o.src) || ''), cle = String((o && o.cle) || '').slice(0, 300);
  if (['eb', 'ag'].indexOf(src) < 0 || !cle) throw new Error('Évènement inconnu');
  const titre = String(o.titre || '').slice(0, 200);
  await wrap(F.setDoc(ref('Documents', mqId(src, cle)), { kind: 'index', ebms: 'masque', src, cle, cle2: String(o.cle2 || '').slice(0, 500), titre,
    root: 'masque:' + src, web: '', part: 0, parts: 1, n: 0, data: '', majLe: now_(), majPar: me }));
  journal('suppression', 'Documents', src === 'eb' ? 'ebms' : 'agenda', (src === 'eb' ? 'Planning EBMS' : 'Agenda Eurexpo') + ' : évènement supprimé · ' + titre);
}
export async function delMasque(id) {
  if (!me) throw new Error('Connexion nécessaire');
  if (!/^masque-(eb|ag)-[a-z0-9]+-\d+$/.test(String(id))) throw new Error('Évènement inconnu');
  await wrap(F.deleteDoc(ref('Documents', String(id))));
  journal('modification', 'Documents', String(id), 'Évènement rétabli dans le planning');
}

/* ---------- Tableau de bord des alertes (page d'accueil) ----------
 * Réglages : document Alertes/reglages = { acces: 'Nom 1, Nom 2', seuils: { clé: valeur }, majLe, majPar } (lisible par l'équipe, modifiable par les responsables).
 * Les données des autres applis (même projet Firebase) sont lues une fois, à la demande : pas d'écoute en direct, pour limiter les lectures. */
export async function alReglages() {
  if (!me) throw new Error('Connexion nécessaire');
  const s = await wrap(F.getDoc(F.doc(db, 'Alertes', 'reglages')));
  return s.exists() ? s.data() : null;
}
export async function alSaveReglages(o) {
  if (!me) throw new Error('Connexion nécessaire');
  const seuils = {}; Object.keys(o.seuils || {}).slice(0, 30).forEach(k => { const v = Number(o.seuils[k]); if (isFinite(v) && v >= 0) seuils[String(k).slice(0, 30)] = v; });
  const d = { acces: String(o.acces || '').slice(0, 1500), seuils, majLe: now_(), majPar: me };
  await wrap(F.setDoc(F.doc(db, 'Alertes', 'reglages'), d));
  journal('reglages', 'Alertes', 'reglages', d.acces || 'responsables');
  return d;
}
// 🔎 Vérifier sur le Dashboard : trace qui a vérifié quel point, et quand (Journal, lisible par les responsables)
export function alTrace(id) { if (me) journal('verification', 'Dashboard', id, ''); }
// Supervision : vigilance et prévisions météo (document tenu à jour toutes les heures par la fonction conso-quotidien) ; false = absent
export function meteoEcoute(cb, ko) {
  F.onSnapshot(F.doc(db, 'ConsoMeteo', 'previsions'), s => { if (s.exists()) cb(s.data()); else if (!s.metadata.fromCache) cb(false); }, e => { console.warn('ConsoMeteo : ' + errMsg(e)); if (ko) ko(e); });
}
// Lecture brute des autres applis. Chaque source qui échoue est notée dans errs, les autres restent utilisables.
export async function alLire() {
  if (!me) throw new Error('Connexion nécessaire');
  const out = { errs: {} };
  const tous = c => F.getDocs(F.collection(db, c)), un = (c, id) => F.getDoc(F.doc(db, c, id));
  const lot = async (nom, f) => { try { await f(); } catch (e) { out.errs[nom] = errMsg(e); } };
  await Promise.all([
    lot('conso', async () => {
      const [cfg, sal, rel, srv, met] = await Promise.all([tous('ConsoConfig'), tous('ConsoSalons'), tous('ConsoReleves'), un('ConsoServeur', 'donnees'), tous('ConsoMeteo')]);
      const C = { params: {}, halls: [], lignes: [], corr: {}, releves: {}, srv: {}, meteoFb: {} };
      cfg.docs.forEach(d => { const x = d.data(); if (d.id === 'params') C.params = x.p || {}; else if (d.id === 'halls') C.halls = x.liste || []; else if (d.id === 'lignes') C.lignes = x.liste || []; else if (d.id === 'corr') C.corr = x.map || {}; });
      C.salons = sal.docs.map(d => Object.assign(d.data(), { id: d.id }));
      rel.docs.forEach(d => { C.releves[d.id] = d.data().l || {}; });
      if (srv.exists()) { try { C.srv = JSON.parse(srv.data().json || '{}'); } catch (e) { C.srv = {}; } }
      met.docs.forEach(d => { if (d.id !== 'etat') Object.assign(C.meteoFb, d.data().j || {}); });
      if (!C.salons.length && !cfg.size) throw new Error('aucune donnée reçue');
      out.conso = C;
    }),
    lot('cpt', async () => { const s = await tous('CptCompteurs'); out.cpt = s.docs.map(d => d.data()); }),
    lot('temp', async () => {
      const depuis = new Date(Date.now() - 48 * 3600000).toISOString();
      const [pts, seu, rel] = await Promise.all([un('TempReglages', 'points'), un('TempReglages', 'seuils'),
        F.getDocs(F.query(F.collection(db, 'TempReleves'), F.where('at', '>=', depuis)))]);
      let p = []; try { p = pts.exists() ? JSON.parse(pts.data().json || '[]') : []; } catch (e) {}
      out.temp = { pts: p, seuils: seu.exists() ? seu.data() : {}, releves: rel.docs.map(d => d.data()) };
    }),
    lot('tickets', async () => {
      const s = await F.getDocs(F.query(F.collection(db, 'Tickets'), F.where('statut', 'in', ['Nouveau', 'Envoyé'])));
      out.tickets = s.docs.map(d => d.data());
    }),
    lot('demandes', async () => { out.demandes = await dtList(); }),
    // réserves des salons (appli Devis EDL, même projet Firebase) : par lot, par hall, par salon
    lot('devis', async () => {
      const [res, reg] = await Promise.all([tous('DevisReserves'), tous('DevisRegistre')]);
      out.devis = { reserves: res.docs.map(d => d.data()), registre: reg.docs.map(d => d.data()) };
    })
  ]);
  return out;
}

/* ---------- Demandes de travaux (appli « travaux », même projet Firebase) ---------- */
const DT_STATUTS = ['Nouvelle', "À l'étude", 'Chiffrage', 'Validée', 'Planifiée', 'En cours', 'Terminée', 'Refusée'];
const dtParse = s => { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const dtCles = new Map();
/* Nacelle déplacée à la main sur le plan : document Nacelle/position = { kind:'position', x, y, hall, quand, majPar }
   (debut / fin / nom vides : une ancienne copie de l'appli encore ouverte l'ignore). null = revenir à la position des réservations. */
export async function nacPlacer(p) {
  const r = ref('Nacelle', 'position');
  if (!p) { await wrap(F.deleteDoc(r)); journal('suppression', 'Nacelle', 'position', 'position manuelle retirée'); return null; }
  const o = { kind: 'position', debut: '', fin: '', nom: '', x: Math.round(p.x), y: Math.round(p.y), hall: String(p.hall || ''), quand: String(p.quand || ''), majPar: me };
  await wrap(F.setDoc(r, o));
  journal('modification', 'Nacelle', 'position', 'nacelle placée ' + (o.hall || 'sur le plan'));
  return o;
}
/* Plan des clefs (clefs-plan/) : un document Clefs/plan_xxx par cylindre posé = { kind:'plan', numero, x, y, niveau (SS, R0, N1, N2, N3, MA = plan de masse), majPar, majLe }
   (rangé dans la collection Clefs pour garder les mêmes règles de sécurité ; écarté de l'inventaire à la lecture). */
const planId = id => /^plan_[\w-]{3,40}$/.test(String(id)) ? String(id) : 'plan_' + newId();
export async function clefsPlanSave(list) {
  if (!me) throw new Error('Connexion nécessaire');
  const L = list.filter(p => p && String(p.n || '').trim() && isFinite(p.x) && isFinite(p.y)).map(p => ({ id: planId(p.id),
    o: { kind: 'plan', numero: String(p.n).trim().slice(0, 60), x: Math.round(+p.x), y: Math.round(+p.y), niveau: ['SS', 'R0', 'N1', 'N2', 'N3', 'MA'].includes(p.lv) ? p.lv : 'R0', majPar: me, majLe: now_() } }));
  for (let i = 0; i < L.length; i += 400) {
    const b = F.writeBatch(db); L.slice(i, i + 400).forEach(p => b.set(ref('Clefs', p.id), p.o)); await wrap(b.commit());
  }
  if (L.length > 1) journal('ajout', 'Clefs', '', L.length + ' cylindres posés sur le plan des clefs');
  return L.map(p => Object.assign({ id: p.id }, p.o));
}
export async function clefsPlanDel(ids) {
  if (!me) throw new Error('Connexion nécessaire');
  const L = ids.map(String).filter(id => /^plan_/.test(id));
  for (let i = 0; i < L.length; i += 400) { const b = F.writeBatch(db); L.slice(i, i + 400).forEach(id => b.delete(ref('Clefs', id))); await wrap(b.commit()); }
}
export async function dtList() {
  if (!me) throw new Error('Connexion nécessaire');
  const s = await wrap(F.getDocs(F.collection(db, 'Demandes')));
  return s.docs.map(x => { const d = x.data(); dtCles.set(d.id, x.id);
    return { id: d.id, numero: d.numero, creeLe: d.creeLe, majLe: d.majLe, statut: d.statut, priorite: d.priorite || '', chargeDe: d.chargeDe || '',
      datePrevue: d.datePrevue || '', demandeur: d.demandeur, service: d.service, lieu: d.lieu, intitule: d.intitule, dateDebut: d.dateDebut,
      dateFin: d.dateFin, dateImperative: d.dateImperative, impact: d.impact, budget: d.budget, nbFichiers: dtParse(d.fichiers).length }; });
}
// Statut, priorité, prise en charge, date prévue (sans e-mail au demandeur, comme avant)
export async function dtUpdate(id, item) {
  if (!me) throw new Error('Connexion nécessaire');
  const cle = dtCles.get(String(id));
  if (!cle) throw new Error('Demande introuvable : actualise la liste');
  const r = F.doc(db, 'Demandes', cle);
  const s = await wrap(F.getDoc(r));
  if (!s.exists()) throw new Error('Demande introuvable (supprimée ?)');
  const d = s.data(), up = {};
  ['statut', 'priorite', 'chargeDe', 'datePrevue'].forEach(k => { if (k in item) up[k] = String(item[k] || '').trim().slice(0, 300); });
  if (up.statut && DT_STATUTS.indexOf(up.statut) < 0) throw new Error('Statut inconnu');
  up.majLe = now_(); up.majPar = me;
  const b = F.writeBatch(db);
  b.update(r, up);
  if (up.statut && up.statut !== d.statut) {
    const sid = Array.from(crypto.getRandomValues(new Uint8Array(5)), x => x.toString(16).padStart(2, '0')).join('');
    b.set(F.doc(db, 'Demandes', cle, 'Suivi', sid), { id: sid, demandeId: d.id, date: up.majLe, auteur: me, type: 'statut', texte: up.statut, public: 'oui' });
  }
  await wrap(b.commit());
  return up;
}
