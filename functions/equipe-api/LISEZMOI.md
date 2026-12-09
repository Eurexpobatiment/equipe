# Fonction Firebase « equipe-api »

Remplace les derniers usages des scripts Google des applis **Équipe** et **Demandes de travaux** (déc. 2026) :

- **E-mails**, envoyés par SMTP depuis une boîte Office 365 d'Eurexpo :
  - tâche attribuée (appli Équipe) : `{ action: 'notify', id, nouveaux }` ;
  - nouvelle demande de travaux (accusé au demandeur + alerte au Bâtiment) : `{ action: 'dt-nouvelle', cle }` ;
  - message du demandeur → Bâtiment : `{ action: 'dt-message', cle, sid }` ;
  - statut ou message du Bâtiment → demandeur : `{ action: 'dt-mail', cle, sid }`.
- **Agenda Eurexpo** (site gl-lyonevents.com) pour le Planning global : `{ action: 'agenda' }`, gardé 6 h dans Firestore `Cache/agenda`.

> **Mails en pause (déc. 2026)** : la boîte Outlook GL events refuse l'envoi SMTP (erreur 535 5.7.139). La fonction n'envoie
> rien tant que la variable `MAILS_ACTIFS` ne vaut pas `1` ; les applis marchent normalement, sans mail.

Accès : jeton de connexion Firebase (compte vérifié). Mails du Bâtiment et agenda : membres de l'appli Équipe seulement.
App Check vérifié s'il est présent (`REQUIRE_APP_CHECK=1` pour l'exiger). Un même mail n'est jamais envoyé deux fois
(trace dans Firestore `MailsEnvoyes`, invisible des applis).

- Région : europe-west9 (Paris) · URL : https://europe-west9-equipe-batiment.cloudfunctions.net/equipe-api
- Secrets : `smtp-user` (adresse de la boîte d'envoi), `smtp-pass` (son mot de passe, ou mot de passe d'application).
- Variable `MAILS_NOTIF` : adresses du Bâtiment prévenues des nouvelles demandes (séparées par des virgules ; reprendre
  la propriété `EMAILS_NOTIF` de l'ancien script « Demandes de travaux »).
- Autre serveur SMTP que smtp.office365.com:587 : variables `SMTP_HOST`, `SMTP_PORT`.

> Office 365 : la boîte d'envoi doit avoir l'**authentification SMTP** autorisée (Centre d'administration Microsoft 365 ›
> Utilisateurs › la boîte › Courrier › Gérer les applications de courrier › « SMTP authentifié »). C'est souvent coupé par
> défaut : à demander au service informatique si besoin.

## Mise en place (une fois, dans Cloud Shell du projet equipe-batiment)

1. Secrets (les valeurs sont demandées et ne s'affichent pas) :
```
gcloud config set project equipe-batiment
read -p 'Adresse de la boîte d envoi : ' U && read -s -p 'Mot de passe : ' P && echo && for s in smtp-user smtp-pass; do gcloud secrets describe $s >/dev/null 2>&1 || gcloud secrets create $s --replication-policy=user-managed --locations=europe-west9; done && printf '%s' "$U" | gcloud secrets versions add smtp-user --data-file=- && printf '%s' "$P" | gcloud secrets versions add smtp-pass --data-file=- ; unset U P
SA=$(gcloud projects describe equipe-batiment --format='value(projectNumber)')-compute@developer.gserviceaccount.com; for s in smtp-user smtp-pass; do gcloud secrets add-iam-policy-binding $s --member=serviceAccount:$SA --role=roles/secretmanager.secretAccessor --quiet >/dev/null; done; echo OK
```

2. Déploiement (même commande pour les mises à jour ; remplacer les adresses de `MAILS_NOTIF`) :
```
rm -rf ~/equipe && git clone -q --depth 1 https://github.com/Eurexpobatiment/equipe ~/equipe && cd ~/equipe/functions/equipe-api && gcloud functions deploy equipe-api --gen2 --region=europe-west9 --runtime=nodejs22 --source=. --entry-point=api --trigger-http --allow-unauthenticated --memory=256Mi --max-instances=3 --timeout=120s --set-secrets=SMTP_USER=smtp-user:latest,SMTP_PASS=smtp-pass:latest --set-env-vars='^|^MAILS_NOTIF=prenom.nom@gl-events.com,autre@gl-events.com'
```

Changer le mot de passe de la boîte plus tard :
```
read -s -p 'Mot de passe : ' P && echo && printf '%s' "$P" | gcloud secrets versions add smtp-pass --data-file=- ; unset P; gcloud run services update equipe-api --region=europe-west9 --update-labels=maj=$(date +%s) --quiet
```
