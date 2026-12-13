# Audit des textes de l’application mobile

Périmètre de référence `main` (`2b7939d`). Les groupes dans le tableau partagent une décision. Les termes entre chevrons désignent des valeurs qui viennent d’une fiche, d’un compteur ou de l’heure. Le texte des interfaces natives de destination et les données renvoyées par l’API suivent leur propre source.

| Écran ou composant | Texte avant la refonte | Décision et texte après la refonte |
|---|---|---|
| Navigation | Night Pharmacy Finder · Carte des résultats · État des pharmacies · Couverture de garde · Zone autour de moi | **Garder.** |
| Navigation | Votre résultat | **Raccourcir.** « Résultats ». |
| Accueil | UNE PHARMACIE OUVERTE · Trouvez la plus proche. · Recherchez une pharmacie ouverte autour de votre position actuelle. | **Regrouper.** « Trouver une pharmacie ouverte ». |
| Accueil | Localisation à la demande · Votre position sera demandée uniquement au lancement de la recherche. | **Raccourcir et protéger.** « Votre position sera demandée au lancement. » |
| Accueil | La carte n’a plus de résultats en mémoire. Lancez une nouvelle recherche pour l’afficher. | **Raccourcir.** « La carte est indisponible. Lancez une recherche. » |
| Accueil · filtres | Ouvertes maintenant · Garde 24 h | **Garder.** La coche et l’état radio indiquent le filtre actif. |
| Accueil · limite | Nombre de pharmacies (1 à 10) · Saisissez un nombre entier de 1 à 10. | **Raccourcir** le premier en « Résultats (1 à 10) ». **Garder** la validation. |
| Accueil · action principale | Trouver la pharmacie la plus proche · Recherche en cours… | **Raccourcir** le bouton en « Rechercher près de moi ». **Garder** l’état de chargement. |
| Accueil · autres actions | Utiliser la position de démo · Zone autour de moi | **Garder.** L’accès à la démo reste explicite. |
| Accueil · autres actions | Voir les pharmacies ouvertes et signaler leur état · Afficher la carte de couverture | **Raccourcir.** « Pharmacies et signalements » · « Carte de couverture ». |
| Accueil · pied | Distances à vol d’oiseau · localisation uniquement à votre demande | **Supprimer le doublon.** L’accueil explique la permission. Les distances sont qualifiées au résultat. |
| Résultats · attente | Autorisation de localisation… · Localisation en cours… · Recherche en cours… | **Garder.** |
| Résultats · attente | Répondez à la demande du téléphone pour continuer. · Obtention de votre position actuelle, pendant 15 secondes au maximum. · Nous recherchons les pharmacies ouvertes les plus proches. | **Raccourcir et protéger** « Répondez à la demande du téléphone. » **Supprimer** les deux explications répétitives. Le message d’expiration garde le délai. |
| Résultats · sans session | Commencez une recherche · Aucune recherche n’est gardée en mémoire. Revenez à l’accueil pour commencer. · Revenir à l’accueil | **Raccourcir.** « Aucun résultat à afficher » · « Lancez une recherche depuis l’accueil. » · « Retour à l’accueil ». |
| Résultats · erreur | Localisation indisponible · Recherche indisponible · Recherche non aboutie | **Garder** « Localisation indisponible ». **Regrouper** les deux titres de recherche en « Recherche interrompue ». Le détail indique la cause. |
| Résultats · vide | Aucune pharmacie en garde de 24 h trouvée · Aucune pharmacie ouverte trouvée · Aucun résultat pour cette recherche. Vous pouvez réessayer dans un instant. | **Raccourcir.** « Aucune garde de 24 h trouvée » ou « Aucune pharmacie ouverte trouvée ». « Réessayez dans un instant. » |
| Résultats · boutons | Agrandir la carte · Rechercher à nouveau · Réessayer · Ouvrir les réglages · Utiliser ma position · Utiliser la position de démo | **Garder.** |
| Résultats · réglages | Ouverture des réglages… | **Raccourcir.** « Ouverture… ». |
| Position | Position de démonstration · Position approximative · Position actuelle · Localisation à la demande | **Raccourcir.** « Position de démo » et « Position à confirmer ». **Garder** les deux autres états. |
| Position | Latitude <x> · Longitude <y> · Votre position sera demandée uniquement au lancement de la recherche. | **Supprimer** les coordonnées de démo et le doublon de permission. L’information de permission reste sur l’accueil et pendant la demande. |
| Position | Précision inconnue : les distances restent indicatives. · Précision estimée : ± <x> m. · La localisation est approximative. | **Raccourcir.** « Précision inconnue » ou « Précision estimée à ± <x> m ». Le titre « Position approximative » suffit. |
| Fiche principale | LA PLUS PROCHE · PHARMACIE SÉLECTIONNÉE · <rang> · <nom> · Garde 24 h | **Raccourcir** le rang en « La plus proche » ou « Résultat <rang> ». **Garder** le nom et le badge. |
| Fiche principale | Par la route · voiture · <distance routière> · <durée> · hors trafic · <distance directe> à vol d’oiseau | **Raccourcir** la catégorie en « En voiture ». **Garder** les données et la distinction des distances. La durée se présente en minutes ou « moins d’une minute ». |
| Fiche principale | Calcul en cours… · Durée en cours de calcul… · Distance indisponible · Temps indisponible | **Supprimer** le doublon d’attente de la durée. **Garder** la valeur en attente et les replis d’échec. |
| Fiche principale | Adresse · <adresse> · Adresse non disponible · Téléphone · <numéro> · non disponible | **Déplacer** dans « Adresse et téléphone ». **Raccourcir** le repli du téléphone en « Numéro indisponible ». |
| Fiche principale | Appeler · Naviguer · Partager sur WhatsApp · Ouverture… · Partager autrement | **Garder** les actions et le repli. **Raccourcir** le texte visible en « WhatsApp ». Le libellé accessible reste explicite. |
| Fiche principale | Numéro fictif de démonstration : ne lancez pas l’appel. · Appelez avant de vous déplacer. | **Protéger.** L’avertissement du numéro garde sa condition. La consigne d’appel est aussi visible sur la fiche principale. |
| Trajet · état | Trajet en voiture · Calcul du trajet… La fiche reste disponible. · Durée estimée : le trafic en temps réel n’est pas pris en compte. · Temps indisponible. La distance et la liaison à vol d’oiseau restent affichées. | **Garder** le titre. **Raccourcir** en « Calcul du trajet… », « Durée estimée hors trafic. » ou « Trajet indisponible. ». |
| Trajet · réessai | Limite atteinte. Réessai possible dans <s> s. · Vous pouvez demander un nouveau trajet. · Réessayer le trajet | **Raccourcir** en « Réessayez dans <s> s. » et « Vous pouvez réessayer. ». **Garder** le bouton et le compte à rebours. |
| Liste | Les pharmacies les plus proches · Classement à vol d’oiseau · <rang> · <nom> · <distance> à vol d’oiseau · Garde 24 h · Sélectionnée · Trajet non calculé | **Raccourcir** le titre en « Pharmacies à proximité ». **Supprimer** le doublon du classement. **Garder** chaque information de ligne. |
| Liste · verrou | Calcul ou actualisation en cours… · Patientez un instant avant de choisir un autre trajet. | **Raccourcir.** « Mise à jour… » · « Patientez avant de changer de trajet. » |
| Cartes résultat et plein écran | Carte · trajet en voiture · Carte · à vol d’oiseau · Position de démo · Votre position lors de la recherche · Pharmacie : <nom> · <rang> et nom du repère, sélectionnée si applicable | **Raccourcir** en « Carte du trajet » et « Carte à vol d’oiseau ». **Garder** la provenance de la position, la légende et les repères. |
| Cartes résultat et plein écran | Tracé routier. Aperçu non interactif. · Liaison directe, sans itinéraire routier. Aperçu non interactif. | **Supprimer.** Le titre indique la nature du tracé et « Agrandir la carte » indique l’action. |
| Cartes résultat et plein écran | Chargement de la carte… · Réessayer la carte · La carte n’a pas pu être chargée. La fiche et ses boutons restent disponibles. · La carte tarde à se charger. La fiche et ses boutons restent disponibles. | **Garder** l’attente et le bouton. **Raccourcir** les replis en « La carte ne se charge pas. » et « La carte tarde à se charger. ». |
| Cartes · géométrie | Carte indisponible : une position est absente ou invalide. · Carte indisponible : une pharmacie a une position invalide. · Le tracé fourni ne permet pas d’afficher la carte. · Les deux positions sont identiques. La fiche reste disponible sans carte. · Ces positions sont trop proches des pôles pour cet aperçu cartographique. | **Garder.** Ces cas expliquent un repli sans réessai de carte. |
| Sources | © OpenStreetMap · OSRM · Corriger la carte · OpenStreetMap / licence · Impossible d’ouvrir le lien : <URL> | **Protéger.** Les liens restent visibles sans interaction près de la carte. Ils suivent une ligne qui se replie si la police ou la largeur l’exige. |
| Sources et confidentialité | Sources et confidentialité · Données © contributeurs OpenStreetMap, sous licence ODbL. Calcul d’itinéraire OSRM. · Le calcul transmet votre position et celle de la pharmacie à un serveur public tiers OSRM, qui conserve des logs. · La durée est estimée sans trafic en temps réel. | **Protéger** l’information sur le serveur et les logs dans le volet. **Supprimer** le doublon hors trafic. La version autonome du bloc trajet conserve également ses crédits et son information de confidentialité. |
| Signalements · actions | La pharmacie est-elle ouverte ? · Elle est ouverte · Elle est fermée · Envoi… | **Raccourcir** le titre en « Signaler l’ouverture ». **Garder** les deux états écrits et l’attente. |
| Signalements · accusés | Signalement transmis. Il sera pris en compte après traitement. · Signalement transmis. Actualisez les résultats. · Le signalement n’a pas pu être envoyé. | **Raccourcir.** « Signalement envoyé. Mise à jour en attente. » · « Signalement envoyé. Actualisez les résultats. » · « Envoi impossible. Réessayez. » |
| Signalements · résultat | Résultats relus. La pharmacie signalée reste écartée pour cette recherche. · Résultats actualisés après votre signalement. · Signalement transmis. Actualisation indisponible ; vous pouvez rechercher à nouveau. · Signalement transmis, traitement en cours. Pharmacie écartée de cette recherche. · Signalement transmis. Les résultats seront relus après traitement. | **Raccourcir.** « Résultats actualisés. La pharmacie signalée est masquée. » · « Résultats actualisés. » · « Signalement envoyé. Relancez la recherche pour actualiser la liste. » · « Signalement envoyé. Pharmacie masquée pour cette recherche. » · « Mise à jour des gardes en attente. » |
| État des pharmacies | Pharmacies ouvertes · <nombre> pharmacies actuellement ouvertes · <nom> · <adresse> · Aucune pharmacie ouverte actuellement. | **Garder** titre et données. **Raccourcir** le compteur et orienter l’état vide vers le geste existant d’actualisation. |
| État des pharmacies | Derniers signalements · Aucun signalement récent. · <nom> signalée ouverte/fermée à l’instant/il y a <n> min · Confirmée ouverte/fermée à l’instant/il y a <n> min · Aucune confirmation récente · appelez avant de vous déplacer | **Garder et protéger** les statuts, leur âge et la consigne. Remplacer le point médian entre l’absence de confirmation et la consigne par un point. |
| État des pharmacies | Merci : votre signalement « ouverte/fermée » pour <nom> a été transmis. | **Raccourcir.** « Signalement envoyé pour <nom> (ouverte/fermée). » |
| Couverture | COUVERTURE DE GARDE · <x>% de la zone est à plus de 3 km d’une pharmacie ouverte. · <nombre> pharmacies ouvertes · Chargement de la couverture… | **Supprimer** le doublon du titre dans la légende. **Raccourcir** le pourcentage. **Garder** le nombre et l’attente. |
| Couverture · légende | À moins de 3 km d’une pharmacie ouverte · Aucune pharmacie ouverte à moins de 3 km · <nom de repère> | **Raccourcir.** « À 3 km ou moins » · « À plus de 3 km ». **Garder** le nom du repère. |
| Zone · suivi et confidentialité | Le cercle est centré sur la position mesurée par votre téléphone. Le suivi fonctionne lorsque cette page est ouverte au premier plan. · Votre position est envoyée à notre API pour rechercher les pharmacies, sans enregistrement. | **Raccourcir et protéger.** « Le cercle suit votre position tant que l’écran est ouvert. » · « Votre position est envoyée au serveur de recherche, sans être enregistrée. » |
| Zone · rayon | Rayon (km) · Saisissez un rayon compris entre 0,1 et 200 km. Le dernier rayon valide reste appliqué. · Rayon actuel : <x> km | **Garder** la saisie et son erreur. **Raccourcir** l’indicateur en « Rayon appliqué · <x> km ». |
| Zone · suivi | Vérification de l’autorisation… · Obtention d’une nouvelle position… · Suivi en pause. · Dernière mesure : <heure> | **Garder** autorisation et pause. **Raccourcir.** « Localisation en cours… » · « Position mesurée à <heure> ». |
| Zone · mesure | Précision estimée : inconnue/± <x> m · La précision de la position n’est pas disponible. · La position est approximative : la précision dépasse 100 m. | **Raccourcir.** « Précision · inconnue/± <x> m » · « Position à confirmer. » ou « Position approximative. ». |
| Zone · résultats | Actualisation en cours. Les résultats disponibles restent affichés. · Recherche des pharmacies de garde… · Aucune pharmacie de garde dans <r> km · <n> pharmacies de garde dans <r> km · Augmentez le rayon pour élargir la recherche. | **Garder** compteur et état vide. **Raccourcir** en « Actualisation… », « Recherche des pharmacies… » et « Augmentez le rayon. ». |
| Zone · résultats | Liste tronquée : la carte affiche au plus <n> repères, parmi les pharmacies les plus proches. · Le compteur correspond à la dernière recherche. Les repères suivent le cercle et le filtre actuels. · Dernière actualisation : <heure> · Repères violets · pharmacies de garde | **Raccourcir.** « La carte affiche les <n> pharmacies les plus proches. » · « Le nombre affiché date de la dernière recherche. » · « Résultats mis à jour à <heure> » · « Repères + · pharmacies de garde ». |
| Zone · actions | Actualiser · Réessayer la recherche · Démarrer · Arrêter · Réessayer · Ouverture… · Ouvrir les réglages | **Garder.** |
| Zone · erreurs | Permission refusée · localisation bloquée · services désactivés · position indisponible · délai dépassé · réglages impossibles | **Raccourcir.** Le message indique la cause et une action, activer la localisation, passer par les réglages ou réessayer, selon l’état. |
| Zone · carte | Chargement de la carte… · La carte attend une nouvelle mesure. · La carte tarde à se charger. · La carte n’a pas pu être affichée. · Réessayer la carte · Recentrer | **Raccourcir** en « En attente de votre position » et « La carte ne se charge pas. ». **Garder** l’attente et les actions. |
| Zone · fiche | <nom> · Garde 24 h · <adresse> ou Adresse non disponible · <distance> à vol d’oiseau · Impossible d’ouvrir l’application demandée. Vous pouvez réessayer. · Appeler · Naviguer · Fermer | **Raccourcir** l’erreur en « Ouverture impossible. Réessayez. ». **Garder** les données et les actions. |
| Messages de localisation partagés | Refus simple · refus définitif · services désactivés · position indisponible · délai de 15 s · erreur de réglages · localisation interrompue | **Raccourcir et protéger.** Chaque cause reste distincte. Le délai est écrit « 15 secondes » lorsqu’il est dépassé. L’interruption reste inchangée. |
| Messages réseau partagés | Adresse absente/invalide · réseau inaccessible · délai de 8 s · service indisponible · échec HTTP · réponse inattendue · recherche interrompue · trop de demandes · délai du trajet | **Raccourcir.** Les causes restent distinctes et proposent au plus une action. Le délai de 8 s reste explicite. |
| Actions externes | Erreurs du composeur, de Google Maps ou du navigateur, d’itinéraire invalide, de WhatsApp ou du partage système · <numéro ou lien récupérable> · <nom>, <adresse>, Itinéraire Google Maps : <lien> | **Raccourcir** les erreurs et garder une seule action de reprise lorsqu’elle est disponible. **Garder** les valeurs sélectionnables et le contenu partagé. |
| Permissions et lecteurs d’écran | Texte iOS de permission de localisation · « Filtrer les pharmacies » · « Nombre de pharmacies, de 1 à 10 » · « Garde active de 24 heures » · « Appeler la pharmacie » · « Naviguer vers la pharmacie » · noms et états des lignes et des repères · rayon et bornes · indication de recentrage · « Calcul du trajet en cours » | **Tous protégés.** Le bouton WhatsApp et les liens de crédit reçoivent aussi un libellé explicite. |

