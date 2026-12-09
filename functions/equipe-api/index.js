/* Fonction Firebase « equipe-api » – applis Équipe et Demandes de travaux (Eurexpo)
 * Remplace les derniers usages des scripts Google de ces deux applis (déc. 2026) :
 *  - e-mails : tâche attribuée (Équipe) ; nouvelle demande, message du demandeur, statut / message du Bâtiment (Demandes de travaux),
 *    envoyés par SMTP (boîte Office 365 d'Eurexpo) ;
 *  - agenda des évènements Eurexpo lu sur gl-lyonevents.com (onglet Planning global), gardé 6 h dans Firestore (Cache/agenda).
 * Accès : jeton de connexion Firebase (compte vérifié) ; App Check vérifié s'il est présent (obligatoire si REQUIRE_APP_CHECK=1).
 * Chaque mail n'est envoyé qu'une fois (trace dans Firestore MailsEnvoyes/{clé}, lisible par personne depuis les applis).
 * Secrets (Secret Manager) : smtp-user, smtp-pass. Variables : MAILS_NOTIF (adresses du Bâtiment pour les nouvelles demandes,
 * séparées par des virgules), SMTP_HOST (défaut smtp.office365.com), SMTP_PORT (défaut 587).
 */
const functions = require('@google-cloud/functions-framework');
const admin = require('firebase-admin');
const nodemailer = require('nodemailer');
admin.initializeApp();
const db = admin.firestore();

const ORIGINES = ['https://eurexpobatiment.github.io'];
const PROPRIETAIRE = 'herve.desgranges@gl-events.com';
const URL_EQUIPE = 'https://eurexpobatiment.github.io/equipe/';
const URL_TRAVAUX = 'https://eurexpobatiment.github.io/travaux/';

const err = (m, code) => Object.assign(new Error(m), { code });
const h = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const frD = d => { d = String(d || ''); return /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : d; };
const liste = v => (Array.isArray(v) ? v : String(v || '').split(/[,;]/)).map(x => String(x).trim()).filter(Boolean);
const cleOk = c => { c = String(c || ''); if (!/^[A-Za-z0-9_-]{8,64}$/.test(c)) throw err('Demande inconnue', 400); return c; };
const urlApp = (u, defaut) => /^https:\/\/eurexpobatiment\.github\.io\//.test(String(u || '')) ? String(u).split('#')[0] : defaut;

/* ---------- accès ---------- */
async function compte(req) {
  const m = /^Bearer\s+(.+)$/i.exec(req.get('Authorization') || '');
  if (!m) throw err('Connexion nécessaire', 401);
  let dec;
  try { dec = await admin.auth().verifyIdToken(m[1]); } catch (e) { throw err('Connexion expirée : reconnectez-vous', 401); }
  const email = String(dec.email || '').toLowerCase();
  if (!email || dec.email_verified !== true) throw err('Accès refusé', 403);
  const acc = await db.doc('Acces/' + email).get();
  const membre = email === PROPRIETAIRE || (acc.exists && !!acc.get('nom') && acc.get('actif') !== 'non' && acc.get('role') !== 'Devis seul');
  return { email, membre, nom: acc.exists ? acc.get('nom') || '' : '' };
}
async function appCheck(req) {
  const t = req.get('X-Firebase-AppCheck');
  if (!t) { if (process.env.REQUIRE_APP_CHECK === '1') throw err('Appel non autorisé', 401); return; }
  try { await admin.appCheck().verifyToken(t); } catch (e) { throw err('Appel non autorisé', 401); }
}
/** true la première fois seulement (trace gardée 30 jours, purgée à l'occasion) */
async function uneFois(cle) {
  try { await db.doc('MailsEnvoyes/' + cle.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 140)).create({ le: new Date().toISOString() }); return true; }
  catch (e) { if (e.code === 6 || /already exists/i.test(e.message)) return false; throw e; }
}

