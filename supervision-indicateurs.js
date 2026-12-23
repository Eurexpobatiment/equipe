/* Supervision Eurexpo : les indicateurs du cahier des charges (62 + 5 ajoutés pour les réserves des rapports).
 * Recopiés du Sheet « Supervision – Cahier des charges des indicateurs » (révision 8, 09/12/2026) :
 * https://claude.ai/artifact/9XiyderkiVro763ztdwcP1
 * Ce fichier est le paramétrage de la supervision : modifier une ligne ici (seuil, porteur, priorité…) change l'écran.
 *
 * lien : ce que l'appli sait en dire aujourd'hui
 *   'direct'   : la source est dans l'appli → l'indicateur peut passer au vert, avec la preuve de ce qui a été contrôlé
 *   'indirect' : l'appli ne voit que des signalements (tickets, demandes, tâches…) → rouge ou orange s'il y en a,
 *                sinon gris « non vérifiable » : l'absence de ticket ne prouve pas que l'équipement va bien
 *   'aucune'   : source pas encore reliée → gris « à brancher »
 * tab : onglet de l'appli ouvert par « Ouvrir la source »
 * ext : lecture d'une autre appli nécessaire (conso, cpt, tickets, demandes, temp, devis) */
export const MODULES = [
  { id: 'trs', l: 'Temps réel sécurité', i: '🔥' },
  { id: 'trt', l: 'Temps réel technique', i: '⚙️' },
  { id: 'ene', l: 'Énergie', i: '⚡' },
  { id: 'inc', l: 'Incidents', i: '🚨' },
  { id: 'it', l: 'Réseau IT', i: '🖧' },
  { id: 'bud', l: 'Budget', i: '💶' },
  { id: 'pla', l: 'Planning événements', i: '🎪' },
  { id: 'sur', l: 'Sûreté et nuisances', i: '🛡️' },
  { id: 'con', l: 'Conformité', i: '📑' },
  { id: 'edl', l: 'État des lieux', i: '📋' }
];

const I = (n, mod, lib, seuil, porteur, prio, penal, freq, source, preuve, tab, lien, ext) =>
  ({ n, mod, lib, seuil, porteur, prio, penal, freq, source, preuve, tab, lien, ext: ext || '' });