La position de démo et le numéro fictif sont identifiés par les libellés existants. La provenance des gardes simulées n’est pas fournie par l’API de cette branche. Le choix d’une position de démo ne permet pas d’attribuer une provenance aux gardes retournées.

### Libellés d’erreur et de reprise par cause

| Écran | Cause et texte affiché | Décision |
|---|---|---|
| Tous les écrans de recherche | « Adresse du serveur absente. Vérifiez la configuration. » · « Adresse du serveur invalide. Vérifiez la configuration. » | Raccourcir |
| Tous les écrans de recherche | « Connexion impossible. Vérifiez votre réseau. » · « Le serveur n’a pas répondu en 8 secondes. Réessayez. » | Raccourcir |
| Tous les écrans de recherche | « Service indisponible. Réessayez dans un instant. » · « La demande a échoué. Réessayez. » · « Réponse inattendue. Réessayez. » | Raccourcir |
| Tous les écrans de recherche | « La recherche a été interrompue. » · « Trop de demandes. Patientez avant de réessayer. » | Garder |
| Trajet | « Le trajet tarde à s’afficher. Réessayez. » | Raccourcir |
| Résultats · permission | « Localisation refusée. Autorisez-la pour poursuivre. » · « Accès bloqué. Autorisez la localisation dans les réglages. » · « Localisation désactivée. Activez-la sur votre téléphone. » | Raccourcir et protéger |
| Résultats · position | « Position introuvable. Réessayez. » · « Position introuvable après 15 secondes. Réessayez. » · « Impossible d’ouvrir les réglages. Ouvrez-les sur votre téléphone. » | Raccourcir |
| Résultats · position | « La localisation a été interrompue. » | Garder |
| Zone · permission | « Localisation refusée. Autorisez-la dans les réglages. » · « Accès bloqué. Autorisez la localisation dans les réglages. » · « Localisation désactivée. Activez-la sur votre téléphone. » | Raccourcir et protéger |
| Zone · position | « Position introuvable. Réessayez. » · « La position tarde à s’afficher. Réessayez. » · « Ouverture impossible. Passez par les réglages du téléphone. » | Raccourcir |
| Fiche · appel ou itinéraire | « Le composeur ne s’ouvre pas. Copiez le numéro. » · « Impossible d’ouvrir Google Maps ou le navigateur. Copiez le lien. » · « Itinéraire indisponible pour cette pharmacie. » | Raccourcir |
| Fiche · partage | « Partage indisponible pour cette pharmacie. » · « WhatsApp ne s’ouvre pas. Essayez le partage système. » · « Le partage ne s’ouvre pas. Réessayez. » | Raccourcir |

