# Import des pharmacies OpenStreetMap

`pharmacy_real` est une base PostgreSQL séparée dans le serveur PostGIS du projet principal. Sa structure vient de `01_schema.sql`, `03_duty_and_confirmations.sql`, `05_osm_id.sql` et `06_open_now_without_is_24h.sql`. Les fichiers `02`, `04` et `07` ajoutent des données fictives. Le service `seed` réinitialise les données et ne doit pas être lancé sur `pharmacy_real`.

## Prévisualiser les données

### À partir de l’extrait Maroc de Geofabrik

Choisir le `.osm.pbf` daté `morocco-AAMMJJ.osm.pbf` dans la [liste publique des extraits du Maroc](https://download.geofabrik.de/africa/morocco/index.html). Le télécharger une fois, avec le User-Agent `NightPharmacyFinder/0.1 (+https://github.com/yassine-dev1/Pharmacy-Garden; OSM import)`, dans `.local-real-data/osm/`. Vérifier le MD5 publié par Geofabrik et conserver une empreinte SHA-256 avec le fichier. Ce cache est ignoré par Git.

Le convertisseur utilise GDAL, avec les modules Python et le pilote OSM fournis par QGIS. Il sélectionne `amenity=pharmacy`, conserve les identifiants OSM et utilise le milieu de l’emprise des chemins et relations comme `center`. Le périmètre est appliqué à ce point. Les objets que le pilote ne peut pas représenter par une géométrie exploitable ne sont pas importés. Le JSON contient le périmètre, le SHA-256 de l’extrait et la date de réplication UTC lorsqu’elle figure dans l’en-tête PBF. [Pilote OSM de GDAL](https://gdal.org/en/stable/drivers/vector/osm.html)

```powershell
$qgis = 'C:\Program Files\QGIS 3.44.15'  # À adapter à l’installation locale.
& "$qgis\bin\python-qgis-ltr.bat" -B -X utf8 load/export_geofabrik.py --pbf '.local-real-data/osm/morocco-261211.osm.pbf' --scope casablanca-mohammedia
.\.venv\Scripts\python.exe -B -X utf8 load/import_real_osm.py --file '<chemin JSON affiché par la conversion>' --target-db pharmacy_real
```

Pour analyser tout l’extrait Maroc, relancer la conversion avec `--scope morocco` et le même PBF local, puis ajouter `--bbox 20 -18 37 0` à la commande de dry-run. Pour un autre rectangle, passer le même `--bbox S O N E` aux deux commandes. Le PBF Geofabrik est la limite de couverture et le rectangle ne représente pas un découpage administratif.

### À partir d’Overpass

Depuis la racine du dépôt, après avoir installé les dépendances Python, demander un extrait Casablanca–Mohammédia. Le script réutilise l’extrait du même périmètre s’il est déjà en cache. Sinon, il effectue une seule requête POST à l’[instance Overpass de Private.coffee](https://overpass.private.coffee/) avec un User-Agent identifiant le projet.

```powershell
.\.venv\Scripts\python.exe -B load/import_real_osm.py --download --target-db pharmacy_real
```

Le périmètre est un rectangle qui inclut les environs des deux villes. Pour le changer, ajouter `--bbox S O N E`, dans l’ordre sud, ouest, nord, est. L’extrait daté est conservé dans `.local-real-data/osm/`, ignoré par Git. Si Overpass est indisponible ou renvoie du HTML, le script s’arrête sans enregistrer cette réponse.

Pour prévisualiser un extrait déjà obtenu, passer son chemin avec `--file`. Pour un export manuel, utiliser la requête suivante dans [Overpass Turbo](https://overpass-turbo.eu/) et enregistrer les **données brutes** au format JSON, avec la date UTC dans le nom du fichier. Le script attend le JSON Overpass avec `elements`, tel que produit par la requête, et préserve sa date `osm3s.timestamp_osm_base`.

```overpass
[out:json][timeout:45][maxsize:67108864];
nwr["amenity"="pharmacy"](33.42,-7.82,33.82,-7.25);
out body center;
```

```powershell
.\.venv\Scripts\python.exe -B load/import_real_osm.py --file '.local-real-data/osm/casablanca-mohammedia-AAAAMMJJ.json' --target-db pharmacy_real
```

Le dry-run ne se connecte à aucune base. Il affiche le total, les exclusions, les champs manquants parmi les pharmacies retenues et l’empreinte SHA-256 du JSON. Le nom est lu dans `name`, `name:fr`, `name:ar` ou `name:en`, dans cet ordre. Une adresse renseignée peut être partielle. Une adresse manquante reste vide pour respecter `address NOT NULL`, et un téléphone manquant reste `NULL`. Des objets avec même nom et coordonnées arrondies à quatre décimales sont signalés et écartés pour examen, sans fusion automatique.

Données © contributeurs OpenStreetMap, sous licence ODbL. Conserver l’attribution en cas d’affichage ou de redistribution des données. [Droits d’auteur et licence d’OpenStreetMap](https://www.openstreetmap.org/copyright)

## Après validation du bilan

L’écriture demande `--apply`, `--file`, `--target-db pharmacy_real` et `--approved-sha256` avec l’empreinte du dry-run. Définir `PHARMACY_REAL_DATABASE_URL` dans l’environnement local avec l’hôte, le port, l’utilisateur et la base `pharmacy_real`. Le script vérifie la cible avant et après connexion. L’import est transactionnel et une relance met à jour les mêmes `osm_id`. Il n’ajoute aucune garde ni confirmation. Sans garde active, les pharmacies importées ne figureront pas dans `v_open_now`.

Pour relever les créneaux directement auprès des officines, suivre le [guide du pilote de gardes vérifiées](pilote-gardes-manuelles.md).
