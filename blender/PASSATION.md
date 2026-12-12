# Heat Run — passation pour la session Blender sur le PC

Tu reprends un projet de jeu avec moi (Louis). **Réponds toujours en français.**

## Le projet
« Heat Run » est un roguelite de courses de rue, au tour par tour, avec des cartes.
- Il est fait en three.js r128 et publié comme artifact claude.ai par une autre session Claude (cloud), qui garde le code du jeu.
- Direction artistique : **BD néon encrée**. Rendu en aplats (toon), gros contours noirs, trame de points, néons cyan, magenta et orange, ville de nuit à 3 h du matin.
- Le jeu doit rester **original** : aucune voiture, marque ou logo réel copié.

## Ta mission ici : modéliser dans Blender pendant que je regarde en direct
Les fichiers de ce dossier :
- `heatrun_live.py` : module Blender. Une fois installé et démarré (barre latérale N → onglet Heat Run → Démarrer), il exécute dans mon Blender ouvert le code Python qu'on lui envoie, sur 127.0.0.1:9876 seulement.
- `envoyer.py` : envoie un script au Blender ouvert.
  - `python envoyer.py script.py`
  - `python envoyer.py -c "print(bpy.app.version_string)"`
  - Il affiche la sortie, et l'erreur complète en cas d'échec.

Méthode :
1. Écris des scripts `bpy` courts, étape par étape : carrosserie, puis vitres, puis roues, etc. Je vois chaque étape apparaître.
2. Nomme les objets clairement (`RunnerGT_Body`, `RunnerGT_Wheel_FL`…) et range-les dans une collection `RunnerGT`, pour qu'un script relancé remplace l'ancien objet au lieu de le dupliquer.
3. Pour vérifier toi-même, fais un rendu dans un fichier (`bpy.ops.render.render(write_still=True)`) et regarde l'image avant de me la montrer.
4. **Je veux peu d'allers-retours.** Chaque essai raté me coûte des crédits. Vérifie, regroupe les corrections, puis montre-moi.

## 1re voiture : la Runner GT (la voiture du joueur)
- Coupé sportif polyvalent, compact, bas et nerveux. Couleur principale **cyan néon `#2ee6ff`**.
- Échelle (unités = mètres, axe X = longueur, avant vers +X) :
  - longueur 3,75, largeur 1,8 ;
  - caisse de 0,5 de haut posée à 0,24 du sol (toit vers 1,1 à 1,15) ;
  - rayon de roue 0,34, empattement environ 2,3.
- Silhouette :
  - capot plongeant (nez à 42 % de la hauteur de caisse) ;
  - habitacle vitré légèrement reculé, toit court ;
  - flancs un peu bombés ;
  - passages de roues marqués.
- Détails :
  - phares fins étirés et feu de jour LED ;
  - bandeau de feux arrière rouge sur toute la largeur ;
  - lame avant et diffuseur en carbone ;
  - 2 sorties d'échappement chromées ;
  - jantes 5 branches ;
  - motif « flamme / chaleur » sur les flancs, dans une couleur contrastée ;
  - aileron discret en option, sous forme d'objet séparé.
- **Pour le jeu, reste léger : moins de 15 000 triangles au total.** Garde des matériaux simples, une couleur de base par matériau (Principled BSDF), sans textures lourdes. Le jeu ajoute lui-même l'effet toon et les contours.

## Export pour le jeu
- glTF binaire **`runner_gt.glb`** dans ce dossier, +Y en haut.
- Modificateurs appliqués, échelle appliquée (1,1,1), origine au sol au centre de la voiture.
- Roues en objets séparés, nommées `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR`, avec l'origine au centre du moyeu, pour pouvoir les faire tourner.
- Matériaux nommés `Paint`, `Glass`, `Carbon`, `Chrome`, `Tail`, `Head`, `Tire`, `Rim`. Le jeu remplace `Paint` par la couleur choisie.
- Ensuite, je rapporterai le `.glb` à la session cloud, qui l'intégrera au jeu.

## 2e étape : une illustration de carte en style BD
- Scène avec la Runner GT pour la carte **Nitro**, la voiture qui crache des flammes, ou pour une autre carte que je choisirai.
- Rendu Cycles avec **Freestyle** pour les contours noirs épais, ombrage en aplats.
- Format portrait 3:4, par exemple 768×1024. Exporter en PNG.

## Règles
- Ne mets jamais mes informations personnelles dans un service extérieur.
- Pas de clé ou de mot de passe collé dans la conversation.
- Ne publie ni n'envoie rien sur Internet sans me demander.
