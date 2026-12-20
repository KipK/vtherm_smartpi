# Versatile Thermostat SmartPI

[Lire la version anglaise](README.md)

<p align="center">
  <img src="assets/brand/logo.png" alt="SmartPI Logo" width="300" />
</p>

<p align="center">
  <strong>Régulation PI auto-adaptative pour Home Assistant</strong>
</p>

<p align="center">
  Un régulateur PI basé sur un modèle thermique qui apprend le comportement réel de votre pièce et adapte la régulation automatiquement — au-delà des approches à coefficients fixes.
</p>

> [!IMPORTANT]
> Comme TPI, SmartPI est disponible uniquement pour les VTherms configurées avec un switch, une vanne ou une entité climate avec contrôle de la vanne.

## 🌟 Qu'est-ce que SmartPI ?

SmartPI est un algorithme de contrôle thermique avancé basé sur un modèle de premier ordre (1R1C) et non sur une boucle PID classique. Il apprend la capacité de chauffe de la pièce, le taux de perte thermique et les temps morts, puis utilise ce modèle pour calculer une commande de chauffage bien plus précise qu'un contrôleur proportionnel à temps fixe.

- **Modèle thermique 1R1C** : Apprend le gain de chauffe, le taux de déperdition et les temps morts de votre pièce à partir d'observations réelles — aucun réglage manuel nécessaire
- **Gains PI auto-calculés** : Calcule Kp et Ki automatiquement à partir de la constante de temps de la pièce et du temps mort appris, via des règles IMC et heuristiques
- **Feed-forward basé sur le modèle** : Estime la puissance de maintien nécessaire au point de consigne, introduite progressivement pendant que le modèle est appris
- **Anticipation (chauffage et refroidissement)** : Lit la température que la pièce s'apprête à atteindre, à partir de sa pente et du temps entre une commande et son effet, pour baisser la commande en avance et limiter le dépassement des émetteurs lents
- **Gouvernance Safety-First** : Une matrice par régime gèle ou déverrouille l'apprentissage et l'adaptation des gains selon le contexte opérationnel
- **Choix du démarrage de l'apprentissage** : amorçage (cycles d'hystérésis à pleine puissance jusqu'à ce que le modèle soit appris) ou démarrage direct (régulation PI dès la première minute avec des impulsions de mesure légères, répétées jusqu'à ce que les premières mesures soient conservées)
- **Pause de l'apprentissage** : par une entité de perturbation (invités, cheminée, soleil, ou un `input_boolean` activé à la main) ; la régulation continue avec le modèle déjà appris. Une entité de chauffage indisponible (chaudière arrêtée, dégivrage) dit à SmartPI quand l'émetteur ne peut pas produire : l'apprentissage ne compte alors aucune puissance et l'intégrale est maintenue
- **Chauffage et refroidissement** : chaque mode conserve son propre taux de chauffe ou de refroidissement appris, son temps mort et son retard de l'émetteur
- **Calibration** : quelques impulsions de mesure près de la consigne mesurent de nouveau la pièce (la réponse d'abord) et corrigent la vitesse de chauffe lorsqu'elle est nettement fausse ; sur demande (peut être appelée par une automatisation) ou d'elle-même par une nuit calme tant que la réponse de la pièce (temps mort et retard de l'émetteur) n'est pas confirmée
- **Stabilisation à la consigne** : dans la bande morte, l'intégrale continue à vitesse réduite, et une option y ajoute une part du terme proportionnel pour amortir les oscillations lentes autour de la consigne
- **Linéarisation de courbe de vanne** : Traduit la demande SmartPI en position de vanne adaptée au comportement non linéaire des vannes thermostatiques (TRV), et compense le seuil et la plage d'ouverture réglés dans Versatile Thermostat (par exemple le seuil de `3%` qu'impose une Sonoff TRVZB)
- **Modulation fine de la vanne** : Sur une vanne, répartit chaque cycle entre les deux ouvertures de vanne qui encadrent la demande, pour une chaleur plus fine et beaucoup moins de mouvements de vanne
- **Chauffage à eau chaude** : Pour des radiateurs ou un plancher chauffant à eau chaude, régule en puissance à une température d'eau de référence : avec une sonde de température d'eau dès que la température de l'eau de départ varie (loi d'eau, ou chaudière ou ballon dont l'eau peut baisser), sans sonde pour une loi d'eau seulement (Home Assistant 2026.11 ou plus récent)
- **Diagnostics détaillés** : Publie l'état de l'apprentissage, l'état du modèle et les données de régulation — consultable via une carte Markdown Home Assistant dédiée ou le panel de régulation [Equinox](https://github.com/KipK/equinox)
- **Tableau de bord VTherm** : Lorsque le [tableau de bord VTherm](https://github.com/bontiv/vtherm_dashboard) facultatif (0.3 ou supérieur) est installé, SmartPI y ajoute un widget d'état de l'apprentissage, un bilan de chauffe sur 24 heures, une page Régulation avec le modèle de la pièce et des graphiques sur 24 heures, ainsi que ses réglages et ses actions, sans configuration (voir [Tableau de bord VTherm](documentation/fr/vtherm_smartpi.md#tableau-de-bord-vtherm))
- **Outils de l'assistant** : Outils en lecture seule pour l'API LLM de Home Assistant (Assist, serveur MCP) pour lire la régulation et l'historique d'un thermostat, expliquer pourquoi sa commande a bougé et lister ce qui retient l'apprentissage

## 🔗 Intégration avec Versatile Thermostat

Cette intégration étend l'intégration populaire [Versatile Thermostat](https://github.com/jmcollin78/versatile_thermostat) en ajoutant l'algorithme SmartPI comme plugin. Versatile Thermostat fournit déjà une gestion complète des thermostats dans Home Assistant, et avec SmartPI vous obtenez :

- des algorithmes de contrôle de température professionnels
- une intégration transparente avec les configurations VT existantes
- des options de personnalisation par appareil
- des valeurs par défaut globales pour une installation simplifiée

## 📊 Suivi de régulation avec Equinox

SmartPI publie un résumé structuré de diagnostics que la [carte Lovelace Equinox](https://github.com/KipK/equinox) détecte automatiquement. Une fois Equinox installé et configuré pour votre entité Versatile Thermostat, son panel **Régulation** donne accès au suivi d'apprentissage SmartPI, à la fiabilité du modèle, au détail des commandes, aux graphes d'historique et aux actions de maintenance.

![Vue d'ensemble du panel de régulation SmartPI dans Equinox](https://github.com/KipK/equinox/raw/master/assets/screens/regul-overview.png)

![Section apprentissage SmartPI dans Equinox](https://github.com/KipK/equinox/raw/master/assets/screens/regul-learning.png)

## 📦 Installation

SmartPI nécessite **Versatile Thermostat 10.6.2 ou supérieur**. Si la version installée est trop ancienne ou ne peut pas être vérifiée, SmartPI ne se charge pas et affiche une notification persistante Home Assistant. Mettez à jour Versatile Thermostat, puis redémarrez Home Assistant.

### Via le Marketplace de Home Assistant (HACS) (recommandé)

<!-- ha-marketplace:exclude-start -->
[![Ouvrir votre instance Home Assistant et ouvrir un dépôt dans le Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=KipK&repository=vtherm_smartpi&category=integration)

Home Assistant antérieur à 2026.11 : [ouvrir dans HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=KipK&repository=vtherm_smartpi&category=integration).
<!-- ha-marketplace:exclude-end -->

1. Assurez-vous que le Marketplace est disponible dans Home Assistant (avant Home Assistant 2026.11, installez [HACS](https://hacs.xyz/))
2. Cliquez sur le bouton ci-dessus ou ajoutez manuellement ce dépôt dans le Marketplace (HACS avant Home Assistant 2026.11)
3. Recherchez "Versatile Thermostat SmartPI" dans le Marketplace (HACS avant Home Assistant 2026.11)
4. Installez l'intégration
5. Redémarrez Home Assistant
6. Ajouter l'intégration `Vtherm_smartpi` depuis Paramètres / Appareils et Services / Integration
7. Configurez l'algorithme SmartPI dans vos appareils Versatile Thermostat

### Installation manuelle

1. Téléchargez la dernière version depuis la page [Releases](https://github.com/KipK/vtherm_smartpi/releases)
2. Extrayez le fichier `vtherm_smartpi.zip`
3. Copiez le dossier `custom_components/vtherm_smartpi` dans le répertoire `custom_components` de Home Assistant
4. Redémarrez Home Assistant
5. Configurez comme indiqué ci-dessus

> **Capteur de température lent ou peu précis ?** Avec une sonde à résolution grossière (0,2 °C) ou qui publie rarement (quelques fois par heure), l'apprentissage initial est plus long et peut demander d'élargir les seuils d'hystérésis du bootstrap. Voir [Hystérésis du bootstrap selon le capteur](documentation/fr/vtherm_smartpi.md#hystérésis-du-bootstrap-selon-le-capteur).

## 📖 Documentation

La documentation complète est disponible en français :

- 🇫🇷 [Documentation utilisateur (Français)](documentation/fr/vtherm_smartpi.md)
- 🇫🇷 [Bonnes pratiques pour bien apprendre (Français)](documentation/fr/bonnes_pratiques.md)
- 🇫🇷 [Documentation technique (Français)](documentation/fr/technical_doc.md)

## 👥 Auteurs

- [@KipK](https://github.com/KipK)
- [@gael1980](https://github.com/gael1980)

## 🤝 Contribution

Les contributions sont bienvenues ! Consultez la documentation pour les lignes directrices de développement et les procédures de test.

## 🙏 Remerciements

- [@gael1980](https://github.com/gael1980) pour les fondations scientifiques et la théorie derrière SmartPI
- [@caiusseverus](https://github.com/caiusseverus) pour son [simulateur de chauffage](https://github.com/caiusseverus/heating-simulator) et son aide pour les tests de SmartPI et son expertise
- [@jmcollin](https://github.com/jmcollin78) pour le développement de [Versatile Thermostat](https://github.com/jmcollin78/versatile_thermostat)
- [@bontiv](https://github.com/bontiv) pour le site [Versatile Thermostat](https://www.versatile-thermostat.org/)
- Tous les testeurs qui ont aidé lors du développement de SmartPI

## ☕ Soutien

Si SmartPI vous est utile, vous pouvez soutenir son développement ici :

<p>
  <a href="https://www.buymeacoffee.com/kipk" target="_blank" rel="noopener noreferrer">
    <img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" width="217" height="60" />
  </a>
</p>

## 📄 Licence

Ce projet est distribué selon les conditions de la licence Apache 2. Voir [LICENSE](LICENSE) pour plus de détails.
