# Pilote de gardes vérifiées auprès des officines

Le pilote consulte `pharmacy_real` dans le PostGIS local de `pharmacy-garden`. Le CSV de terrain et le CSV de publication sont locaux sous `.local-real-data/pilot/`, ignoré par Git. Conserver les preuves dans un dossier privé **hors du dépôt**. Dans le CSV, utiliser une référence interne courte, par exemple `VISITE-001`, pour retrouver la note ou le courriel.

## Choisir les officines et préparer le CSV

Depuis la racine du dépôt, avec Docker Desktop ouvert et le PostgreSQL du projet déjà actif :

```powershell
$env:PHARMACY_REAL_DATABASE_URL = 'postgresql://<utilisateur>:<mot-de-passe>@127.0.0.1:5432/pharmacy_real'
.\.venv\Scripts\python.exe -B -X utf8 -m load.manual_pilot select --lat 33.59 --lon -7.62 --radius-km 0.6 --fiche quartier.csv
.\.venv\Scripts\python.exe -B -X utf8 -m load.manual_pilot template --out modele-fictif.csv
```

Les coordonnées de cet exemple sont celles du point de démonstration de Casablanca. Choisir le point et le rayon du quartier étudié. Le rayon va de 0,1 à 200 km. Le terminal affiche les officines par distance à vol d’oiseau, en mètres, et compte les identifiants OSM, noms, adresses et téléphones manquants. La fiche contient le nom et l’adresse de l’officine. `téléphone_relevé` reste vide jusqu’au relevé sur place. Donner un nouveau nom au CSV pour préserver une fiche déjà saisie.

Le fichier fictif a ces colonnes. `node/0` rend son exemple impropre à la publication.

```csv
osm_id,nom,adresse,téléphone_relevé,garde_confirmée,début_local,fin_locale,canal,référence_source,vérifié_le,accord_publication
node/0,Pharmacie fictive,Adresse fictive,0000000000,inconnu,,,,MODÈLE FICTIF,,inconnu
```

Saisir les trois dates et heures locales sous la forme `AAAA-MM-JJTHH:MM` ou `AAAA-MM-JJTHH:MM:SS`. Indiquer la date du lendemain pour une fin après minuit. Utiliser `appel`, `visite` ou `courriel` comme canal. Confirmer la garde et l’accord par `oui` sur la ligne avant de la préparer. Garder le fichier en UTF-8, séparé par des virgules. Pour les numéros de téléphone, choisir le type texte dans le tableur afin de préserver le zéro initial.

```powershell
.\.venv\Scripts\python.exe -B -X utf8 -m load.manual_pilot prepare --file .local-real-data/pilot/quartier.csv --out publication.csv
.\.venv\Scripts\python.exe -B -X utf8 -m load.manual_pilot publish --file .local-real-data/pilot/publication.csv
```

`prepare` conserve les lignes confirmées avec accord et écarte le nom, l’adresse et le téléphone du CSV de publication. `publish` est un dry-run par défaut. Il résout l’`osm_id` en lecture seule et rejette les correspondances absentes ou ambiguës. `zoneinfo` convertit les dates `Africa/Casablanca` en UTC. Les heures locales ambiguës ou inexistantes lors d’un changement d’heure sont refusées. La garde doit durer de 1 h à 7 jours et la vérification doit être datée dans le passé. Une garde expirée peut être conservée comme historique et reste absente de `v_open_now`. Les doublons `(pharmacy_id, starts_at)` dans un même CSV bloquent l’envoi du lot.

## Envoi et consommateur après accord

Le contrôle hors réseau du consommateur actuel donne `TypeError` pour `source=[]` et `source={}`. `pharmacy_id=2147483648` passe sa validation alors que `duty_rota.pharmacy_id` est un `INT`. Le lanceur bloque l’envoi et le démarrage du consommateur tant que ces cas ne se terminent pas par `BadMessage`. Le consommateur existant reste inchangé. Diff minimal proposé :