export const INDICATEURS = [
  I(1, 'trs', 'Alarmes feu et déclenchements de détection', 'Tout déclenchement', 'Exploitant (PC sécurité, SSIAP)', 'Socle', true, 'Temps réel', 'Ticketing + Documents (export journal ECS)', 'Extrait du journal ECS horodaté : zone, heure, levée de doute, agent SSIAP, cause', 'Tickets', 'indirect', 'tickets'),
  I(2, 'trs', 'Dérangements et défauts du SSI (alimentation, liaisons)', 'Tout défaut non acquitté sous 30 min', 'Exploitant + mainteneur SSI', 'Socle', true, 'Temps réel', 'Ticketing + Demandes (intervention mainteneur SSI)', "Défaut horodaté, heure d'acquittement, bon d'intervention du mainteneur", 'Tickets', 'indirect', 'tickets'),
  I(3, 'trs', 'Zones de détection mises hors service', 'Zone hors service > 4 h sans mesure compensatoire tracée', 'Exploitant ; organisateur informé', 'Socle', true, 'Temps réel', 'Ticketing + Régie évènementielle (salon en montage)', 'Zones hors service, durée, rondes compensatoires tracées, salon concerné', 'Tickets', 'indirect', 'tickets'),
  I(4, 'trs', 'DAS pas en position de sécurité après déclenchement', 'Tout DAS non revenu en position', 'Exploitant + mainteneur SSI', 'Socle', true, 'Temps réel', 'Ticketing + Demandes', 'Liste des DAS, heure de réarmement, intervention', 'Tickets', 'indirect', 'tickets'),
  I(5, 'trs', "Sprinkler : vannes, pression, motopompes, réserve d'eau", 'Toute vanne fermée ou pression sous le seuil du poste', 'Exploitant + mainteneur sprinkler', 'Socle', true, 'Temps réel', 'Documents (rapports sprinkler) + Ticketing', 'Relevé du poste de contrôle (vannes, pression, pompes), dernier rapport de vérification', 'Tickets', 'indirect', 'tickets'),
  I(6, 'trs', 'Désenfumage : défauts des ouvrants et ventilateurs', 'Tout défaut', 'Exploitant + mainteneur', 'Socle', true, 'Temps réel', 'Demandes + Ticketing', "Défaut, ouvrant ou ventilateur concerné, bon d'intervention", 'Demandes', 'indirect', 'tickets'),
  I(7, 'trs', 'Issues de secours verrouillées, maintenues ouvertes ou forcées', "Toute anomalie > 5 min pendant l'ouverture au public", 'Exploitant (SSIAP) ; organisateur pour les stands qui encombrent', 'Socle', true, 'Temps réel', 'Ticketing + Régie évènementielle (salon ouvert)', "Porte, heure, photo de ronde, levée de doute (pas d'image nominative)", 'Tickets', 'indirect', 'tickets'),
  I(8, 'trs', 'Effectif présent par hall ou salle / effectif admissible', 'Alerte à 85 %, filtrage à 95 %', 'Organisateur (filtrage) + exploitant', 'Socle', true, 'Toutes les 5 min', 'Régie évènementielle (effectif déclaré) + comptage', "Effectif admissible du hall, effectif déclaré par l'organisateur, dernier comptage horodaté", 'Regie', 'aucune'),
  I(9, 'trs', 'Effectif SSIAP présent / effectif requis', 'Tout écart négatif', 'Toi (exploitant) + prestataire de sécurité', 'Socle', true, 'À chaque prise de poste', 'Équipe (planning SSIAP)', 'Planning de la prise de poste, qualifications, écart au requis', 'Equipe', 'aucune'),
  I(10, 'trt', 'Ascenseurs et monte-charges : défauts, personne bloquée', 'Personne bloquée : immédiat ; panne > 2 h', 'Mainteneur ascenseurs', 'Socle', true, 'Temps réel', 'Demandes + Ticketing', "Heure de l'appel téléalarme, heure de libération, bon du mainteneur", 'Tickets', 'indirect', 'tickets'),
  I(11, 'trt', 'Groupes électrogènes et TGBT : défauts, essais', 'Tout défaut ; essai périodique non réalisé', 'Exploitant + mainteneur', 'Socle', true, 'Temps réel', "Départs électriques + Documents (carnet d'essais)", 'Date et résultat du dernier essai en charge, défaut horodaté', 'Elec', 'indirect', 'tickets'),
  I(12, 'trt', "Températures de l'eau chaude sanitaire (légionelle)", 'Sous le seuil réglementaire au point de mise en distribution', 'Exploitant', 'Phase 2', true, 'Horaire', "Températures halls (à étendre à l'ECS)", 'Courbe par point de mesure, seuil appliqué, date du dernier relevé', 'Temp', 'aucune'),
  I(13, 'trt', "Qualité de l'air en salle pleine (CO2)", "Seuil à fixer avec le bureau d'études", 'Exploitant', 'Phase 2', false, 'Toutes les 15 min', 'Températures halls (à étendre au CO2)', 'Mesure par hall horodatée, seuil appliqué', 'Temp', 'aucune'),
  I(14, 'trt', 'Vigilance météo et vent mesuré', 'Rafales au seuil fixé pour les structures temporaires', 'Organisateur (structures) + exploitant', 'Socle', true, 'Temps réel', 'Mémo vigilance + Veille sûreté', "Bulletin Météo-France, mesure de l'anémomètre, seuil de la structure concernée", 'Memo', 'indirect'),
  I(15, 'ene', 'Courbe de charge électrique par hall et sous-compteur', 'Écart > 15 % par rapport au profil attendu', 'Exploitant (énergie)', 'Socle', false, 'Pas de 10 min', 'Consommations halls', 'Courbe par hall et sous-compteur, profil attendu selon la phase', 'Conso', 'direct', 'conso'),
  I(16, 'ene', 'Puissance appelée / puissance souscrite', '95 % de la puissance souscrite', "Exploitant + fournisseur d'énergie", 'Socle', false, 'Pas de 10 min', 'Consommations halls + Départs électriques', 'Pointe appelée horodatée et puissance souscrite', 'Conso', 'aucune'),
  I(17, 'ene', 'Talon nocturne des halls vides', '+20 % par rapport à la référence', 'Exploitant (énergie)', 'Phase 2', false, 'Quotidienne', 'Consommations halls', 'Talon de la nuit, référence, hall en cause', 'Conso', 'aucune'),
  I(18, 'ene', "Débit d'eau la nuit (fuite)", 'Débit nocturne au-dessus du seuil fixé', 'Exploitant', 'Phase 2', false, 'Horaire', 'Relevés compteurs', 'Deux index horodatés et débit calculé', 'Compteurs', 'direct', 'cpt'),
  I(19, 'ene', 'Atterrissage de fin de mois (kWh et €)', 'Écart > ±5 % par rapport au budget du mois', 'Toi + contrôle de gestion', 'Socle', false, 'Quotidienne', 'Consommations halls + Budget', 'Réel cumulé, prévision, hypothèses de planning retenues', 'Compteurs', 'indirect', 'cpt'),
  I(20, 'ene', 'Part refacturable aux organisateurs', 'Écart entre consommé et refacturé > 10 %', 'Exploitant + direction commerciale', 'Phase 2', false, 'Par événement', 'Relevés compteurs + Régie évènementielle', 'Index de début et de fin de salon par branchement, montant refacturé', 'Conso', 'direct', 'conso'),
  I(21, 'ene', 'Trajectoire du décret tertiaire', 'Retard sur la trajectoire de réduction', 'Toi', 'Phase 2', false, 'Annuelle', 'Documents (attestation OPERAT)', 'Attestation annuelle OPERAT et trajectoire', 'Docs', 'aucune'),
  I(22, 'inc', 'Fiche flash incident (N1 à N4)', 'Diffusion N3/N4 en moins de 30 min', 'Exploitant (PC sécurité) ; toi pour N3/N4', 'Socle', true, "À l'événement", 'Ticketing + Mémo vigilance', 'Fiche flash, heure de diffusion, destinataires', 'Tickets', 'aucune'),
  I(23, 'inc', "Rappel de déclaration d'accident du travail", "48 h après l'accident", 'Employeur de la victime (GL events ou prestataire)', 'Socle', true, "À l'événement", 'Ticketing (rappel) ; détail RH hors appli', "Date de l'accident et date de déclaration, sans donnée de santé", 'Tickets', 'aucune'),
  I(24, 'inc', "Accident mortel : information de l'inspection du travail", "12 h après l'accident", 'Employeur de la victime', 'Socle', true, "À l'événement", 'Ticketing (rappel) ; détail RH hors appli', "Date et heure de l'information de l'inspection du travail", 'Tickets', 'aucune'),
  I(25, 'inc', 'Incidents récurrents et délai de clôture', 'Même cause 3 fois en 30 jours', 'Toi', 'Phase 2', false, 'Mensuelle', 'Ticketing', 'Liste des occurrences de la même cause sur 30 jours', 'Tickets', 'aucune'),
  I(26, 'it', 'Disponibilité des liens opérateurs et bascule', 'Coupure ou bascule sur le lien de secours', 'DSI', 'Socle', false, 'Temps réel', 'Hors appli (supervision DSI) : capture déposée dans Documents', 'Ticket ou capture de la supervision DSI horodatée', 'Docs', 'aucune'),
  I(27, 'it', 'Charge du Wi-Fi visiteurs et exposants', 'Charge > 80 % sur une zone', 'DSI ou prestataire réseau événementiel', 'Phase 2', false, 'Toutes les 5 min', 'Hors appli (contrôleur Wi-Fi) : capture déposée dans Documents', 'Capture de charge par zone horodatée', 'Docs', 'aucune'),
  I(28, 'it', 'Équipements de sûreté hors ligne (caméras, lecteurs, interphonie, PTI)', 'Tout équipement hors ligne > 15 min', 'DSI + exploitant (sûreté)', 'Socle', true, 'Temps réel', 'Ticketing + Travaux (ex. caméra entrée Ouest)', 'Équipement, durée hors ligne, ronde compensatoire, travaux en cours', 'Travaux', 'indirect', 'tickets'),
  I(29, 'it', 'Stockage des enregistreurs vidéo', 'Occupation > 85 % ou durée de conservation réduite', 'DSI', 'Phase 2', false, 'Quotidienne', 'Hors appli (enregistreurs vidéo, DSI)', 'Taux d\'occupation et durée de conservation effective', 'Docs', 'aucune'),
  I(30, 'it', 'Terminaux de contrôle des billets aux entrées', "Terminal hors ligne pendant l'ouverture", 'Organisateur ou prestataire billetterie', 'Phase 2', false, 'Temps réel', 'Régie évènementielle (signalement organisateur)', "Signalement horodaté de l'organisateur ou du prestataire billetterie", 'Regie', 'aucune'),
  I(31, 'it', 'Alertes de cybersécurité (SOC)', 'Toute alerte critique, en priorité sur les réseaux de sûreté', 'DSI groupe', 'Socle', false, 'Temps réel', 'Hors appli (SOC groupe)', "Référence de l'alerte SOC et heure de prise en compte", 'Docs', 'aucune'),
  I(32, 'bud', 'OPEX Eurexpo par poste : budget, engagé, réalisé', 'Écart > 5 % sur un poste', 'Toi + contrôle de gestion', 'Socle', false, 'Mensuelle', 'Budget', 'Ligne budgétaire, code EBMS, bon de commande, engagé, facturé', 'Budget', 'direct'),
  I(33, 'bud', 'CAPEX par projet : voté, engagé, réalisé, reste à engager', 'Dépassement > 5 % ou glissement du planning', "Toi + maîtrise d'œuvre", 'Socle', false, 'Mensuelle', 'Suivi projets + Budget', 'Fiche projet : voté, engagé, réalisé, planning', 'Projets', 'direct'),
  I(34, 'bud', 'Atterrissage budgétaire annuel', 'Écart > 3 % sur le total Eurexpo', 'Toi + contrôle de gestion', 'Socle', false, 'Mensuelle', 'Budget', 'Détail réalisé + engagé + prévision par ligne', 'Budget', 'direct'),
  I(35, 'bud', "Ratios par m² et par jour d'exploitation", '', 'Toi', 'Phase 2', false, 'Trimestrielle', 'Budget + Planning global', "Calcul détaillé : m², jours d'exploitation, période", 'Budget', 'aucune'),
  I(36, 'pla', 'Événements du jour et de la semaine par hall', '', 'Organisateur + direction commerciale / exploitation', 'Socle', false, 'Quotidienne', 'Planning global + Régie évènementielle', 'Fiche salon : halls, phases, horaires, effectif attendu', 'Surete', 'direct'),
  I(37, 'pla', "Statut du dossier sécurité de l'organisateur", "Dossier incomplet à J-15 de l'ouverture", 'Organisateur + son chargé de sécurité', 'Socle', true, 'Quotidienne', 'Régie évènementielle + Documents', 'Dossier reçu (date), avis du chargé de sécurité', 'Regie', 'aucune'),
  I(38, 'pla', 'Plans de prévention, PGC et PPSPS reçus', 'Document absent au démarrage du montage', 'Toi + organisateur ; coordinateur SPS mandaté par l\'organisateur', 'Socle', true, 'Par événement', 'Documents + Régie évènementielle', 'Plan de prévention signé, PGC, PPSPS reçus, dates', 'Docs', 'aucune'),
  I(39, 'pla', 'Coactivité (montage pendant une ouverture au public, plusieurs événements)', 'Toute coactivité détectée', 'Toi + organisateurs', 'Socle', true, 'Quotidienne', 'Régie + Travaux + Planning global', 'Croisement salon × travaux par hall et par jour', 'Surete', 'direct'),
  I(40, 'pla', "Risques particuliers de l'événement", 'Tout risque déclaré non traité', 'Organisateur', 'Socle', true, 'Par événement', 'Régie évènementielle + Documents', "Déclaration de l'organisateur et mesure validée", 'Regie', 'aucune'),
  I(41, 'sur', 'Note de risque par événement', 'Rouge à partir de 10, orange à partir de 7 (à calibrer)', 'Toi (validation humaine)', 'Socle', true, 'Quotidienne', 'Veille sûreté (bulletin rattaché au salon)', 'Facteurs et poids de la note, validation humaine (nom, date)', 'Surete', 'aucune'),
  I(42, 'sur', "Grands événements concomitants de l'agglomération", 'Événement de plus de 10 000 personnes le même jour', 'Toi (veille)', 'Socle', false, 'Hebdomadaire', 'Veille sûreté', 'Bulletin de veille avec sa source', 'Surete', 'direct'),
  I(43, 'sur', 'Grèves et perturbations des transports', 'Préavis ou perturbation annoncée', 'Toi ; organisateur informe son public', 'Socle', false, 'Quotidienne', 'Veille sûreté', 'Bulletin de veille avec sa source', 'Surete', 'direct'),
  I(44, 'sur', 'Manifestations déclarées et arrêtés préfectoraux', "Manifestation sur un axe d'accès ou à proximité", 'Toi, en lien avec la préfecture et la DIPN du Rhône', 'Socle', false, 'Quotidienne', 'Veille sûreté', 'Arrêté préfectoral ou message de la DIPN du Rhône', 'Surete', 'direct'),
  I(45, 'sur', 'Travaux de voirie et coupures programmées', "Fermeture d'un axe d'accès ou coupure pendant un événement", 'Toi', 'Phase 2', false, 'Hebdomadaire', 'Veille sûreté + Travaux', "Avis de la Métropole, d'Enedis ou du gestionnaire de l'eau", 'Surete', 'direct'),
  I(46, 'sur', 'Posture Vigipirate et alertes de la DIPN', 'Changement de posture ou alerte reçue', 'Toi', 'Socle', true, "À l'événement", 'Veille sûreté (synthèse)', "Posture SGDSN en vigueur et date de prise d'effet", 'Surete', 'direct'),
  I(47, 'sur', 'Veille en sources ouvertes (appels à manifester, contre-événements)', 'Menace visant un événement accueilli', 'Toi', 'Phase 2', false, 'Quotidienne', 'Veille sûreté', 'Lien vers la source ouverte et date de capture', 'Surete', 'direct'),
  I(48, 'sur', 'Renforts de sûreté (agents, palpations)', 'Renfort prévu inférieur au besoin issu de la note de risque', 'Organisateur + son prestataire de sûreté', 'Socle', true, 'Par événement', 'Régie évènementielle + Documents', 'Effectif contractuel vs besoin issu de la note de risque, cartes CNAPS', 'Regie', 'aucune'),
  I(49, 'con', 'Échéances des vérifications périodiques', 'J-60 et J-30 ; retard', 'Toi + organismes et techniciens compétents', 'Socle', true, 'Quotidienne', 'Gestion conformité (échéances DESP) + Tâches + Documents', 'Dernier rapport de vérification, date de la prochaine échéance', 'Conformite', 'indirect'),
  I(50, 'con', 'Observations non levées, par criticité et ancienneté', 'Observation de priorité haute, ou ouverte depuis plus de 90 jours', 'Toi + prestataires', 'Socle', true, 'Hebdomadaire', 'Gestion conformité › Réserves des rapports', 'Rapport source, observation, priorité, statut, date de levée', 'Conformite', 'direct'),
  I(51, 'con', 'Prescriptions de la commission de sécurité', "Prescription non levée à l'échéance fixée (à surveiller 30 jours avant)", 'Toi', 'Socle', true, 'Mensuelle', 'Gestion conformité › Réserves des rapports (rapport « Commission de sécurité ») + Documents (PV)', 'PV, prescriptions, échéance, preuve de levée', 'Conformite', 'direct'),
  I(52, 'con', 'Validité des recyclages SSIAP, SST, habilitations électriques, CACES', 'Échéance à J-60', 'Toi + prestataire de sécurité', 'Phase 2', true, 'Mensuelle', 'Équipe', 'Date de validité de chaque titre', 'Equipe', 'aucune'),
  I(53, 'con', 'Attestations de vigilance URSSAF des prestataires', 'Attestation de plus de 6 mois', 'Toi + achats', 'Socle', true, 'Mensuelle', 'Documents', 'Attestation datée', 'Docs', 'aucune'),
  I(54, 'con', 'Cartes professionnelles CNAPS des agents de sécurité', 'Carte expirée ou absente', 'Prestataire de sécurité ; contrôle par toi', 'Socle', true, 'Par événement', 'Documents (listes du prestataire)', 'Numéro de carte et date de validité', 'Docs', 'aucune'),
  I(55, 'con', "Mise à jour du document unique d'évaluation des risques", "Plus d'un an sans mise à jour", 'Employeur (toi pour ton périmètre, selon ta délégation)', 'Phase 2', true, 'Annuelle', 'Documents', 'Version datée du DUERP', 'Docs', 'aucune'),
  I(56, 'ene', 'Consommation de gaz et atterrissage de fin de mois', 'Écart > ±5 % par rapport au budget du mois', 'Exploitant (énergie) + fournisseur de gaz', 'Socle', false, 'Quotidienne (index horaire si télérelevé)', 'Relevés compteurs + Consommations halls', 'Index GRDF, DJU, prévision du mois', 'Compteurs', 'indirect', 'cpt'),
  I(57, 'edl', 'EDL en cours : entrées, intermédiaires et sorties planifiés ou à confirmer (jour et semaine)', 'EDL non confirmé à J-2 ; EDL non réalisé à l\'heure prévue', 'Toi (équipe bâtiment) ; organisateur pour la présence client', 'Socle', false, 'Temps réel (synchronisé avec la Régie)', 'Régie évènementielle (fiches EDL) + Planning global', 'Fiche EDL : salon, type, date et heure, halls, fait par, coordinateur, état de confirmation, présence client, statut', 'Regie', 'direct'),
  I(58, 'edl', 'EDL par lot : réserves de sortie ventilées par lot de remise en état et par hall', 'Réserve sans devis à J+7 après la sortie ; devis non accepté à J+15', 'Toi + prestataires des lots ; organisateur pour l\'acceptation du devis ; direction commerciale pour la refacturation', 'Socle', false, 'Quotidienne', 'Devis EDL (BatiScript, réserves des salons) + Régie évènementielle', 'Photos et description de chaque réserve, lot, hall, devis chiffré, statut du devis', 'Devis', 'direct', 'devis'),
  I(59, 'edl', 'EDL clôturés : sortie faite sans réserve, ou réserves levées et refacturées', 'EDL avec réserves non clôturé à J+30', 'Toi + direction commerciale (refacturation)', 'Socle', false, 'Hebdomadaire', 'Régie évènementielle + Devis EDL', "PV d'EDL de sortie, photos, devis accepté, date de levée des réserves, facture", 'Regie', 'direct', 'devis'),
  I(60, 'edl', 'Enchaînement sortie / entrée sur un même hall', "EDL de sortie non clôturé moins de 24 h avant l'EDL d'entrée suivant", 'Toi ; organisateurs des deux salons informés', 'Socle', false, 'Quotidienne', 'Régie évènementielle + Planning global', 'Les deux fiches EDL du hall côte à côte avec leurs statuts', 'Regie', 'direct'),
  I(61, 'edl', 'EDL par hall : état de chaque hall et cumul des réserves par hall', "Hall occupé sans EDL d'entrée fait ; même type de réserve sur un hall 3 fois en 6 mois", 'Toi (équipe bâtiment)', 'Socle', false, 'Temps réel (synchronisé avec la Régie)', 'Régie évènementielle (champ Halls / zones des fiches EDL) + Devis EDL', 'Dernière fiche EDL du hall, salon en place, réserves ouvertes, historique des réserves du hall', 'Regie', 'direct', 'devis'),
  I(62, 'edl', "EDL par salon : avancement des EDL d'un salon, réserves et montant refacturé", 'Salon terminé avec EDL de sortie non fait à J+1 ; réserves non refacturées à J+30', 'Toi + direction commerciale (refacturation) ; organisateur pour le PV et le devis', 'Socle', false, 'Quotidienne', 'Régie évènementielle + Devis EDL', 'Toutes les fiches EDL du salon, PV, réserves par lot et par hall, devis et refacturation', 'Regie', 'direct', 'devis'),
  // Ajoutés le 11/12/2026 : indicateurs tirés de Gestion conformité › Réserves des rapports (à reporter dans le Sheet du cahier des charges)
  I(63, 'con', 'Réserves des rapports à échéance de levée dépassée', 'Échéance dépassée ; critique pour une réserve de priorité haute', 'Toi + prestataires chargés de la levée', 'Socle', true, 'Quotidienne', 'Gestion conformité › Réserves des rapports', 'Réserve, échéance, chargé de la levée, statut', 'Conformite', 'direct'),
  I(64, 'con', 'Réserves sans action engagée (« À faire », « Sans action »)', 'Toujours sans action 30 jours après le rapport', 'Toi', 'Socle', false, 'Hebdomadaire', 'Gestion conformité › Réserves des rapports', 'Rapport, réserves au statut « À faire » ou « Sans action », chargé de la levée', 'Conformite', 'direct'),
  I(65, 'con', 'Réserves à arbitrer', 'Toute réserve « À arbitrer »', 'Toi', 'Socle', false, 'Hebdomadaire', 'Gestion conformité › Réserves des rapports', 'Réserves au statut « À arbitrer » et décision prise', 'Conformite', 'direct'),
  I(66, 'con', 'Devis de levée de réserves en attente de validation', 'Devis non validé 15 jours après sa date', 'Toi + achats', 'Socle', false, 'Hebdomadaire', 'Gestion conformité › Réserves des rapports › Devis', 'Devis : entreprise, n°, date, montant, réserves couvertes, statut', 'Conformite', 'direct'),
  I(67, 'con', 'Taux de levée des réserves par rapport de vérification', 'Moins de 50 % de réserves levées 6 mois après le rapport', 'Toi + prestataires', 'Socle', false, 'Mensuelle', 'Gestion conformité › Réserves des rapports (synthèse)', 'Par rapport : nombre de réserves, levées, taux', 'Conformite', 'direct')
];