/* ---------- envoi ---------- */
let transport = null;
function smtp() {
  if (transport) return transport;
  const user = process.env.SMTP_USER, pass = process.env.SMTP_PASS;
  if (!user || !pass) throw err('Envoi des e-mails non configuré (secrets smtp-user / smtp-pass).', 500);
  transport = nodemailer.createTransport({ host: process.env.SMTP_HOST || 'smtp.office365.com', port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465, requireTLS: true, auth: { user, pass } });
  return transport;
}
// Mails en pause tant que MAILS_ACTIFS n'est pas à 1 (la boîte Outlook GL events refuse l'envoi SMTP, déc. 2026) :
// les applis fonctionnent normalement, simplement sans mail.
async function envoyer(to, sujet, html, texte, nom) {
  if (process.env.MAILS_ACTIFS !== '1') return false;
  const dest = liste(to).filter(a => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a));
  if (!dest.length) return false;
  await smtp().sendMail({ from: { name: nom || 'Bâtiment Eurexpo', address: process.env.SMTP_USER }, to: dest.join(', '), subject: sujet, html, text: texte || undefined });
  return true;
}

/* ---------- Équipe : tâche attribuée (ex-notifyFirebase_ / mailTache_) ---------- */
async function notifierTache(p, qui) {
  if (!qui.membre) throw err('Accès refusé', 403);
  const s = await db.doc('Taches/' + String(p.id || '')).get();
  if (!s.exists) throw err('Tâche introuvable', 404);
  const t = s.data(); t.id = s.id;
  if (t.prive === 'oui' || t.statut === 'Terminé') return { envoyes: 0 };
  const assigne = liste(t.assigne);
  const noms = (Array.isArray(p.nouveaux) ? p.nouveaux : []).map(String).filter(n => assigne.includes(n) && n !== qui.nom);
  if (!noms.length) return { envoyes: 0 };
  const mails = {};
  (await db.collection('Equipe').get()).docs.forEach(d => { const e = d.data(); if (e.actif !== 'non' && e.email) mails[e.nom] = e.email; });
  const lien = urlApp(p.appUrl, URL_EQUIPE) + '#tache=' + encodeURIComponent(t.id);
  let n = 0;
  for (const nom of noms) {
    if (!mails[nom] || !(await uneFois('tache_' + t.id + '_' + Buffer.from(nom).toString('base64url') + '_' + Math.floor(Date.now() / 600000)))) continue;
    const autres = assigne.filter(x => x !== nom);
    const lignes = [['Priorité', t.priorite || 'Normale'], ['Échéance', t.echeance ? frD(t.echeance) : ''], ['Lieu', t.lieu],
      ['Avec', autres.join(', ')], ['Attribuée par', qui.nom || '?']].filter(l => l[1]);
    const html = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#1d2433;max-width:560px">' +
      '<p>Bonjour ' + h(nom) + ',</p><p>Une tâche t\'a été attribuée dans l\'appli Équipe :</p>' +
      '<div style="border:1px solid #d5d9e2;border-left:4px solid #14213d;border-radius:8px;padding:12px 14px;margin:12px 0">' +
      '<div style="font-size:16px;font-weight:bold;margin-bottom:6px">' + h(t.titre) + '</div>' +
      (t.description ? '<div style="white-space:pre-wrap;margin-bottom:8px">' + h(t.description) + '</div>' : '') +
      lignes.map(l => '<div><span style="color:#667">' + l[0] + ' :</span> ' + h(l[1]) + '</div>').join('') +
      '</div><p><a href="' + h(lien) + '" style="background:#14213d;color:#fff;padding:9px 14px;border-radius:8px;text-decoration:none;display:inline-block">Ouvrir la tâche</a></p>' +
      '<p style="color:#889;font-size:12px">Mail automatique de l\'appli Équipe · Eurexpo. Pour ne plus le recevoir, efface ton adresse dans l\'onglet 👥 Équipe.</p></div>';
    const texte = 'Bonjour ' + nom + ',\n\nUne tâche t\'a été attribuée : ' + t.titre + '\n' + (t.description ? t.description + '\n' : '') +
      lignes.map(l => l[0] + ' : ' + l[1]).join('\n') + '\n\nOuvrir : ' + lien;
    if (await envoyer(mails[nom], '[Équipe] Nouvelle tâche : ' + t.titre + (t.echeance ? ' (pour le ' + frD(t.echeance) + ')' : ''), html, texte, 'Appli Équipe Eurexpo')) n++;
  }
  return { envoyes: n };
}