```diff
-    if not isinstance(pharmacy_id, int) or isinstance(pharmacy_id, bool):
-        raise BadMessage(f"pharmacy_id must be an integer, got {pharmacy_id!r}")
+    if type(pharmacy_id) is not int or not 1 <= pharmacy_id <= 2**31 - 1:
+        raise BadMessage("pharmacy_id must be a positive PostgreSQL integer")
@@
-    if data["source"] not in ALLOWED_SOURCES:
-        raise BadMessage(f"source must be one of {sorted(ALLOWED_SOURCES)}, got {data['source']!r}")
+    if not isinstance(data["source"], str) or data["source"] not in ALLOWED_SOURCES:
+        raise BadMessage("invalid duty source")
```

Après validation de la correction, le projet `night-pharmacy-real-duties` disposera de son Kafka dédié sur `127.0.0.1:19093`. Le lanceur vérifie le nom du projet, l’étiquette de propriété, le port et l’adresse annoncée. Le consommateur `load.consumer` utilisera le groupe `pharmacy-real-manual-duties` et sa seule base cible sera `pharmacy_real`.

```powershell
docker compose -f load/compose.manual-duties.yml up -d --wait kafka
docker compose -f load/compose.manual-duties.yml exec -T kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:29092 --create --if-not-exists --topic duty-rota --partitions 3 --replication-factor 1
$env:PHARMACY_REAL_KAFKA_BOOTSTRAP = '127.0.0.1:19093'
.\.venv\Scripts\python.exe -B -X utf8 -m load.manual_pilot consumer
```

Dans un autre terminal, définir les mêmes variables, revoir le dry-run et utiliser son empreinte avec `--send --approved-sha256 <empreinte>`. L’empreinte lie les lignes revues aux identifiants résolus. Les messages contiennent le `pharmacy_id` comme clé Kafka, les deux dates UTC et `source="manual"`. Les références et les téléphones restent locaux. Un accusé Kafka confirme la livraison au broker. Vérifier ensuite `duty_rota` pour confirmer l’enregistrement à partir du consommateur.

## Téléphones et provenance mobile

- **Téléphones** — garder pour le pilote un fichier local séparé et relié par `osm_id`, avec `téléphone_relevé`, canal, `vérifié_le`, référence et accord de publication du numéro professionnel. L’accord de publication d’un créneau ne suffit pas pour publier un nouveau numéro. Si le projet doit afficher ces téléphones plus tard, proposer une table de coordonnées vérifiées avant toute migration, avec sa provenance et une règle de priorité explicite par rapport à `pharmacies.phone`.
- **Contribution OpenStreetMap** — vérifier le numéro public sur place ou auprès de l’officine et son autorisation à être diffusé comme donnée ouverte. Dans iD, ouvrir l’objet `node`, `way` ou `relation` identifié par `osm_id`, vérifier qu’il s’agit de la bonne officine, puis renseigner son contact `phone` ou `contact:phone` selon le tag déjà présent. Mentionner la vérification terrain dans le commentaire du groupe de modifications. Pour une contribution organisée ou en masse, discuter d’abord avec la communauté locale. [Modifier OpenStreetMap](https://wiki.openstreetmap.org/wiki/Editing_FAQ) · [Bonnes pratiques](https://wiki.openstreetmap.org/wiki/Good_practice)
- **Application, proposition** — faire porter la date et la référence publique par la garde vérifiée, identifiée par `(pharmacy_id, starts_at)`. Après accord de l’équipe, exposer uniquement les métadonnées de la garde active sélectionnée. Afficher « Garde confirmée auprès de la pharmacie le <date et heure>, valable jusqu’au <date et heure>. Appelez la pharmacie avant de vous déplacer. » Le champ `source="manual"` seul ne fournit ni la date ni la preuve. Le bandeau de simulation doit suivre le mode déclaré par le serveur pour la base qu’il a vérifiée. Garder le bandeau pour la démo, l’omettre pour `pharmacy_real` en mode vérifié. Si la date ou la référence manque, présenter la garde comme non vérifiée. Prévoir un mécanisme de correction avant une diffusion publique.

## Tests

`python -B tests/test_manual_pilot.py` exécute les cas hors infrastructure avec des valeurs fictives. Avec accord explicite, l’option `--integration` crée son propre projet de test, vérifie ses cibles, utilise les images Docker déjà en cache et retire seulement ses ressources. Elle couvre CSV, Kafka, logique du consommateur, vue, API, rejeu et garde expirée. Les serveurs de démo et de données réelles restent hors de cet essai.
