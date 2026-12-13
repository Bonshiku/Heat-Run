# Décors de course : objets phares à modéliser dans Blender

Les 3 mondes (un par acte de la Liste noire, ordre fixe) sont construits en code dans `gfx3d.js`
(`WORLDS`, `makeSky`, zones `metro`, `corniche`, `montagne` dans `buildTrack`).
Les objets ci-dessous y sont des blocs provisoires : chacun peut être remplacé par un .glb fait main,
comme les voitures (pas de modèle existant ni d'IA).

Unités du jeu : 1 unité ≈ 1 m. Une case = 4 m le long de la route (axe +x = sens de la course),
une voie = 2,7 m. Le côté « loin » de la route (−z) est le plus visible depuis la caméra.
Garder les objets côté loin sous ~10 m de haut : dans les virages, plus haut cache la route.

## 1. Le Port (acte 1)
| Objet | Taille indicative | Remarque |
|---|---|---|
| `grue_portique.glb` | 16 × 30 × 10 m | grue à conteneurs, feu rouge en haut |
| `conteneur.glb` | 6,1 × 2,5 × 2,4 m | matériau `Paint` recolorable |
| `bollard.glb` | 0,4 × 0,5 m | bitte d'amarrage jaune |
| `cargo_coque.glb` | ~110 × 7 × 12 m | quai des cargos : coque rouge/bleu acier, hublots éclairés, nom « ATLAS NOIR » à la proue |
| `cargo_chateau.glb` | 14 × 9 × 11 m + cheminée | château arrière, fenêtres éclairées, cheminée bande rose |
| `passerelle.glb` | 11 m | passerelle d'embarquement en pente |

## 2. Le Centre néon (acte 2) : la station de métro
| Objet | Taille indicative | Remarque |
|---|---|---|
| `rame_metro.glb` | 18,4 × 3 × 2,7 m par voiture | fenêtres éclairées (matériau émissif), bande rose |
| `quai_module.glb` | 6 × 1,15 × 4,4 m | bord jaune, se répète tous les 6 m |
| `pilier_carrele.glb` | 0,7 × 3,9 × 0,7 m | carrelage blanc |
| `tete_station.glb` | 1,6 × 5,4 × 9 m | entrée/sortie de la station, panneau « MÉTRO » |
| `panneau_central.glb` | 3,2 × 0,8 m | nom de station (inventé : CENTRAL) |
| `marquise_cinema.glb` | 8 × 0,9 × 2,4 m | boulevard : marquise « LE MIRAGE » avec ampoules qui défilent (animées en code) |
| `enseigne_drapeau.glb` | 0,25 × 3 à 4 × 1,1 m | enseigne verticale (HÔTEL, BAR, CINÉ, JEUX) |

## 3. Les Hauteurs (acte 3)
| Objet | Taille indicative | Remarque |
|---|---|---|
| `phare.glb` | Ø 2 × 9 m + lanterne | rayures blanc/rouge, faisceau qui tourne (fait en code) |
| `glissiere.glb` | module 4 m × 0,7 m | glissière de sécurité + poteaux |
| `rocher_a/b/c.glb` | 2 à 5 m | low-poly, facettes nettes |
| `pin_parasol.glb` | 4 à 6 m | corniche |
| `sapin.glb` (+ variante neige) | 3 à 6 m | montagne |
| `panneau_chute_pierres.glb` | 1,8 m | triangle rouge |
| `tour_prise_eau.glb` | Ø 3,5 × 3 m + cabine | barrage : tour dans le lac, reliée par une passerelle |
| `abri_vanne.glb` | 2,2 × 1,5 × 1,6 m | barrage, côté aval |
| `bouee.glb` | Ø 0,56 m | ligne de bouées rouges et blanches |
