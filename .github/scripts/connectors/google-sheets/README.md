# Connecteur Google Sheets

Extrait les Google Sheets du dossier `config` d'un Drive, sous-dossiers compris, en fichiers YAML ou JSON. Les autres dossiers et les autres types de fichiers sont ignorés. Il est en JavaScript, avec [js-yaml](https://github.com/nodeca/js-yaml) comme seule dépendance, et ne fait que lire côté Google.

## Lancer

```bash
npm install # la première fois
export GOOGLE_SERVICE_ACCOUNT_JSON="$(cat chemin/vers/la-cle.json)"
export GOOGLE_DRIVE_FOLDER_ID="identifiant-du-dossier-qui-contient-config"
node .github/scripts/connectors/google-sheets/extract.js
```

L'identifiant du dossier est la partie de son lien située après `/folders/`.

| Option | Effet |
|---|---|
| `--list` | Affiche seulement les Google Sheets trouvés |
| `--only mappings/events` | Extrait un seul classeur |
| `--stdout` | Affiche le résultat au lieu de l'écrire |

Les fichiers sont écrits dans `.cache/google-sheets/`, ignoré par git. `config/` n'est jamais modifié. Rien n'est écrit si un classeur est en erreur. Une extraction complète vide d'abord ce dossier, pour ne pas garder de fichiers périmés ; avec `--only`, les autres fichiers restent.

**À prévoir côté Google :** activer les API Google Drive et Google Sheets, puis partager le dossier en lecture avec le compte de service.

## Réglages

Ils sont lus au premier endroit trouvé :

1. le Google Sheet `config/connectors/google-sheets` du Drive : une plage `root` de deux colonnes, par exemple `file-by` et `file` ;
2. le fichier local `config/connectors/google-sheets.yml` ;
3. les valeurs par défaut de `settings.js`.

Un réglage absent prend sa valeur par défaut.

## Suivre les étapes

Avec `GOOGLE_SHEETS_DEBUG=true`, chaque étape clé s'affiche : connexion, dossier, réglages, classeur, feuille, conversion, placement et fichiers produits. Le contenu des cellules n'est jamais affiché, sauf dans un avertissement ou une erreur qui le concerne. La CI active cette variable.

## Étapes

| Fichier | Rôle |
|---|---|
| `extract.js` | Commande : enchaîne les étapes |
| `settings.js` | 1. Prépare les réglages |
| `folder.js` | 2. Trouve les Google Sheets du dossier |
| `spreadsheet.js` | 3. Lit les tables d'un classeur |
| `cells.js` | 3. Lit la valeur d'une cellule |
| `tables.js` | 4. Transforme les cellules en données |
| `convert.js` | 5. Réunit les tables selon `file-by` |
| `yaml.js` | 6. Écrit le YAML avec js-yaml |
| `retry.js` | Réessaie, pendant une minute environ, si le réseau coupe ou si Google répond 429 ou 5xx |

La connexion à Google vient de `../google-drive/google-api.mjs`.

## Contenu des cellules

| Cellule | Résultat |
|---|---|
| Texte, nombre, case à cocher | La valeur |
| Menu déroulant, chip de note | La valeur choisie ; plusieurs choix sont séparés par des virgules, à lire avec une colonne en `[]` |
| Chip de fichier, de lieu, de vidéo ou d'événement | Son adresse web |
| Chip de personne | Le nom affiché |
| Date | `2026-12-31`, ou `2026-12-31T10:00:00` avec une heure, quel que soit l'affichage |

## Écrire une feuille

Chaque table est un **tableau Google Sheets** (Format → Convertir en tableau) ou une **plage nommée** qui couvre les en-têtes et les données. Son nom est le chemin des données, avec `_` à la place des points et des tirets. Une feuille sans tableau ni plage nommée est lue comme une seule table.

Le tableau est plus pratique : il s'agrandit tout seul quand on ajoute une ligne. Ses différences avec une plage :

- il a toujours une ligne d'en-têtes, même pour `root` : deux colonnes, par exemple « Clé » et « Valeur », dont les titres sont ignorés ;
- sa ligne de pied (totaux) est ignorée ;
- s'il recouvre une plage nommée, seule la plage est lue.

Le **nom de la feuille** compte aussi : la plage `tags` de la feuille `config` donne `config.tags`. Une feuille `root` n'ajoute rien. Une feuille en `[]` doit contenir une seule liste.

| Table | Résultat |
|---|---|
| `root`, deux colonnes sans en-têtes | Paires clé/valeur ; `tag-listing.path` crée un niveau |
| `root`, trois colonnes ou plus | Liste à la racine |
| Avec une colonne `$_name` | Map : la valeur de la colonne devient la clé |
| Avec une colonne `$_title.submenu` | Liste : la ligne va dans `submenu` de la ligne qui a ce `title` |
| Autre | Liste |

- **Contenu hors table :** une ligne ou une colonne remplie qui touche une table sans en faire partie est ignorée, avec un avertissement. Il faut alors agrandir la table.
- **Nom de plage :** `tag_listing_tags` donne `tag-listing.tags` si `tag-listing` existe déjà dans `root`. Sinon, le nom entier devient une seule clé : `tag-listing-tags`.
- **Colonne ou clé en `[]` :** liste séparée par des virgules. Des guillemets protègent une virgule : `a, "b, c"`. Les éléments sont du texte ; les éléments vides sont retirés.
- **Cellule vide :** ignorée, sauf pour une clé en `[]`, qui donne une liste vide. `null` donne une valeur nulle.
- **Même clé, valeurs différentes :** avertissement, et la dernière valeur est gardée.
- **Colonnes `$_` :** une seule par table.
- **Erreurs qui arrêtent l'extraction :** parent introuvable, en double ou en boucle, formule en erreur (`#REF!`), deux classeurs du même nom, valeur de réglage inconnue.

## Limite

`file-by: folder` extrait comme `file`. La réunion des fichiers d'un dossier (merge) n'est pas encore faite.