/* ---------- Demandes de travaux (ex-fbNouvelle_ / fbMsgDem_ / fbMail_) ---------- */
function cadre(html) {
  return '<div style="font-family:Arial,sans-serif;font-size:14px;color:#1f2937;max-width:600px">' + html +
    '<p style="color:#6b7280;font-size:12px;margin-top:24px">Message automatique – Demandes de travaux Eurexpo</p></div>';
}
const bouton = (url, txt) => '<p><a href="' + h(url) + '" style="display:inline-block;background:#14213d;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">' + txt + '</a></p>';
const bulle = t => '<p style="background:#f3f4f7;padding:10px;border-radius:6px">' + h(t).replace(/\n/g, '<br>') + '</p>';

async function demande(cle, qui) {
  const s = await db.doc('Demandes/' + cle).get();
  if (!s.exists) throw err('Demande introuvable', 404);
  const d = s.data(); d.cle = cle;
  if (!qui.membre && String(d.compte || '').toLowerCase() !== qui.email) throw err('Accès refusé', 403);
  return d;
}
async function suivi(cle, sid) {
  const s = await db.doc('Demandes/' + cle + '/Suivi/' + String(sid || '')).get();
  if (!s.exists) throw err('Message introuvable', 404);
  return s.data();
}
const lienSuivi = (u, d) => u + '#/suivi/' + d.id + '/' + d.cle;
const lienBat = (u, d) => u + '#/bat/' + d.id;
const recent = (q, h2) => { const t = Date.parse(String(q || '').slice(0, 16) + ':00+01:00'); return !isFinite(t) || Math.abs(Date.now() - t) < (h2 || 2) * 3600000; };

