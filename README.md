<div align="center">

# 🎯 MouseAim Pro
### Aim Trainer & Télémétrie Souris 100% Autonome

[![Lancer la Démo](https://img.shields.io/badge/🎮%20LANCER%20L'ENTRAÎNEMENT-CLIQUEZ%20ICI-00f0ff?style=for-the-badge&logoColor=08090e)](https://patobeur.github.io/mousetraining/)
[![GitHub Pages](https://img.shields.io/badge/Démo%20en%20Ligne-GitHub%20Pages-2ea44f?style=for-the-badge&logo=github)](https://patobeur.github.io/mousetraining/)

[![Version](https://img.shields.io/badge/Version-1.1-00f0ff?style=flat-square)](https://patobeur.github.io/mousetraining/)
[![Performance](https://img.shields.io/badge/PageSpeed-100%2F100-brightgreen?style=flat-square)](https://patobeur.github.io/mousetraining/)
[![Security](https://img.shields.io/badge/Mozilla%20Observatory-Grade%20A+-2d7a4a?style=flat-square)](https://patobeur.github.io/mousetraining/)
[![Dependencies](https://img.shields.io/badge/Dépendances-0%20CDN%20(100%25%20Local)-blueviolet?style=flat-square)](https://patobeur.github.io/mousetraining/)
[![Web Audio](https://img.shields.io/badge/Audio-Procédural%20Web%20Audio-ff007b?style=flat-square)](https://patobeur.github.io/mousetraining/)

<br/>

<a href="https://patobeur.github.io/mousetraining/">
  <img src="assets/og-image.jpg" alt="MouseAim Pro - Stand de tir et télémétrie en ligne" width="100%" />
</a>

<p align="center">
  <em>👆 Cliquez sur l'image ou sur le bouton pour tester directement dans votre navigateur.</em>
</p>

</div>

---

Une application web d'entraînement au tir et d'analyse biomécanique des mouvements de souris, **100% autonome** (zéro CDN, zéro police externe, zéro fichier audio externe).

Conçue pour être déployée facilement sur :

- **GitHub Pages** : [https://patobeur.github.io/mousetraining/](https://patobeur.github.io/mousetraining/)
- Ou servie localement par un serveur HTTP. Les modules JavaScript natifs nécessitent un contexte HTTP (`http://localhost` ou GitHub Pages).

---

## 🚀 Fonctionnalités Clés

### 1. Stand de Tir (5 Modes)

- **Gridshot / Flicking :** 3 cibles dynamiques sur le terrain. À chaque élimination, une nouvelle cible apparaît instantanément pour entraîner la vitesse et la précision d'acquisition.
- **Tracking (Suivi dynamique) :** Une cible en mouvement avec accélération et rebonds physiques pour entraîner la fluidité et le suivi continu du regard et de la main.
- **Reflex Pop :** Cibles à durée de vie limitée (1.3s) qui rétrécissent. Mesure directe du temps de réaction pur (en millisecondes).
- **Micro-Shot :** Petites cibles rapprochées au centre pour entraîner les micro-ajustements et arrêts nets de souris.
- **Mode Personnalisé :** Six tailles de cible utiles, de une à six cibles et trois durées de session.
- **Mode session immersif :** Pendant le compte à rebours et le tir, la scène occupe tout le viewport tandis que l'en-tête, les réglages et le pied de page se retirent de l'écran.
- **Plein écran natif automatique :** Chaque lancement demande le plein écran du navigateur tout en conservant le mode session visuel comme solution de repli.

### 2. Télémétrie & Biomécanique Souris

- **Distance en pixels :** Comptage direct du déplacement rapporté par le navigateur, sans calibration DPI artificielle.
- **Vitesse de déplacement :** Suivi en temps réel de la vitesse instantanée, moyenne et du pic maximal en `px/s`.
- **Indice de Ligne Droite (Smoothness / Trajectory efficiency) :** Mesure mathématique du ratio entre la ligne droite idéale vers la cible et la trajectoire réelle parcourue par la main (détection des tremblements et sur-compensations).
- **Temps de Réaction :** Chronométrage précis du réflexe à chaque spawn de cible (ms).
- **Diagnostic du geste :** Détection des clics trop courts ou trop longs, biais latéral, corrections, pauses, stabilisation, dépassements, première impulsion et régularité du rythme, avec niveau de confiance.
- **Replay Visuel & Heatmap :**
   - Visualiseur de trajectoire continue (code couleur selon la vélocité).
   - Graphique de dispersion et groupement des impacts par rapport au centre des cibles.

### 3. Personnalisation & Audio Synthétisé

- **Synthétiseur Web Audio API :** Effets sonores procéduraux (impacts, bullseyes, tirs manqués, bips compte à rebours) générés à la volée, sans fichier audio externe.
- **Personnalisation du réticule :** Formes (croix classique, point dot, cercle, cercle+point), choix de la couleur hexadécimale et réglage de taille en pixels avec prévisualisation en direct.
- **Thèmes interchangeables :** Palettes Neon Arena, Tactical Amber et Focus clair, appliquées à l'interface, aux cibles et aux visualisations.
- **Sauvegarde locale & Export :** Conservation de 250 résumés de session dans `localStorage`, affichage des 25 plus récents et export des rapports complets en fichier JSON.
- **Suivi de progression :** Comparaison par mode et par configuration personnalisée, scores normalisés par seconde, mini-graphiques et premiers retours après trois sessions comparables.
- **Profils de réglage :** Étiquettes locales pour comparer séparément des essais Windows, Linux ou logiciel constructeur sans prétendre modifier ces réglages.

> **Unité de mesure :** l’application utilise directement les pixels rapportés par le navigateur. Elle ne modifie pas les réglages de la souris, du système ou du logiciel constructeur.

---

## 📂 Déploiement

### Déploiement sur GitHub Pages :

1. Créez un dépôt GitHub nommé `mousetraining`.
2. Poussez tous les fichiers du dossier :
   ```bash
   git init
   git add .
   git commit -m "feat: initial commit mouseaim pro"
   git branch -M main
   git remote add origin https://github.com/patobeur/mousetraining.git
   git push -u origin main
   ```
3. Dans GitHub : **Settings > Pages > Branch: `main` > Save**.
4. Votre application sera accessible sur `https://patobeur.github.io/mousetraining/`.

### Déploiement sur Hostinger :

1. Connectez-vous au panneau Hostinger (hPanel ou FTP).
2. Déposez l'ensemble des fichiers dans le dossier public ciblé (ex: `public_html/patobeur/games/mousetraining/`).
3. Le fichier `.htaccess` fournit une base d'en-têtes de sécurité. Vérifiez-les sur le domaine HTTPS final, en particulier HSTS qui s'applique au nom d'hôte entier.

---

## 🔒 Conformité & Sécurité

- **Zéro dépendance distante** : Aucun appel réseau externe.
- **Zéro style ou onclick inline** : Conformité stricte CSP `default-src 'self'`.
- **Navigation structurée** : onglets et contrôles natifs annotés pour les technologies d'assistance. Le terrain de jeu reste volontairement centré sur l'usage de la souris.

> GitHub Pages ignore `.htaccess`. Configurez et vérifiez les en-têtes sur chaque hébergeur au lieu de supposer un grade de sécurité.

## 🧪 Développement local

Avec Node.js installé :

```bash
npm test
npm run check
python -m http.server 8080
```

### Organisation du code

- `js/app.js` orchestre l'application sans contenir les règles internes du plein écran, du stockage ou des thèmes.
- `js/engine.js` et `js/telemetry.js` portent les règles de jeu et les métriques.
- `js/session-view.js` gère uniquement les états visuels `idle`, `countdown`, `playing`, `results` et `interrupted`.
- `js/fullscreen.js`, `js/storage.js`, `js/theme.js` et `js/crosshair.js` isolent leurs responsabilités respectives.
- `js/progress.js` calcule les tendances sans dépendre du DOM ; `js/progress-view.js` construit les cartes et mini-graphiques.
- `css/themes.css` contient uniquement les tokens de thèmes ; `css/session.css` contient uniquement la présentation immersive ; `css/style.css` contient la mise en page et les composants réutilisables.

Le rendu dynamique du DOM utilise `createElement`, `textContent` et `replaceChildren`, sans injection via `innerHTML`.