## Contrastes calculés

Rapport entre le premier plan et le fond, calculé à partir des valeurs de `theme.ts` selon la luminance relative sRGB. Les paires de texte ci-dessous atteignent au moins 4,5:1. [Méthode WCAG](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html)

| Usage | Premier plan / fond | Rapport |
|---|---|---:|
| Texte principal | `#132f27` / `#ffffff` | 14,35:1 |
| Texte principal sur écran | `#132f27` / `#f4f6f1` | 13,19:1 |
| Texte principal dans une sélection | `#132f27` / `#e8f2e9` | 12,51:1 |
| Texte secondaire sur carte | `#415850` / `#ffffff` | 7,67:1 |
| Texte secondaire sur écran | `#415850` / `#f4f6f1` | 7,05:1 |
| Texte secondaire sur fond sélectionné | `#415850` / `#e8f2e9` | 6,69:1 |
| Liens, boutons secondaires et distance | `#155c48` / `#ffffff` | 7,91:1 |
| Liens sur le fond de l’écran | `#155c48` / `#f4f6f1` | 7,27:1 |
| Badge, liens et boutons secondaires appuyés | `#155c48` / `#e8f2e9` | 6,89:1 |
| Action principale et filtre choisi | `#ffffff` / `#155c48` | 7,91:1 |
| Action principale appuyée | `#ffffff` / `#0e4335` | 11,21:1 |
| Titre de l’accueil | `#ffffff` / `#123f32` | 11,78:1 |
| Sous-texte de l’accueil | `#e8f2e9` / `#123f32` | 10,27:1 |
| Commande désactivée | `#52655e` / `#e2e9e6` | 5,04:1 |
| Erreur sur son fond | `#9c2f26` / `#fff2f0` | 6,75:1 |
| Erreur ou statut fermé sur carte | `#9c2f26` / `#ffffff` | 7,37:1 |
| Erreur sur écran | `#9c2f26` / `#f4f6f1` | 6,78:1 |
| Signalement « fermée » appuyé | `#9c2f26` / `#e8f2e9` | 6,43:1 |
| Statut ouvert | `#1d663e` / `#ffffff` | 6,95:1 |
| Signalement « ouverte » appuyé | `#1d663e` / `#e8f2e9` | 6,06:1 |
| Avertissement de fraîcheur | `#795006` / `#ffffff` | 7,09:1 |
| Attente sur fond de carte | `#415850` / `#edf2f0` | 6,78:1 |
| Légende position réelle | `#2563eb` / `#ffffff` | 5,17:1 |
| Légende position de démo | `#b45309` / `#ffffff` | 5,02:1 |
| Légende des officines du cercle sur écran | `#633580` / `#f4f6f1` | 8,21:1 |
| Croix blanche du repère du cercle | `#ffffff` / `#633580` | 8,93:1 |