async function dtNouvelle(p, qui) {
  const d = await demande(cleOk(p.cle), qui), u = urlApp(p.appUrl, URL_TRAVAUX);
  if (!recent(d.creeLe, 3) || !(await uneFois('dtnew_' + d.cle))) return { envoye: false };
  const resume = '<table style="border-collapse:collapse;font-size:14px">' +
    [['Demandeur', d.demandeur + (d.service ? ' (' + d.service + ')' : '')], ['Lieu', d.lieu], ['Projet', d.intitule],
     ['Début souhaité', frD(d.dateDebut)], ['Date impérative', frD(d.dateImperative)], ['Impact activité', d.impact]]
      .filter(r => r[1]).map(r => '<tr><td style="padding:3px 12px 3px 0;color:#6b7280">' + r[0] + '</td><td>' + h(r[1]) + '</td></tr>').join('') + '</table>';
  await envoyer(process.env.MAILS_NOTIF, 'Nouvelle demande de travaux ' + d.numero + ' – ' + d.intitule,
    cadre('<p>Une nouvelle demande de travaux vient d\'être déposée.</p>' + resume + bouton(lienBat(u, d), 'Ouvrir la demande')));
  await envoyer(d.email, 'Demande de travaux ' + d.numero + ' bien reçue',
    cadre('<p>Bonjour ' + h(d.demandeur) + ',</p><p>Votre demande « ' + h(d.intitule) + ' » a bien été transmise au service Bâtiment sous le numéro <b>' + h(d.numero) + '</b>.</p>' +
      '<p>Vous pouvez suivre son avancement, ajouter des pièces jointes ou échanger avec le service Bâtiment ici :</p>' + bouton(lienSuivi(u, d), 'Suivre ma demande')));
  return { envoye: true };
}
async function dtMessageDemandeur(p, qui) {
  const cle = cleOk(p.cle), d = await demande(cle, qui), s = await suivi(cle, p.sid), u = urlApp(p.appUrl, URL_TRAVAUX);
  if (s.type !== 'demandeur' || !recent(s.date) || !(await uneFois('dtmsg_' + cle + '_' + p.sid))) return { envoye: false };
  await envoyer(process.env.MAILS_NOTIF, 'Demande ' + d.numero + ' : message de ' + d.demandeur, cadre(bulle(s.texte) + bouton(lienBat(u, d), 'Ouvrir la demande')));
  return { envoye: true };
}
async function dtMailBatiment(p, qui) {
  if (!qui.membre) throw err('Accès refusé', 403);
  const cle = cleOk(p.cle), d = await demande(cle, qui), s = await suivi(cle, p.sid), u = urlApp(p.appUrl, URL_TRAVAUX);
  if (s.public !== 'oui' || !d.email || !recent(s.date) || !(await uneFois('dtmail_' + cle + '_' + p.sid))) return { envoye: false };
  if (s.type === 'statut') {
    const i = String(s.texte || '').indexOf(' — '), msg = i >= 0 ? s.texte.slice(i + 3) : '';
    await envoyer(d.email, 'Demande ' + d.numero + ' : ' + d.statut,
      cadre('<p>Bonjour ' + h(d.demandeur) + ',</p><p>Votre demande « ' + h(d.intitule) + ' » est passée au statut <b>' + h(d.statut) + '</b>.</p>' +
        (msg ? bulle(msg) : '') + bouton(lienSuivi(u, d), 'Voir ma demande')));
  } else if (s.type === 'batiment') {
    await envoyer(d.email, 'Demande ' + d.numero + ' : nouveau message du service Bâtiment',
      cadre('<p>Bonjour ' + h(d.demandeur) + ',</p>' + bulle(s.texte) + bouton(lienSuivi(u, d), 'Répondre')));
  } else return { envoye: false };
  return { envoye: true };
}

/* ---------- Agenda des évènements Eurexpo (ex-agenda_ du script Équipe) ---------- */
const SITE = 'https://www.gl-lyonevents.com';
const MOIS = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12 };
const texte = x => String(x).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|&apos;/g, '’')
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n))
  .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();