/* ---------- Ce que l'écran montre : seulement les points réellement reliés à une donnée (déc. 2026) ----------
 * n : numéro du cahier des charges · mod : rubrique · lib : ce qui est vraiment mesuré · vient : d'où vient la donnée ·
 * regle(S) : quand le point est signalé (S = seuils des Réglages) · les autres champs viennent de INDICATEURS.
 * Tout ce qui n'est pas ici est listé à part, « Pas encore branché » : jamais d'état affiché pour ces points. */
export const RUBRIQUES = [
  { id: 'met', l: 'Météo', i: '🌤️' },
  { id: 'ene', l: 'Énergie et eau', i: '⚡' },
  { id: 'pla', l: 'Salons', i: '🎪' },
  { id: 'edl', l: 'États des lieux', i: '📋' },
  { id: 'tec', l: 'Tickets et demandes', i: '🛠️' },
  { id: 'con', l: 'Conformité', i: '📑' },
  { id: 'bud', l: 'Budget', i: '💶' },
  { id: 'sur', l: 'Veille sûreté', i: '🛡️' }
];
const V = (n, mod, lib, vient, regle) => ({ n, mod, lib, vient, regle });
export const RELIES = [
  V(14, 'met', 'Vigilance météo et seuils vent / neige', 'Météo-France, relevé toutes les heures (onglet Météo des Consommations)', () => 'Vigilance jaune, orange ou rouge dans le Rhône, ou rafales / neige prévues au-dessus de tes seuils'),
  V(56, 'ene', 'Salons qui consomment trop (élec CVC + gaz)', 'Appli Consommations halls', S => `Plus de ${S.consoEcartPrev} % au-dessus de la prévision ou ${S.consoEcartEdition} % au-dessus de l'édition précédente`),
  V(20, 'ene', 'Index de salon manquants ou incohérents', 'Appli Consommations halls', S => `Index incomplets ${S.consoIndexJours} jours après la fin du salon, ou index de fin inférieur au début`),
  V(19, 'ene', 'Relevés mensuels élec, gaz, fioul à vérifier', 'Appli Relevés compteurs (relevés Dalkia)', () => 'Relevé inhabituel ou manquant'),
  V(18, 'ene', 'Eau : relevés à vérifier et fuite possible', 'Appli Relevés compteurs (relevés mensuels, pas de mesure la nuit)', () => 'Relevé inhabituel, ou eau consommée un mois sans salon'),
  V(15, 'ene', 'Production PV du hall 4.3', 'FusionSolar, par l\'appli Consommations halls', () => 'Production nulle ou données absentes plusieurs jours'),
  V(36, 'pla', 'Salons présents sur le parc', 'Planning des salons de l\'appli', () => 'Information seulement'),
  V(39, 'pla', 'Travaux dans un hall pendant un salon', 'Planning des salons croisé avec l\'onglet Travaux', () => 'Un chantier actif sur un hall occupé, ou deux salons dans le même hall'),
  V(57, 'edl', 'États des lieux en retard ou à confirmer', 'Régie évènementielle › États des lieux', S => `Pas fait ${S.edlRetardH} h après l'heure prévue, ou pas confirmé ${S.edlConfJours} jours avant`),
  V(60, 'edl', 'Sortie pas faite avant l\'entrée suivante', 'Régie évènementielle › États des lieux', S => `Même hall, entrée du salon suivant dans moins de ${S.edlEnchH} h`),
  V(58, 'edl', 'Réserves de sécurité ouvertes et salons sans devis', 'Appli Devis EDL (BatiScript)', S => `Réserve qui touche la sécurité pas encore corrigée, ou devis non envoyé ${S.edlDevisJours} jours après la sortie`),
  V(59, 'edl', 'Salons toujours pas clôturés', 'Régie + appli Devis EDL', S => `Réserves ouvertes et devis non envoyé ${S.edlClotJours} jours après la sortie`),
  V(61, 'edl', 'Réserves qui reviennent sur un même hall', 'Appli Devis EDL (BatiScript)', S => `Même lot au moins ${S.edlRecur} fois en 6 mois (information)`),
  V(62, 'edl', 'Sorties « avec réserves » sans réserve importée', 'Régie + appli Devis EDL', () => 'Rien reçu de BatiScript 2 jours après la sortie (information)'),
  V(68, 'tec', 'Tickets et demandes de travaux sans suite', 'Ticketing + Demandes de travaux', S => `Ticket pas pris en charge après ${S.ticketMin} min (${S.ticketUrgMin} min si urgent), demande sans suite après ${S.demandeJours} jours, date impérative proche`),
  V(49, 'con', 'Équipements sous pression : prochaines échéances', 'Gestion conformité › DESP (et tâches de vérification en retard)', S => `Échéance dans moins de ${S.despJours} jours ou dépassée`),
  V(50, 'con', 'Réserves des rapports : prioritaires ou anciennes', 'Gestion conformité › Réserves des rapports', S => `Priorité haute, ou ouverte depuis plus de ${S.resAncJours} jours`),
  V(63, 'con', 'Réserves des rapports : échéance de levée dépassée', 'Gestion conformité › Réserves des rapports', () => 'Échéance dépassée'),
  V(64, 'con', 'Réserves des rapports : rien d\'engagé', 'Gestion conformité › Réserves des rapports', S => `Toujours « À faire » ou « Sans action » ${S.resActionJours} jours après le rapport`),
  V(65, 'con', 'Réserves des rapports : à arbitrer par toi', 'Gestion conformité › Réserves des rapports', () => 'Toute réserve « À arbitrer »'),
  V(66, 'con', 'Devis de levée à valider', 'Gestion conformité › Réserves des rapports › Devis', S => `Pas validé ${S.resDevisJours} jours après sa date`),
  V(67, 'con', 'Rapports au taux de levée trop bas', 'Gestion conformité › Réserves des rapports', S => `Moins de ${S.resTauxPct} % de réserves levées après ${S.resTauxMois} mois`),
  V(51, 'con', 'Prescriptions de la commission de sécurité', 'Gestion conformité › Réserves des rapports', S => `Échéance dépassée ou dans moins de ${S.resCsJours} jours`),
  V(32, 'bud', 'Lignes de budget dépassées ou presque', 'Budget', S => `Ligne ou enveloppe consommée à plus de ${S.budgetPct} %`),
  V(33, 'bud', 'Projets au-dessus de leur budget', 'Suivi projets', S => `Projet consommé à plus de ${S.budgetPct} %, ou facturé au-delà des bons de commande`),
  V(34, 'bud', 'Reste à engager avant la fin d\'année', 'Budget', S => `Rappel ${S.budgetFinEx} jours avant la fin d'exercice (information)`),
  V(46, 'sur', 'Bulletins de veille en cours', 'Onglet Veille sûreté', S => `À lire ; synthèse signalée si elle a plus de ${S.veilleJours} jours`)
];
// Lignes du cahier des charges couvertes par une autre ligne de l'écran
export const REUNIS = { 42: 46, 43: 46, 44: 46, 45: 46, 47: 46 };
// Sans source reliée : si un ticket ou une demande en parle, il apparaît dans « Tickets et demandes »
export const TICKETS_SEULS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 28];

