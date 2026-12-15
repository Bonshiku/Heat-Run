# Heat Run — reprise du projet dans une nouvelle conversation

Colle ce texte (ou joins ce fichier) au début de la nouvelle conversation, avec l'archive `heat-run.zip`.

---

Tu reprends avec moi le développement de mon jeu **Heat Run**. **Réponds toujours en français.** Fais le travail toi-même et ne me pose une question que si c'est vraiment nécessaire.

## Le jeu
- Roguelite de courses de rue au tour par tour, avec des cartes. La mécanique de deck s'inspire du genre, sans rien copier d'un jeu existant.
- Structure : on affronte les 10 pilotes de la Liste noire, de Rocco à Vega. Ils ont des styles d'IA différents, avec une progression de difficulté.
- Contenu en place :
  - la Menace, 8 malus cumulables débloqués en gagnant ;
  - un garage de pièces, la réputation et la recherche police ;
  - un tutoriel à la première course ;
  - une intro cinématique avec des voix radio de la police.
- Technique : prototype **three.js r128**. `index.html` contient l'interface, les règles et l'audio ; `gfx3d.js` contient la 3D (voitures construites en code, ville, caméra).
- Contenu original obligatoire : aucune chanson, aucun personnage, aucune marque ou voiture réelle copiés.

## Où est le code
- **Artifact claude.ai** (mon jeu en ligne) : https://claude.ai/artifact/V9pzLEAUBjEdXmQEwZNvQV
  - slug `e3fb6816-20f3-4c0b-b294-a52c4e38a78e`, titre « Wanted: Blacklist — prototype » (ancien nom Heat Run) ;
  - il est **public**, donc pour republier il faut `shared_live: "public"` et `artifact_title: "Wanted: Blacklist — prototype"` ;
  - dernière version en ligne connue : `1797372202-43d5` (15/12 : choix de la voiture dans un garage modélisé dans Blender, branche claude/project-thread-aws7nq ; avant : cinématique, branche 41rjep). Copie de publication : remplacer `.glb'` par `.gltf.json'` et `/\.glb$/` par `/\.gltf\.json$/` dans gfx3d.js
  - fichiers : `index.html`, `gfx3d.js`, `trace.js`, `audio/`, `img/`, `lib/`, `vo/r1–r5.mp3`, `modeles/*.gltf.json` et `modeles/decor/*.gltf.json`, `img/bitume_port.png`.
  - **Les .glb ne sont pas acceptés par l'artifact** : à la publication, convertir chaque `modeles/X.glb` en `modeles/X.gltf.json` (glTF JSON, binaire en base64 dans `buffers[0].uri`) et remplacer `.glb'` par `.gltf.json'` dans la ligne `const GLB=` d'une copie de `gfx3d.js`. Le dépôt garde les .glb.
- **L'archive `heat-run.zip`** contient la version la plus récente, y compris des modifications **pas encore publiées** (voir plus bas). Pars de l'archive, pas de l'artifact.

## Non publié : en attente de mon accord
**Style « BD néon encrée » et overlay « caméra de police »**, testés en local sans erreur :
- `gfx3d.js` :
  - drapeau `INK` (localStorage `heatrun-style` différent de `classic`) ;
  - ombrage en aplats (`inkMat` via onBeforeCompile) ;
  - contours noirs « inverted hull » (`inkOutline`) sur les voitures.
- `index.html` :
  - classe `body.ink` ;
  - trame de points en CSS ;
  - textes « pop » façon BD ;
  - overlay `.ccam` (coins, « ● REC CAM-xx », horloge, lignes de balayage), affiché dans l'intro, en course de poursuite ou recherche ≥ 3, et sur la scène de conduite ;
  - option « Style visuel » pour revenir au rendu classique.
- **Ne publie pas sans me le demander.**

## Travail en cours : Blender
- Une session Claude Code sur mon PC modélise les voitures dans **mon** Blender, en direct. Elle utilise le module `blender/heatrun_live.py` et l'outil `blender/envoyer.py`. Briefing : `blender/PASSATION.md` ; liste des cartes, voitures et rivaux : `blender/CARTES.md`.
- Ma session cloud ne peut pas se connecter à mon PC : il refuse les sessions cloud. On ne connaît pas la cause exacte, peut-être une mise à jour de l'appli sous Windows ou une autorisation.
- Une session cloud peut aussi faire tourner Blender 5.0 elle-même : `uv venv -p python3.11` puis `uv pip install bpy`. Le rendu Cycles avec Freestyle (contours) fonctionne.
- À venir :
  - je rapporterai `runner_gt.glb` (roues `Wheel_FL/FR/RL/RR`, matériau `Paint` recolorable), à intégrer au jeu avec GLTFLoader à la place de la voiture construite en code ;
  - puis les illustrations de cartes `img/cartes/<id>.png` (3:4).

## Voix radio
- Synthèse Piper, modèle `fr_FR-upmc-medium` (voix jessica et pierre), licence **CC-BY-SA 4.0** : il faudra ajouter un crédit dans le jeu.
- Filtre radio ffmpeg : passe-bande 320–3500 Hz, compression, grésillements.
- Les voix respectent l'option « effets sonores ». Si je dis ne pas les entendre, vérifie d'abord que les effets ne sont pas coupés (bouton Options → Voix radio → Tester).

## Mes règles
- **Peu d'allers-retours :** chaque essai raté me coûte des crédits. Diagnostique à fond, regroupe les corrections, teste une seule fois (Playwright en local, et dans l'émulateur d'artifact si possible), puis publie. Si un point ne peut pas être vérifié, donne-moi un moyen de te dire ce qui se passe sur mon appareil.
- Ne mets jamais mes informations personnelles dans un service extérieur.
- Une clé ou un secret ne passe que par le formulaire sécurisé, jamais collé dans la conversation.
- Une ancienne clé Genspark traîne encore dans les secrets réseau de mon environnement « Default ». Il faut la révoquer et la supprimer : ne jamais la réutiliser.

## Idées de suite
1. Publier le style BD (avec mon accord).
2. Intégrer les modèles Blender et les illustrations de cartes.
3. Ajouter le crédit des voix CC-BY-SA.
4. Équilibrer les nouvelles cartes et les styles d'ennemis en jouant.