async function lirePage(url) { const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (Eurexpo Batiment)' } }); return r.status === 200 ? r.text() : null; }

async function agenda(forcer) {
  const ref = db.doc('Cache/agenda'), c = await ref.get();
  if (!forcer && c.exists && Date.now() - Date.parse(c.get('le')) < 6 * 3600000) return c.get('liste') || [];
  const list = [], vus = {};
  for (let page = 0; page < 8; page++) {
    const html = await lirePage(SITE + '/fr/agenda?page=' + page);
    if (!html) break;
    const blocs = html.split('views-row').slice(1);
    if (!blocs.length) break;
    let nouveaux = 0;
    blocs.forEach(b => {
      const lien = b.match(/href="(\/fr\/eurexpo-lyon\/[^"#?]+)"/), t = b.match(/<h2[^>]*>([\s\S]*?)<\/h2>/);
      if (!lien || !t || vus[lien[1]]) return;
      vus[lien[1]] = 1; nouveaux++;
      list.push({ url: SITE + lien[1], nom: texte(t[1]), dates: texte((b.match(/text-primary[^>]*>([\s\S]*?)<\/span>/) || [])[1] || '') });
    });
    if (!nouveaux) break;
  }
  const pages = [];
  for (let i = 0; i < list.length; i += 6) pages.push(...await Promise.all(list.slice(i, i + 6).map(e => lirePage(e.url).catch(() => null))));
  const auj = new Date();
  const out = list.map((e, i) => {
    let d0 = '', d1 = '', type = '', horaires = '';
    if (pages[i]) {
      const tx = texte(pages[i].replace(/<(br|\/div|\/p|\/h\d|\/span|\/li)[^>]*>/gi, '\n'));
      const dd = [], k = tx.indexOf('Date de début');
      (k >= 0 ? tx.slice(k, k + 200) : '').replace(/(\d{1,2})(?:er)?\s+([a-zéèûô]+)\s+(\d{4})/gi, (m, j, mo, a) => {
        const n = MOIS[mo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')];
        if (n && dd.length < 2) dd.push(a + '-' + ('0' + n).slice(-2) + '-' + ('0' + j).slice(-2));
        return m;
      });
      d0 = dd[0] || ''; d1 = dd[1] || d0;
      const kl = tx.indexOf('Entité lieu liée');
      const ty = (kl >= 0 ? tx.slice(Math.max(0, kl - 300), kl) : '').match(/Salon professionnel|Salon grand public|Congrès|Concert|Évènement d'entreprise|Exposition culturelle/gi);
      type = ty ? ty[ty.length - 1] : '';
      const ho = tx.match(/Horaires\s*\n+\s*([^\n]+)/);
      horaires = ho ? ho[1].trim().slice(0, 200) : '';
    }
    if (!d0) {
      const m = (e.dates.match(/\d{2}\/\d{2}/g) || []).map(x => {
        const j = +x.slice(0, 2), mo = +x.slice(3, 5); let a = auj.getFullYear(); if (mo < auj.getMonth() - 1) a++;
        return a + '-' + ('0' + mo).slice(-2) + '-' + ('0' + j).slice(-2);
      });
      d0 = m[0] || ''; d1 = m[1] || d0;
      if (d1 < d0) d1 = (+d1.slice(0, 4) + 1) + d1.slice(4);
    }
    return { nom: e.nom, d0, d1, type, horaires, url: e.url };
  }).filter(e => e.d0);
  if (out.length) await ref.set({ le: new Date().toISOString(), liste: out });
  else if (c.exists) return c.get('liste') || [];
  return out;
}

/* ---------- point d'entrée ---------- */
functions.http('api', async (req, res) => {
  const origine = req.get('Origin') || '';
  if (ORIGINES.includes(origine)) { res.set('Access-Control-Allow-Origin', origine); res.set('Vary', 'Origin'); }
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Firebase-AppCheck');
  res.set('Access-Control-Max-Age', '3600');
  if (req.method === 'OPTIONS') return res.status(204).send('');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Méthode non autorisée' });
  try {
    await appCheck(req);
    const qui = await compte(req);
    let p = req.body; if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = {}; } }
    p = p || {};
    let data;
    switch (p.action) {
      case 'notify': data = await notifierTache(p, qui); break;
      case 'agenda': if (!qui.membre) throw err('Accès refusé', 403); data = await agenda(!!p.forcer); break;
      case 'dt-nouvelle': data = await dtNouvelle(p, qui); break;
      case 'dt-message': data = await dtMessageDemandeur(p, qui); break;
      case 'dt-mail': data = await dtMailBatiment(p, qui); break;
      case 'essai': // mail d'essai, au propriétaire seulement
        if (qui.email !== PROPRIETAIRE) throw err('Accès refusé', 403);
        if (process.env.MAILS_ACTIFS !== '1') { data = { envoye: false, raison: 'mails en pause (MAILS_ACTIFS)' }; break; }
        await envoyer(PROPRIETAIRE, 'Essai des mails des applis Eurexpo', cadre('<p>Si tu lis ce mail, l\'envoi par la fonction Firebase equipe-api fonctionne.</p>'));
        data = { envoye: true }; break;
      default: throw err('Action inconnue', 400);
    }
    res.json({ ok: true, data });
  } catch (e) {
    if (!e.code || e.code >= 500) console.error(e);
    res.status(typeof e.code === 'number' && e.code >= 400 && e.code < 600 ? e.code : 500).json({ ok: false, error: e.message || String(e) });
  }
});