Sur le fond de carte fixe `#edf2f0`, les repères réel, démo, officine et repère du cercle donnent respectivement **4,57**, **4,44**, **6,99** et **7,89:1**. Le contour vert du cercle donne **4,32:1** face à son remplissage composé `#acc5be` sur ce même fond. Les contours des zones de couverture donnent **4,43:1** face au vert composé `#bfd3c9` et **4,50:1** face au brun composé `#d3cebd`. Tracé vert sur bordure blanche **7,91:1**. Ces chiffres concernent des éléments graphiques, avec un seuil de 3:1. Les tuiles et le contraste entre repères adjacents varient. Les repères du résultat utilisent également des numéros, une bordure ou un intitulé, et ceux du cercle une croix. [Application des critères aux mobiles](https://www.w3.org/TR/wcag2mobile-22/)

## Essais sur téléphone à effectuer

1. Accueil. Parcourir les filtres au lecteur d’écran. Vérifier que le filtre sélectionné est annoncé, que la limite accepte 1 et 10 et qu’une saisie hors bornes indique la correction. Vérifier que la position réelle est demandée seulement à l’action principale et que la démo est distinguée.
2. Résultats. Vérifier l’ordre nom, badge, distances, actions. Déplier l’adresse et le téléphone, vérifier un numéro absent et l’avertissement `0000000000` en démo. Ouvrir WhatsApp, le composeur et la navigation sans envoyer de message ni lancer d’appel.
3. Cartes. Vérifier le lien plein écran, les repères et la sélection avec dix résultats, la disponibilité des trois liens et l’ouverture de « Sources et confidentialité ». Simuler une carte en erreur et confirmer le réessai indépendant du trajet. Contrôler la lisibilité des tracés et légendes sur les tuiles claires et foncées.
4. Zone autour de moi. Démarrer, changer le rayon, toucher un repère, ouvrir la fiche, déplacer la carte puis recentrer. Confirmer que la sélection et les gestes fonctionnent avec TalkBack ou VoiceOver. Tester également la carte de couverture et les signalements.
5. États. Avec une recherche vide, vérifier la suggestion. Tester en mode avion, avec le GPS coupé et après refus de permission. Vérifier qu’une erreur est annoncée et que son action de reprise est identifiable.
6. Taille et mouvement. Utiliser le plus petit écran disponible et une grande police système, idéalement 200 %. Vérifier le repli des rangées, le défilement des détails et de la légende et les cibles avec l’inspecteur d’accessibilité. Activer la réduction des animations avant de naviguer, d’ouvrir la fiche du cercle et de recentrer. Les transitions et le mouvement de caméra suivent le réglage système. [API native de réduction des animations](https://reactnative.dev/docs/accessibilityinfo)

La suite statique conserve les contrôles des cibles en dp, de la taille de police et de la confidentialité. Dans le test du cercle, seule l’assertion sur « Liste tronquée » change pour reconnaître le nouveau libellé du même état. Les essais sur téléphone de la liste ci-dessus restent à effectuer.

## Fichiers de cette branche

- `mobile/src/app/_layout.tsx`, `index.tsx`, `result.tsx` — navigation, accueil et hiérarchie du résultat.
- `mobile/src/theme.ts`, `components/Interface.tsx`, `components/DutyBadge.tsx`, `components/PharmacyMap.tsx`, `hooks/useReducedMotion.ts` — jetons, composants réutilisables, carte et préférence système.
- `mobile/src/features/nearest/PharmacyCard.tsx`, `DistanceSummary.tsx`, `LocationSummary.tsx`, `NearestList.tsx`, `RouteDetails.tsx`, `SourcesPrivacy.tsx` — fiche, distances, position, liste et sources.
- `mobile/src/features/nearest/SearchProvider.tsx`, `externalActions.ts`, `mobile/src/api/client.ts`, `mobile/src/hooks/useLocation.ts` — textes seulement.
- `mobile/src/features/duty/DutyFilters.tsx`, `mobile/src/features/coverage/CoverageScreen.tsx` — filtres et présentation de la couverture.
- `mobile/src/features/buffer/BufferScreen.tsx`, `BufferMap.tsx`, `BufferPharmacyDetails.tsx`, `radiusSearch.test.cjs` — zone, fiche de repère et assertion de texte.
- `mobile/src/features/confirmations/ConfirmationPanel.tsx`, `FreshnessLabel.tsx`, `StatusScreen.tsx`, `confirmationActions.ts` — signalements et fraîcheur.
- `docs/mobile-ux-audit.md` — inventaire, contrastes et essais sur téléphone.
