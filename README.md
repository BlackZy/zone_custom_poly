# 📍 PolyMap — Custom Polygon Map (FiveM)

PolyMap est une interface NUI permettant d’afficher une carte personnalisée avec des zones polygonales dynamiques, compatibles ESX / QBCore / Qbox ou standalone.

Elle supporte :

* affichage de polygones dynamiques
* zoom souris
* déplacement drag
* calibration précise monde → image
* synchronisation serveur
* exports utilisables par d'autres scripts

---

## 📦 Installation

Place la ressource dans ton dossier :

```
resources/[ui]/polymap
```

Puis ajoute dans ton `server.cfg` :

```
ensure polymap
```

---

## 📁 Structure

```
polymap/
 ├─ html/
 │   ├─ index.html
 │   ├─ app.js
 │   ├─ styles.css
 │   └─ map.png
 ├─ client.lua
 ├─ server.lua
 └─ fxmanifest.lua
```

---

## 🗺️ Commandes

| Commande         | Action               |
| ---------------- | -------------------- |
| `/mapui`         | ouvre/ferme la map   |
| `/polymap_calib` | lance la calibration |

---

## 🎮 Contrôles

| Action   | Input            |
| -------- | ---------------- |
| Zoom     | Molette souris   |
| Déplacer | Drag clic gauche |
| Fermer   | Échap            |

---

## 📐 Calibration (IMPORTANT)

La calibration sert à aligner parfaitement la map image avec le monde GTA.

Procédure :

1. Tape `/polymap_calib`
2. Clique sur ta position sur la map
3. Répète **3 fois** à différents endroits
4. Calibration sauvegardée automatiquement côté serveur

Une fois calibrée → précision parfaite.

---

## 📤 Exports disponibles

### ➕ Ajouter un polygon

```lua
exports.polymap:AddPolygonOnMap({
    id = "zone_police",
    color = "#00AAFFFF",
    points = {
        {x=0,y=0,z=0},
        {x=10,y=0,z=0},
        {x=10,y=10,z=0},
        {x=0,y=10,z=0}
    }
})
```

---

### ❌ Supprimer un polygon

```lua
exports.polymap:RemovePolygonFromMap("zone_police")
```

---

### 👁️ Afficher / cacher

```lua
exports.polymap:SetPolygonVisibility("zone_police", true)
```

---

## 🎨 Format couleur accepté

```
#RRGGBB
#RRGGBBAA
RGB
RGBA
```

Exemple :

```
#FF0000AA
```

---

## 🧠 Synchronisation NUI

Messages supportés :

| Action           | Description          |
| ---------------- | -------------------- |
| show             | ouvre la map         |
| hide             | ferme la map         |
| setPolygons      | envoie les polygons  |
| setAffine        | applique calibration |
| startCalibration | démarre calibration  |

---

## ⚙️ Performances

Optimisé pour :

* grand nombre de zones
* redraw GPU canvas
* recalcul uniquement si nécessaire

Aucun thread inutile côté client.

---

## 🔒 Sécurité

Validations côté client :

* types vérifiés
* coordonnées filtrées
* polygones invalides ignorés

---

## 🧩 Compatibilité

✔ ESX
✔ QB-Core
✔ Qbox
✔ Standalone

Aucune dépendance obligatoire.

---

## 🧪 Debug

Console F8 :

```
[polymap]
```

---

## 💡 Astuces

* Utilise la calibration une seule fois
* Ne mets pas trop de points par polygon (>100)
* Préfère plusieurs zones petites qu'une énorme

---

## 📜 Licence

Libre d'utilisation et modification.
Revente interdite.

---

## ❤️ Crédit

Développé pour serveurs FiveM RP avancés.
Optimisé pour performances + précision mapping.

---
