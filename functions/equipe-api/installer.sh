#!/bin/bash
# Installation de la fonction equipe-api (mails + agenda) dans Cloud Shell, en une commande :
#   bash <(curl -s https://raw.githubusercontent.com/Eurexpobatiment/equipe/main/functions/equipe-api/installer.sh)
# Demande le mot de passe de la boîte d'envoi (rien ne s'affiche), crée les secrets puis déploie la fonction.
set -e
gcloud config set project equipe-batiment >/dev/null 2>&1
U='herve.desgranges@gl-events.com'
NOTIF='oceane.oudin@gl-events.com,herve.desgranges@gl-events.com'

if [ "$1" != "--sans-mot-de-passe" ]; then
  read -s -p "Mot de passe Outlook de $U : " P </dev/tty; echo
  [ -n "$P" ] || { echo "Mot de passe vide : arrêt."; exit 1; }
  for s in smtp-user smtp-pass; do
    gcloud secrets describe $s >/dev/null 2>&1 || gcloud secrets create $s --replication-policy=user-managed --locations=europe-west9 >/dev/null
  done
  printf '%s' "$U" | gcloud secrets versions add smtp-user --data-file=- >/dev/null
  printf '%s' "$P" | gcloud secrets versions add smtp-pass --data-file=- >/dev/null
  unset P
  SA=$(gcloud projects describe equipe-batiment --format='value(projectNumber)')-compute@developer.gserviceaccount.com
  for s in smtp-user smtp-pass; do
    gcloud secrets add-iam-policy-binding $s --member=serviceAccount:$SA --role=roles/secretmanager.secretAccessor --quiet >/dev/null
  done
  echo "Secrets enregistrés."
fi

echo "Déploiement de la fonction (2 à 3 minutes)…"
rm -rf ~/equipe && git clone -q --depth 1 https://github.com/Eurexpobatiment/equipe ~/equipe
cd ~/equipe/functions/equipe-api
gcloud functions deploy equipe-api --gen2 --region=europe-west9 --runtime=nodejs22 --source=. --entry-point=api \
  --trigger-http --allow-unauthenticated --memory=256Mi --max-instances=3 --timeout=120s \
  --set-secrets=SMTP_USER=smtp-user:latest,SMTP_PASS=smtp-pass:latest \
  --set-env-vars="^|^MAILS_NOTIF=$NOTIF" --quiet >/dev/null
echo "TERMINÉ : fonction equipe-api en ligne."
