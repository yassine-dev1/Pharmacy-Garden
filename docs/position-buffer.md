# Zone autour de moi

L’écran dessine un cercle autour de la dernière mesure GPS acceptée. Le rayon
vaut **5 km** par défaut. La saisie accepte le point ou la virgule et suit les
[bornes communes du contrat API](api-contract.md#post-apipharmacieswithin-radius).
Une saisie invalide laisse le dernier rayon valide affiché. La carte reçoit le
rayon en mètres et changer le rayon ne relance pas la localisation. Les repères
violets représentent les pharmacies ouvertes autour de cette position.

**Démarrer** demande l’autorisation pendant l’utilisation si nécessaire.
La page retire son abonnement en arrière-plan, le reprend au retour si le suivi
était actif et l’arrête à la sortie ou à l’appui sur **Arrêter**. Après une pause,
elle attend une mesure fraîche avant de redessiner le cercle. Les positions
restent en mémoire, sans stockage persistant, journalisation ou coordonnées
dans la navigation. Le cercle est calculé localement. La recherche transmet le
centre au seul serveur de l’application dans le corps du POST. Les fonds
Google Maps et Apple Maps utilisent leur réseau habituel pour les tuiles de la
zone visible.

La première mesure est attendue pendant **15 s** après la vérification de la
permission et des services. Une absence de mesure récente pendant **30 s**
en cours de suivi efface le cercle et propose un réessai. L’affichage accepte
au plus une mise à jour par seconde, après un déplacement d’environ **10 m**
ou au prochain échantillon après **10 s**. Android demande des mesures toutes
les **2 s** via Expo, une cadence indicative. La source reste libre d’émettre
moins souvent. La précision est affichée et signalée si elle est inconnue ou
supérieure à **100 m**.

La caméra cadre le cercle avec une marge. Le zoom et le déplacement manuels
suspendent le suivi de la caméra. **Recentrer** cadre de nouveau le cercle et
reprend le suivi. Sur Android, le bouton de réessai de carte attend un échec ou
l’absence de rendu après 15 s. Sur Apple Maps, l’événement disponible indique
que la carte est prête, avec une visibilité limitée sur le rendu des tuiles.
Le fond de carte peut couper les zones très proches des pôles.

Le filtre « Ouvertes maintenant » est sélectionné par défaut. « Garde 24 h »
limite le résultat aux gardes actives de 24 h. La recherche part à la première
mesure, après **600 ms** sans changement de rayon valide, à un changement de
filtre, à un déplacement d’au moins **max(100 m, 10 % du rayon)** depuis le
dernier centre interrogé ou au clic sur **Actualiser**. Une nouvelle demande
annule l’ancienne. L’arrêt ou le passage en arrière-plan efface aussi les
résultats et annule toute demande ou temporisation.

Le compteur et l’heure se réfèrent à la dernière recherche réussie. Pendant
l’actualisation, les repères de cette recherche restent affichés s’ils entrent
encore dans le cercle et le filtre actuels. Le mobile montre au plus **50**
repères. Un appui ouvre la fiche avec le nom, l’adresse, la distance à vol
d’oiseau, le badge éventuel et les actions de navigation et d’appel.

### Plan observé en base jetable

`EXPLAIN (ANALYZE, BUFFERS)` a utilisé `pharmacies_geom_idx` à **1,5 km**
avec **4** et **5 000** pharmacies fictives. À **200 km** sur le jeu de 5 000,
le plan n’a pas utilisé cet index. Aucun index ni paramètre du planificateur
n’a été modifié. Les choix dépendent du rayon et de la distribution des données.

## Essai sur téléphone

1. Démarrer l’API sur la [base de démonstration isolée](demo-realistic.md),
   puis renseigner `EXPO_PUBLIC_API_URL` dans `mobile/.env.local` avec l’adresse
   privée et le port de cette API. Depuis `mobile/`, lancer `npm start` et ouvrir
   Expo Go sur le même réseau. Pour un essai reproductible, choisir une position
   simulée dans la région couverte par la démo.
2. Depuis l’accueil, ouvrir **Zone autour de moi**. Vérifier que la permission
   apparaît au clic sur **Démarrer**. Refuser, essayer **Ouvrir les réglages**,
   autoriser l’accès pendant l’utilisation et réessayer. Faire aussi l’essai
   avec les services de localisation désactivés.
3. Marcher d’au moins 20 à 30 m ou rejouer un itinéraire via **Location** dans
   les contrôles étendus de l’émulateur Android. Le centre et l’heure de mesure
   doivent bouger tandis que le rayon reste inchangé.
4. Saisir `0,1`, `5.5`, `200`, puis `0`, du texte ou une valeur vide. Vérifier
   le cercle immédiat et le compteur actualisé après la pause. Alterner les
   filtres, toucher un repère, vérifier sa fiche et essayer une zone vide.
   Sur les données de démo réelles, ouvrir seulement le composeur, sans appeler.
5. Zoomer, déplacer la carte et poursuivre le déplacement simulé ou réel.
   Le cercle continue à suivre la mesure sans reprendre la caméra.
   Appuyer sur **Recentrer** pour réactiver ce suivi.
6. Mettre l’application en arrière-plan puis revenir, appuyer sur **Arrêter**,
   puis quitter et rouvrir la page. Vérifier la reprise sur une nouvelle mesure,
   l’effacement après arrêt et l’absence de redémarrage à l’ouverture.
7. Couper le réseau après un premier résultat, appuyer sur **Actualiser**,
   puis rétablir le réseau et utiliser **Réessayer la recherche**. Le réessai
   de carte a son propre bouton si le fond de carte échoue. Refaire le parcours
   avec la grande police sur petit écran.
