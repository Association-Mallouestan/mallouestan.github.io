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

## Suivre les imports

Avec `GOOGLE_SHEETS_DEBUG=true`, chaque étape de l'[import d'un autre Google Sheet](#importer-un-autre-google-sheet) s'affiche. Les autres étapes n'affichent que les avertissements, les erreurs et les fichiers écrits. Le contenu des cellules n'est jamais affiché, sauf dans un avertissement ou une erreur qui le concerne. La CI active cette variable.

## Étapes

| Fichier | Rôle |
|---|---|
| `extract.js` | Commande : enchaîne les étapes |
| `settings.js` | 1. Prépare les réglages |
| `folder.js` | 2. Trouve les Google Sheets du dossier |
| `spreadsheet.js` | 3. Lit les tables d'un classeur |
| `cells.js` | 3. Lit la valeur d'une cellule |
| `book.js` | 3. Télécharge un classeur et trouve une plage |
| `imports.js` | 3. Lit une feuille et la source de ses `IMPORTRANGE` |
| `links.js` | 4. Remplace les liens vers d'autres Sheets par leurs données |
| `tables.js` | 5. Transforme les cellules en données |
| `convert.js` | 6. Réunit les tables selon `file-by` |
| `yaml.js` | 7. Écrit le YAML avec js-yaml |
| `retry.js` | Réessaie, pendant une minute environ, si le réseau coupe ou si Google répond 429 ou 5xx |

La connexion à Google vient de `../google-drive/google-api.mjs`.

## Contenu des cellules

| Cellule | Résultat |
|---|---|
| Texte, nombre, case à cocher | La valeur |
| Menu déroulant, chip de note | La valeur choisie ; plusieurs choix sont séparés par des virgules, à lire avec une colonne en `[]` |
| Lien ou chip vers un Google Sheet | Ses données, importées à cet endroit ([détails](#importer-un-autre-google-sheet)) |
| Chip de fichier, de lieu, de vidéo ou d'événement | Son adresse web |
| Chip de personne | Le nom affiché |
| Date | `2026-12-31`, ou `2026-12-31T10:00:00` avec une heure, quel que soit l'affichage |

## Écrire une feuille

Chaque table est un **tableau Google Sheets** (Format → Convertir en tableau) ou une **plage nommée** qui couvre les en-têtes et les données. Son nom est le chemin des données, avec `_` à la place des points et des tirets. Une feuille sans tableau ni plage nommée est lue comme une seule table.

Le tableau est plus pratique : il s'agrandit tout seul quand on ajoute une ligne. Ses différences avec une plage :

- il a toujours une ligne d'en-têtes, même pour `root` : deux colonnes, par exemple « Clé » et « Valeur », dont les titres sont ignorés ;
- sa ligne de pied (totaux) est ignorée ;
- s'il recouvre une plage nommée, seule la plage est lue ;
- s'il garde son nom par défaut (`Tableau1`) et qu'il est seul dans sa feuille, il prend le nom de la feuille. À côté d'une autre table, il faut le renommer.

**Plusieurs tables dans un classeur :** chacune va sous son nom, dans le même fichier. Mais si `root` est une liste, le fichier ne peut rien contenir d'autre : les autres tables vont dans leur propre fichier, à côté. Dans `data/courses`, le tableau `themes` donne `data/themes.yml`.

Le **nom de la feuille** compte aussi : la plage `tags` de la feuille `config` donne `config.tags`. Une feuille `root` n'ajoute rien. Ces trois façons d'écrire donnent donc la même chose, `tag-listing.tags` :

- une plage nommée ou un tableau `tag_listing_tags` dans la feuille `root` ;
- une plage nommée `tags` dans une feuille `tag-listing` ;
- un tableau `tags` dans une feuille `tag-listing`.

Si `tag-listing` existe déjà, une feuille `tag-listings` ou `tag_listing` est rangée dedans, avec un avertissement. Ce n'est pas le cas avec `file-by: sheet` ou `named`, où chaque feuille a son propre fichier.

Une feuille en `[]` doit contenir une seule liste.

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
- **Erreurs qui arrêtent l'extraction :** parent introuvable, en double ou en boucle, formule en erreur (`#REF!`) ou pas encore chargée (`#LOADING!`), deux classeurs du même nom, valeur de réglage inconnue.

## Importer un autre Google Sheet

Des données peuvent venir d'un autre fichier Google Sheets, ou d'une autre feuille du même fichier. Il y a deux façons de faire :

| | Formule `IMPORTRANGE` | Lien ou chip |
|---|---|---|
| Dans la feuille, on voit | Les données importées | Seulement le lien |
| Où vont les données | Dans la table qui contient la formule | À la place de la cellule |
| Partage de la source avec le compte de service | Conseillé | Obligatoire |
| À choisir pour | Remplir une table avec les lignes d'un autre fichier | Ranger une table, une feuille ou un fichier entier sous une clé |

### Avec `IMPORTRANGE`

1. Dans la première cellule de la table, écrire la formule, avec l'adresse et la plage entre guillemets : `=IMPORTRANGE("https://docs.google.com/spreadsheets/d/…"; "themes!A1:C50")`.
2. Autoriser l'accès quand Google Sheets le demande.
3. Partager le fichier source en lecture avec le compte de service, pour garder l'adresse des chips et le format des dates.

- La table s'agrandit toute seule jusqu'à la fin des données importées.
- Si la source est partagée, elle est lue directement, même si l'import est en erreur ou en cours de chargement.
- Sinon, les valeurs affichées sont lues : les chips deviennent du simple texte, et une date peut devenir un nombre (`46387`) si sa colonne n'est pas au format Date.
- Si des cellules remplies bloquent l'import, elles ne sont pas écrasées : la formule reste en `#REF!` et l'extraction s'arrête.
- Dans une autre formule, comme `QUERY(IMPORTRANGE(…))`, ou si l'adresse vient d'une autre cellule, seul le résultat affiché est lu. La table doit alors le contenir en entier.

### Avec un lien ou une chip

Dans la table `root`, la clé est `themes` et la valeur est un lien vers une feuille qui contient une seule table :

| Clé | Valeur |
|---|---|
| `themes` | lien vers la feuille « Thèmes » |

Résultat :

```yaml
themes:
  - id: nature
    title: Nature
  - id: histoire
    title: Histoire
```

- La cellule ne contient que le lien : une chip, ou un texte avec un lien. Une adresse affichée en toutes lettres reste une adresse.
- L'adresse choisit ce qui est importé :

| Adresse | Données importées |
|---|---|
| Sans `gid=` | Toutes les tables du fichier |
| Avec `gid=` | Les tables de cette feuille |
| Avec `gid=` et `&range=A1:C20` | Seulement cette plage |

- Une table seule donne directement ses données. Plusieurs tables sont rangées sous leurs noms. Si l'une est une liste `root`, elle seule est importée, avec un avertissement : il faut alors un lien par feuille.
- Dans une colonne en `[]`, une table liée d'une seule colonne donne une liste simple.
- Les liens contenus dans les données importées sont suivis aussi.
- Un lien vers sa propre feuille reste du texte.
- Un lien ne peut pas servir de clé ou d'en-tête.
- Un fichier non partagé, une feuille ou une plage introuvable, ou des liens en boucle arrêtent l'extraction.

### Ce que fait le connecteur

```mermaid
stateDiagram-v2
  state "Lire les cellules de la feuille" as Lire
  state "Lire la source de l'IMPORTRANGE" as Source
  state "Prendre les cellules de la source" as Origine
  state "Garder les valeurs affichées" as Affichees
  state "Agrandir la table" as Agrandir
  state "Examiner les liens de la table" as Liens
  state "Lire le fichier, la feuille ou la plage liée" as Cible
  state "Mettre les données à la place du lien" as Remplacer
  state "Convertir les tables" as Convertir
  state "Écrire les fichiers YAML ou JSON" as Ecrire
  state "Arrêter sans rien écrire" as Arret
  state formule <<choice>>
  state lisible <<choice>>
  state lien <<choice>>
  state trouve <<choice>>
  state valide <<choice>>

  [*] --> Lire
  Lire --> formule
  formule --> Source : formule IMPORTRANGE
  formule --> Liens : aucun import
  Source --> lisible
  lisible --> Origine : source lisible
  lisible --> Affichees : non partagée, en boucle ou import bloqué
  Origine --> Agrandir
  Affichees --> Agrandir
  Agrandir --> Liens

  Liens --> lien
  lien --> Cible : lien vers un autre Sheet ou une autre feuille
  lien --> Convertir : plus aucun lien à suivre
  Cible --> trouve
  trouve --> Remplacer : données lues, leurs propres liens compris
  trouve --> Arret : non partagé, introuvable ou en boucle
  Remplacer --> Liens

  Convertir --> valide
  valide --> Ecrire : aucune erreur
  valide --> Arret : cellule en erreur ou pas encore chargée
  Ecrire --> [*]
  Arret --> [*]
```

Les données liées passent par les mêmes étapes de lecture : elles peuvent donc contenir des `IMPORTRANGE` et d'autres liens. Les fichiers ne sont écrits qu'une fois tous les classeurs convertis.

Avec `GOOGLE_SHEETS_DEBUG=true`, chaque étape du diagramme s'affiche :

| Ligne | Ce qu'elle dit |
|---|---|
| `[import]` | Formule trouvée, source lue ou valeurs affichées gardées (avec la raison), table agrandie |
| `[lien]` | Lecture de la cible, tables lues, données mises à la place du lien, ou lien laissé en texte |

Un arrêt affiche toujours son erreur, même sans cette variable.

## Limite

`file-by: folder` extrait comme `file`. La réunion des fichiers d'un dossier (merge) n'est pas encore faite.
