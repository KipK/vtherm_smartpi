# SmartPI

- [SmartPI](#smartpi)
  - [Ce que fait SmartPI](#ce-que-fait-smartpi)
  - [Avant de commencer](#avant-de-commencer)
  - [Installation et mise en place](#installation-et-mise-en-place)
    - [Ajouter l'intégration SmartPI](#ajouter-lintégration-smartpi)
    - [Sélectionner SmartPI dans Versatile Thermostat](#sélectionner-smartpi-dans-versatile-thermostat)
      - [Configuration par thermostat](#configuration-par-thermostat)
  - [Tableau de bord VTherm](#tableau-de-bord-vtherm)
    - [Les deux widgets d'un thermostat SmartPI](#les-deux-widgets-dun-thermostat-smartpi)
    - [Réglages SmartPI d'un thermostat](#réglages-smartpi-dun-thermostat)
    - [Réglages par défaut dans la configuration générale](#réglages-par-défaut-dans-la-configuration-générale)
    - [Actions](#actions)
  - [Vannes de radiateur et linéarisation](#vannes-de-radiateur-et-linéarisation)
    - [Pourquoi une vanne peut être difficile à réguler](#pourquoi-une-vanne-peut-être-difficile-à-réguler)
    - [Ce que fait la linéarisation](#ce-que-fait-la-linéarisation)
    - [Quand l'activer](#quand-lactiver)
    - [Choisir les valeurs](#choisir-les-valeurs)
    - [Modulation fine de la vanne](#modulation-fine-de-la-vanne)
    - [Réglages de vanne dans Versatile Thermostat](#réglages-de-vanne-dans-versatile-thermostat)
  - [Chauffage à eau chaude](#chauffage-à-eau-chaude)
    - [À quoi sert l'option](#à-quoi-sert-loption)
    - [Quand l'utiliser](#quand-lutiliser)
    - [Mise en place de l'option](#mise-en-place-de-loption)
    - [Avec une sonde](#avec-une-sonde)
    - [Sans sonde](#sans-sonde)
    - [Où placer la sonde](#où-placer-la-sonde)
    - [Changer l'option](#changer-loption)
    - [Coûts connus](#coûts-connus)
    - [Diagnostics](#diagnostics)
  - [Temps mort et retard de l'émetteur](#temps-mort-et-retard-de-lémetteur)
  - [Phases de fonctionnement](#phases-de-fonctionnement)
    - [Phase d'apprentissage](#phase-dapprentissage)
      - [Comment le bootstrap chauffe](#comment-le-bootstrap-chauffe)
      - [Étape 1 — Mesure des temps morts](#étape-1--mesure-des-temps-morts)
      - [Étape 2 — Apprentissage des déperditions (`b`)](#étape-2--apprentissage-des-déperditions-b)
      - [Étape 3 — Apprentissage du gain de chauffe (`a`)](#étape-3--apprentissage-du-gain-de-chauffe-a)
      - [Sortie du bootstrap](#sortie-du-bootstrap)
      - [Démarrage direct](#démarrage-direct)
    - [Phase stable](#phase-stable)
    - [Calibration](#calibration)
    - [Modèle de pièce](#modèle-de-pièce)
  - [Réglages conseillés](#réglages-conseillés)
  - [Configuration](#configuration)
  - [Diagnostics et carte Markdown](#diagnostics-et-carte-markdown)
  - [Panel de régulation avec Equinox](#panel-de-régulation-avec-equinox)
  - [Outils de l'assistant (LLM)](#outils-de-lassistant-llm)
    - [Activation](#activation)
    - [Outils](#outils)
    - [Historique](#historique)
    - [Expliquer la commande](#expliquer-la-commande)
    - [Diagnostic](#diagnostic)
  - [Services](#services)
    - [`set_smartpi_learning`](#set_smartpi_learning)
    - [`reset_smartpi_learning`](#reset_smartpi_learning)
    - [`force_smartpi_calibration`](#force_smartpi_calibration)
    - [`reset_smartpi_integral`](#reset_smartpi_integral)
  - [Glossaire](#glossaire)

## Ce que fait SmartPI

SmartPI est une alternative au TPI classique pour Versatile Thermostat.

Son objectif est simple : au lieu d'utiliser un comportement fixe, il apprend comment votre pièce chauffe et refroidit réellement, puis adapte automatiquement la régulation. Chaque VTherm SmartPI reste mono-mode : HEAT ou COOL, jamais les deux à la fois. Quand un thermostat passe de HEAT à COOL (par exemple une pompe à chaleur qui chauffe l'hiver et rafraîchit l'été par le même émetteur), SmartPI garde ce qu'il a appris pour chaque mode : la vitesse de chauffe ou de refroidissement `a`, les temps morts et le retard de l'émetteur reviennent avec leur mode, et le coefficient de pertes `b` est commun aux deux modes.

Concrètement, SmartPI apprend :

- à quelle vitesse l'équipement actif chauffe ou refroidit la pièce,
- à quelle vitesse l'extérieur réchauffe ou refroidit passivement la pièce,
- combien de temps la pièce met à réagir quand l'équipement démarre.

À partir de là, SmartPI construit une commande de chauffage ou de
refroidissement généralement plus précise qu'un TPI fixe :

- il corrige l'écart actuel à la consigne,
- il estime la puissance nécessaire pour tenir la consigne,
- il applique des protections près de la consigne pour limiter les dépassements et les oscillations inutiles.

Il n'est pas nécessaire de connaître la théorie des boucles PI pour utiliser SmartPI. L'idée importante est surtout qu'il a besoin d'une première période d'apprentissage avant de réguler dans son mode normal.

## Avant de commencer

Un guide court des bonnes pratiques pour bien apprendre, de l'amorçage à la régulation au quotidien : [Bonnes pratiques](bonnes_pratiques.md).

Pour que SmartPI apprenne correctement, le thermostat doit disposer :

- d'une température intérieure fiable,
- d'une température extérieure,
- d'assez de temps pour observer des phases normales de chauffe et de refroidissement.

Pendant la première phase d'apprentissage, essayez d'éviter :

- les fenêtres ouvertes longtemps,
- les gros changements de planning,
- les apports de chaleur inhabituels comme un fort ensoleillement, une cheminée ou beaucoup de présence,
- les modifications répétées des réglages SmartPI alors que l'apprentissage est encore en cours.

Deux conseils pratiques aident beaucoup :

- laissez SmartPI fonctionner sans interruption pendant le premier ou les deux premiers jours,
- en HEAT, utilisez une consigne suffisamment au-dessus de la température extérieure ; en COOL, une température extérieure suffisamment au-dessus de la consigne aide à rendre les réponses active et passive observables.

En pratique, l'apprentissage peut prendre de quelques heures à 48 heures sur les systèmes lents ou très inertiels.

## Installation et mise en place

Installez l'intégration via HACS (ou manuellement) comme décrit dans le [README](../../README.fr.md), puis redémarrez Home Assistant.

Deux étapes sont nécessaires après le redémarrage : ajouter l'intégration SmartPI dans Home Assistant, puis l'activer dans Versatile Thermostat.

### Ajouter l'intégration SmartPI

Allez dans **Paramètres → Intégrations → Ajouter une intégration**, puis recherchez *SmartPI*.

Lors de la première installation, SmartPI crée automatiquement une entrée de configuration par défaut avec des valeurs adaptées. Vous pouvez modifier ces valeurs par défaut globales ensuite depuis **Paramètres → Intégrations → SmartPI → Configurer**.

### Sélectionner SmartPI dans Versatile Thermostat

Une fois l'intégration SmartPI ajoutée, ouvrez la configuration de l'appareil Versatile Thermostat que vous souhaitez piloter avec SmartPI. Dans l'étape **Underlyings**, repérez le sélecteur d'algorithme et choisissez **SmartPI**.

![VT underlyings — sélection de l'algorithme SmartPI](../../assets/screens/config_algo.png)

Répétez cette étape pour chaque thermostat que vous souhaitez faire fonctionner avec SmartPI.

#### Configuration par thermostat

Pour ajouter SmartPI à un thermostat supplémentaire, ouvrez la configuration de l'intégration SmartPI et ajoutez une nouvelle entrée de thermostat. Sélectionnez le thermostat cible dans la liste, puis ajustez les paramètres selon vos besoins.

![SmartPI — configuration par thermostat](../../assets/screens/config_smartpi.png)

Les paramètres disponibles sont identiques à ceux des valeurs par défaut globales, avec en plus l'option de chauffage à eau chaude (voir [Chauffage à eau chaude](#chauffage-à-eau-chaude)) et deux entités facultatives propres à ce thermostat, l'une qui suspend l'apprentissage et l'autre qui dit à SmartPI quand l'émetteur ne peut pas produire (voir [Suspendre l'apprentissage](#suspendre-lapprentissage)). Tout paramètre défini ici remplace la valeur globale correspondante pour ce thermostat uniquement.

Une entrée SmartPI désactivée est ignorée. Un thermostat dont l'entrée dédiée est désactivée utilise l'entrée de valeurs par défaut activée, ou les valeurs intégrées s'il n'en existe pas, et les thermostats qui dépendent d'une entrée sont rechargés lorsqu'elle est désactivée ou supprimée. Si l'entrée de valeurs par défaut a été supprimée, elle est recréée lorsque vous réajoutez l'intégration SmartPI.

## Tableau de bord VTherm

Le tableau de bord VTherm (intégration `vtherm_dashboard`, version 0.4 ou ultérieure) est un compagnon facultatif. Lorsqu'il est installé, SmartPI y ajoute ses écrans automatiquement, sans réglage. Si le tableau de bord est installé après SmartPI, redémarrez Home Assistant. Sans lui, rien ne change.

### Les deux widgets d'un thermostat SmartPI

La vue d'un thermostat SmartPI affiche deux widgets, juste après les alertes.

**Widget SmartPI.** Il dit où en est l'apprentissage et ce que SmartPI fait.

- **Les trois étapes.** *Découverte* : SmartPI observe comment la pièce réagit. *Apprentissage* : SmartPI régule et affine son modèle de la pièce à chaque mesure valable. *Maîtrisé* : le modèle est fiable, SmartPI le surveille et l'ajuste si la pièce change. *Maîtrisé, à confirmer* : le modèle est complet, SmartPI attend encore quelques mesures concordantes pour le confirmer.
- **Progression.** Une barre suit l'étape en cours. Pendant les impulsions de mesure de la découverte, le widget indique le nombre d'impulsions faites à la place.
- **En ce moment.** Ce que fait le chauffage : thermostat éteint, chauffe en tout-ou-rien (découverte), impulsion de mesure, calibration en cours, puissance maximale pour rejoindre la consigne, chauffe coupée parce que la pièce dépasse la consigne, à la consigne (maintien), ou rejoint la consigne.
- **Calibration.** Pendant une calibration, une ligne dit si SmartPI l'a lancée ou si elle a été demandée, et son étape : attente entre deux impulsions, repos avant une impulsion, impulsion à pleine puissance, chauffage arrêté. Tant qu'elle attend sa prochaine impulsion, la ligne ajoute pourquoi, par exemple *coupure de chauffage prévue* (`waiting_reason` dans les [diagnostics](diagnostics.md#diagnostics-live)).
- **Ce que SmartPI attend.** Ce bloc n'apparaît que lorsque l'apprentissage attend quelque chose. Il donne la cause en mots simples et ce qu'il faut faire, par exemple : *Température extérieure absente* (vérifiez le capteur extérieur du thermostat), *Un temps plus froid* (l'écart entre l'intérieur et l'extérieur est trop faible : les mesures reprendront par temps plus froid), *Une nuit ou un temps couvert* (le soleil fausse les mesures), *Des changements de consigne* (la pièce reste à la consigne : SmartPI apprend surtout lors des montées et baisses de consigne programmées), *Perturbation signalée* ou *Chauffage indisponible* (l'entité configurée est active, voir [Suspendre l'apprentissage](#suspendre-lapprentissage)). Les codes sont décrits dans la [synthèse des diagnostics](diagnostics.md#synthèse).
- **Reprendre l'apprentissage.** Lorsque l'apprentissage a été mis en pause par le service, le bloc affiche *Apprentissage en pause* et un bouton **Reprendre l'apprentissage**. Le widget n'a pas de bouton de pause.

Tant que les diagnostics sont indisponibles, le widget l'indique au lieu d'afficher des valeurs vides.

**Widget Chauffe.** Il montre la puissance de chauffe appliquée, l'écart à la consigne (température de la pièce moins consigne) et un bilan des dernières 24 heures en deux chiffres :

- **Écart habituel** : l'écart typique entre la pièce et la consigne (médiane de l'écart absolu, pondérée par la durée) ;
- **Plus grand dépassement** : le plus haut dépassement de la consigne ; en refroidissement, le plus grand passage sous la consigne. *aucun* s'il n'y a pas eu de dépassement.

Les deux chiffres sont calculés hors changements de consigne : une période commence à un changement de consigne et dure jusqu'à ce que la pièce atteigne la nouvelle consigne, donc une montée programmée ne fausse pas le bilan. Le thermostat éteint, la découverte et la calibration sont aussi exclus. Avec moins d'une heure de temps retenu, le widget affiche *Pas encore assez de temps stabilisé* ; pendant la découverte, *Bilan disponible après la découverte*.

### Page Régulation

Le menu d'un thermostat SmartPI contient une entrée **Régulation**, juste sous **Vue d'ensemble**. La page, intitulée **Régulation SmartPI**, reprend d'abord les deux widgets de la vue d'ensemble, **SmartPI** et **Chauffe** (voir plus haut), côte à côte, puis affiche trois cartes en lecture seule :

- **Modèle de la pièce** : A (vitesse à laquelle le chauffage réchauffe la pièce à pleine puissance, en °C/h), B (vitesse à laquelle la pièce perd sa chaleur, par heure), la constante de temps de la pièce en heures (*pas encore fiable* tant que SmartPI ne la juge pas fiable), le temps mort et la constante de réponse du [modèle de réponse](#glossaire). Sous **Apprentissage** : l'apprentissage actif ou suspendu (et par quoi), l'étape, et les mesures de A et de B par rapport à leur objectif : les échantillons du bootstrap pendant le bootstrap, les mises à jour acceptées ensuite.
- **A et B sur 24 heures** : un graphique de A et de B, chacun avec son échelle, avec des bandes pour l'étape d'apprentissage et la cause d'une suspension.
- **Régulation sur 24 heures** : un graphique des gains Kp et Ki, puis un graphique de l'intégrale (°C·min).

Les graphiques couvrent les dernières 24 heures, sans sélecteur de dates ni outils. Ils lisent l'attribut `history` enregistré du capteur de diagnostic (voir les [diagnostics](diagnostics.md)) : un enregistreur qui garde moins d'historique en montre moins.

### Réglages SmartPI d'un thermostat

Le menu d'un thermostat SmartPI contient une section **Paramètres SmartPI**, à la fin du menu sous un titre **SmartPI** : ces réglages appartiennent à l'intégration SmartPI, qui les enregistre et les applique, et non à la configuration de Versatile Thermostat. Elle reprend les paramètres de la configuration, par blocs : *Essentiel* (bande morte, démarrage de l'apprentissage) et *Réglages avancés* (repliés) ; avec des réglages propres, s'ajoutent *Suspendre l'apprentissage quand…* (entités de perturbation et de chauffage indisponible), *Vanne* (pour un thermostat à vanne) et *Chauffage à eau chaude*. Les explications de chaque champ sont celles de la configuration de l'intégration.

- **Réglages par défaut ou propres.** Un bandeau indique si le thermostat utilise les réglages SmartPI par défaut (champs en lecture seule) ou ses propres réglages. **Personnaliser ce thermostat** crée des réglages propres, copiés des valeurs en vigueur : la régulation ne change pas. **Revenir aux réglages par défaut** supprime ces réglages propres après confirmation ; les valeurs par défaut peuvent être différentes. Ces deux boutons agissent immédiatement.
- **Enregistrer.** Les modifications restent un brouillon jusqu'à **Enregistrer** (ou **Annuler** pour les abandonner). Elles sont vérifiées comme dans la configuration de l'intégration, puis le ou les thermostats concernés sont rechargés (quelques secondes), ce que la carte annonce avant l'enregistrement. Une valeur refusée est signalée sous son champ.
- **Administrateur.** Seul un administrateur Home Assistant peut lire et modifier ces réglages ; les autres utilisateurs voient un message à la place.

### Réglages par défaut dans la configuration générale

La configuration générale du tableau de bord contient une section **SmartPI : réglages par défaut**, à la fin du menu sous un titre **SmartPI**. Elle modifie l'entrée de valeurs par défaut (voir [Installation et mise en place](#installation-et-mise-en-place)) avec les mêmes règles d'enregistrement, et indique combien de thermostats l'utilisent. Les paramètres propres à un thermostat (vanne, eau chaude, entités de suspension) n'y figurent pas.

### Actions

Sous les champs de la section d'un thermostat, trois actions utilisent les services de SmartPI :

- **Reprendre l'apprentissage**, visible seulement lorsque l'apprentissage est en pause ;
- **Lancer une calibration** (voir [Calibration](#calibration)), après confirmation : SmartPI fait des impulsions de mesure et la température de la pièce peut bouger un peu ;
- **Réinitialiser l'apprentissage…**, après confirmation : tout ce que SmartPI a appris sur la pièce est effacé et l'apprentissage reprend depuis le début. Cette action est irréversible.

## Vannes de radiateur et linéarisation

Cette section concerne uniquement les thermostats qui pilotent directement une vanne, par exemple une tête thermostatique de radiateur.

### Pourquoi une vanne peut être difficile à réguler

Une vanne de radiateur ne se comporte pas toujours comme un chauffage électrique.

Avec un chauffage électrique, demander `40%` produit généralement environ deux fois plus de chaleur que demander `20%`. Avec beaucoup de vannes de radiateur, ce n'est pas aussi régulier : les premiers pourcents peuvent ne presque rien faire, puis une petite ouverture supplémentaire peut laisser passer beaucoup d'eau chaude.

Sur certaines installations, une vanne peut déjà laisser passer la majorité du débit alors qu'elle n'est ouverte qu'à environ `20%`. Ensuite, ouvrir davantage change beaucoup moins le débit.

En pratique, cela peut donner ce type de sensation :

| Commande envoyée à la vanne | Effet possible sur le radiateur                                   |
| --------------------------- | ----------------------------------------------------------------- |
| `0%` à quelques pourcents   | pas de chaleur visible                                            |
| petite ouverture            | le radiateur commence seulement à chauffer                        |
| environ `15%` à `25%`       | grande partie du débit déjà présente                              |
| au-delà                     | changement plus faible, parfois surtout plus de bruit hydraulique |

Les valeurs exactes dépendent de la vanne, du corps de vanne, de l'équilibrage du radiateur et de l'installation hydraulique. Il faut donc éviter de chercher une valeur parfaite au premier essai.

### Ce que fait la linéarisation

La linéarisation de courbe de vanne sert à traduire la demande SmartPI en position de vanne.

SmartPI continue de raisonner en demande de chauffe simple :

- `0%` signifie pas de chauffe,
- `50%` signifie une demande moyenne,
- `100%` signifie une demande maximale.

La linéarisation transforme ensuite cette demande en ouverture de vanne à partir de deux ouvertures que l'on peut repérer sur le radiateur :

- la **dernière ouverture froide** : la plus grande ouverture à laquelle le radiateur reste froid ;
- l'**ouverture radiateur chaud** : l'ouverture à partir de laquelle le radiateur est chaud sur toute sa surface. Ouvrir davantage n'ajoute ensuite que peu de chaleur.

| Demande SmartPI       | Ouverture envoyée à la vanne                                                  |
| --------------------- | ----------------------------------------------------------------------------- |
| `0%`                  | `0%` (vanne fermée)                                                           |
| de `0%` à `90%`       | en ligne droite, de la dernière ouverture froide à l'ouverture radiateur chaud |
| de `90%` à `100%`     | de l'ouverture radiateur chaud à l'ouverture maximale de vanne                 |

Presque toute la plage de demande est ainsi utilisée dans la petite zone où la vanne change réellement la chaleur du radiateur, au lieu d'envoyer directement la demande brute à la vanne.

Cette correction ne remplace pas l'apprentissage SmartPI. Elle aide seulement SmartPI à parler plus naturellement à une vanne non linéaire.

### Quand l'activer

Activez cette option si :

- votre thermostat VTherm est de type vanne,
- SmartPI pilote directement une ouverture de vanne,
- le radiateur semble passer rapidement de froid à très chaud avec seulement quelques pourcents d'ouverture,
- les petites variations de commande donnent des réactions trop fortes ou trop irrégulières.

L'option est proposée uniquement pour les thermostats qui exposent une commande de vanne.

### Choisir les valeurs

| Paramètre                       | À quoi il sert                                                                                | Valeur de départ |
| ------------------------------- | --------------------------------------------------------------------------------------------- | ---------------- |
| **Dernière ouverture froide**   | Plus grande ouverture à laquelle le radiateur reste froid.                                    | `7%`             |
| **Ouverture radiateur chaud**   | Ouverture à partir de laquelle le radiateur est chaud sur toute sa surface.                   | `15%`            |
| **Ouverture maximale de vanne** | Limite facultative de l'ouverture, par exemple si le radiateur est bruyant à pleine ouverture. | `100%`           |

Les valeurs par défaut conviennent comme point de départ : la mesure est facultative. Elle affine le réglage d'un radiateur dont la vanne commence à chauffer nettement plus tôt ou plus tard. Une erreur de lecture de `1` ou `2%` n'a pas de conséquence notable.

Pour mesurer les deux ouvertures :

1. Pendant la mesure, réglez l'ouverture de la vanne vous-même, sans que le thermostat ne la modifie (par exemple avec l'entité d'ouverture de la tête dans Home Assistant).
2. Partez d'un radiateur froid, avec de l'eau chaude disponible au départ du circuit.
3. Partez de la vanne fermée et ouvrez-la par pas de `1%`, en attendant quelques minutes entre deux pas.
4. Après chaque pas, touchez le tuyau d'arrivée côté radiateur, juste après la vanne. La **dernière ouverture froide** est la dernière ouverture à laquelle ce tuyau reste froid, c'est-à-dire celle qui précède le premier pas où il tiédit.
5. Continuez à ouvrir par pas de `1%`, en laissant au radiateur le temps de chauffer entièrement avant chaque nouveau pas. L'**ouverture radiateur chaud** est la première ouverture à laquelle le radiateur est chaud sur toute sa surface, jusqu'en bas.

Refaites la mesure après un réglage du té de réglage du radiateur, ou après un recalibrage ou un remplacement de la tête : ces deux ouvertures changent avec eux.

Les valeurs doivent respecter dernière ouverture froide < ouverture radiateur chaud < ouverture maximale de vanne. Sinon, le formulaire indique le champ à corriger.

Après un changement, laissez SmartPI fonctionner plusieurs cycles avant de juger le résultat. Une seule chauffe ne suffit pas toujours à conclure.

### Modulation fine de la vanne

Versatile Thermostat envoie à la vanne un pourcentage entier d'ouverture : l'ouverture évolue donc par pas d'au moins `1%`. Sur une vanne thermostatique raide, dont l'essentiel de la chaleur vient des premiers pourcents d'ouverture, un pas représente une forte variation de chaleur. Une régulation qui se stabilise entre deux pas oscille alors entre eux : la vanne va et vient de nombreuses fois par heure et la température de la pièce dérive lentement de part et d'autre de la consigne.

Avec la **modulation fine de la vanne**, SmartPI répartit chaque cycle entre les deux ouvertures de vanne qui encadrent sa demande. La part du cycle passée à l'ouverture la plus haute correspond à la position de la demande entre les deux ouvertures : la chaleur moyenne sur le cycle suit donc la demande. L'ordre des deux parties alterne d'un cycle à l'autre : avec une demande stable, la vanne bouge environ une fois par cycle, d'un pas. Le temps qui n'a pas pu être passé à l'ouverture la plus haute (un changement ne peut avoir lieu qu'à un calcul) est reporté sur les cycles suivants. La répartition est recalculée en cours de cycle lorsque la demande varie de plus d'un pas de vanne ou que la consigne change.

L'option tient compte des réglages d'ouverture de Versatile Thermostat (seuil, ouvertures minimale et maximale, degré de fermeture maximale) pour savoir quelles commandes donnent des ouvertures physiques distinctes ; avec plusieurs vannes, elle retient la plus grossière. Elle fonctionne avec ou sans linéarisation de vanne.

Elle n'agit qu'en phase stable, pour une commande de vanne. Elle n'agit pas pendant les impulsions d'apprentissage du démarrage par amorçage et de la calibration, thermostat à l'arrêt, pendant une coupure du chauffage au-dessus de la consigne, pendant une priorité de sécurité de Versatile Thermostat, ni pour une commande tout ou rien. La régulation elle-même est inchangée : seule l'ouverture envoyée à la vanne diffère, et l'apprentissage lit l'ouverture que Versatile Thermostat a réellement appliquée.

L'option n'est proposée que pour les thermostats qui pilotent une vanne, dans les réglages SmartPI du thermostat, à côté de la linéarisation de vanne. Elle est désactivée par défaut. Sur une vanne à pas fins, elle change peu de chose. Activez-la sur une vanne thermostatique raide dont la régulation oscille entre deux ouvertures ; sans elle, la vanne garde une seule ouverture par calcul. Avec la linéarisation activée, la courbe compte : si le radiateur continue de chauffer davantage bien au-delà de l'ouverture radiateur chaud réglée, la pièce peut osciller avec des coupures de chauffe répétées au-dessus de la consigne ; corrigez la courbe ou désactivez l'option.

Tant qu'elle choisit l'ouverture, `live.power.fine_valve_modulation_active` vaut `true` dans les [diagnostics](./diagnostics.md).

### Réglages de vanne dans Versatile Thermostat

En mode vanne, Versatile Thermostat peut filtrer, retarder ou transformer l'ouverture demandée par SmartPI avant qu'elle n'atteigne la vanne. SmartPI utilise pour l'apprentissage l'ouverture retenue que lui transmet Versatile Thermostat. Il s'agit d'une valeur de commande, pas d'une mesure de la position physique de la vanne. Le filtrage limite néanmoins la résolution des commandes. Lorsque la linéarisation de vanne est activée, SmartPI compense la transformation de l'ouverture pour que sa courbe de vanne reste exprimée en ouvertures physiques de la vanne.

| Réglage Versatile Thermostat                                                                                              | Effet sur les commandes SmartPI                                                                                                     | Valeur recommandée                          |
| ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| **Seuil de régulation** (`auto_regulation_dtemp`)                                                                          | Filtre les petites variations de l'ouverture demandée et force à `0%` toute ouverture inférieure au seuil. | `0` si le matériel le permet ; au moins `3%` pour la Sonoff TRVZB, selon la recommandation VT |
| **Période minimale de régulation** (`auto_regulation_periode_min`)                                                         | Retient un changement de commande de la vanne jusqu'à l'expiration de la période depuis le changement précédent, sauf lors du redémarrage d'un cycle. | `0` si le matériel le permet ; sinon conserver la période qu'il impose |
| **Seuil d'ouverture**, **Ouvertures minimales**, **Ouvertures maximales**, **Fermetures maximale**                        | Modifient l'ouverture envoyée à la vanne. Avec la linéarisation de vanne, SmartPI compense le seuil et les ouvertures minimale et maximale ; il ne peut pas compenser une fermeture maximale inférieure à `100`, ni des réglages différents entre les vannes d'un même thermostat. | Les valeurs qu'impose le matériel ; avec la linéarisation, fermeture maximale `100` et mêmes réglages sur toutes les vannes |

Pour la Sonoff TRVZB, la [documentation Versatile Thermostat](https://github.com/jmcollin78/versatile_thermostat/blob/10.6.2/documentation/en/over-climate.md#self-regulation) recommande un seuil de régulation d'au moins `3%` pour éviter une possible perte de calibration de la vanne. Conservez ce seuil, ainsi que la linéarisation de vanne SmartPI, même si SmartPI signale le code `dpercent_filter`. Un seuil non nul ne démontre pas, à lui seul, un échec de l'apprentissage.

En contrôle direct de vanne `over_climate`, VT relève aussi le seuil d'ouverture pour qu'il soit au moins égal au seuil de régulation. Avec la linéarisation de vanne, SmartPI compense ce seuil : les ouvertures de la courbe de vanne restent celles mesurées sur la vanne.

Versatile Thermostat applique les ouvertures minimales et maximales dans l'unité de l'entité vanne : sur une vanne dont la plage va de `0` à `255`, une ouverture maximale de `255` correspond à la pleine ouverture et `128` à environ la moitié. Le seuil d'ouverture reste un pourcentage de la commande. SmartPI convertit les ouvertures minimale et maximale en pourcentage de la plage annoncée par la vanne ; les ouvertures de la courbe de vanne SmartPI sont toujours des pourcentages de cette plage.

L'arrondi entier de la position de la vanne (pas de `1%`) s'applique toujours. Un seuil de régulation inférieur à `1` n'a donc aucun effet supplémentaire.

SmartPI lit ces réglages dès que le mode vanne du thermostat et la plage de ses vannes sont connus et les publie sous `live.valve` dans les [diagnostics](./diagnostics.md) : le seuil de régulation et la période minimale de régulation, avec les codes `dpercent_filter` (seuil de `1` ou plus) et `period_filter` (période minimale supérieure à `0`). Ces deux codes sont informatifs : ils peuvent subsister lorsque le matériel impose ces réglages et ne prouvent pas, à eux seuls, un échec de l'apprentissage. `opening_remap_compensated` vaut `true` lorsque SmartPI compense une transformation d'ouverture active. Lorsque la linéarisation de vanne est activée et que la transformation ne peut pas être compensée (code `opening_remap`), SmartPI affiche en plus un avertissement dans Home Assistant **Paramètres > Réparations**. L'avertissement disparaît lorsque la transformation peut être compensée ou a disparu ; un avertissement ignoré reste ignoré.

Le seuil de régulation et la période minimale de régulation se configurent dans le menu **Sous-jacents** des réglages de Versatile Thermostat. Réglez-les à `0` uniquement si le matériel le permet. Si le radiateur ne commence à chauffer qu'au-delà d'une certaine ouverture, réglez la dernière ouverture où il reste froid dans **Dernière ouverture froide** de la courbe de vanne SmartPI plutôt que comme ouverture minimale VT. Ne désactivez la linéarisation de vanne SmartPI que si SmartPI ne peut pas compenser la transformation d'ouverture VT.

## Chauffage à eau chaude

### À quoi sert l'option

Sur un émetteur à eau chaude (radiateurs ou plancher chauffant) alimenté par une chaudière, une pompe à chaleur ou un ballon, la puissance fournie pour une commande donnée suit la température de l'eau de départ. Cette température suit en général la température extérieure (la loi d'eau) : une même commande donne alors une puissance différente en semaine douce et en vague de froid. L'eau d'un circuit maintenu à température fixe baisse elle aussi par moments : chaudière qui ne s'allume pas, ballon vidé ou délesté, départ partagé avec la production d'eau chaude sanitaire. Avec une pièce à 20 °C, un radiateur alimenté à 55 °C fournit environ 58 % de ce qu'il fournit à 75 °C, et à 45 °C environ 39 % ; un plancher chauffant alimenté à 35 °C fournit environ 55 % de ce qu'il fournit à 45 °C, et à 30 °C environ 34 %.

Avec l'option, SmartPI lit la température de l'eau de départ et régule en puissance à une température d'eau de référence : il divise sa commande par la part de la puissance de référence que l'émetteur fournit à la température d'eau mesurée (le facteur de puissance de l'émetteur), et apprend la pièce dans cette puissance de référence. La vitesse de chauffe apprise `a` reste alors la même d'une saison à l'autre.

### Quand l'utiliser

Cochez l'option pour un radiateur ou un plancher à eau chaude :

- avec une sonde de température d'eau, dès que la température de l'eau de départ varie, par une loi d'eau ou non (chaudière ou ballon maintenu à température fixe dont l'eau peut baisser) ;
- sans sonde, seulement quand la température d'eau suit la température extérieure (loi d'eau), car l'option coupe alors le feed-forward extérieur.

Laissez-la décochée pour un radiateur électrique, et pour un circuit d'eau à température fixe sans sonde. Elle se règle par thermostat et n'a aucun effet en refroidissement. Elle demande Home Assistant 2026.11 ou plus récent.

### Mise en place de l'option

L'option **Chauffage à eau chaude** se trouve dans les réglages SmartPI d'un thermostat, à la création de l'entrée et dans ses options. Quand elle est cochée, un second écran, **Chaudière / eau de départ**, demande :

- **Type d'émetteur** : **Radiateurs** ou **Plancher chauffant**. Il fixe la température d'eau de départ à laquelle l'émetteur fournit sa puissance de référence : 75 °C pour des radiateurs, 45 °C pour un plancher chauffant. Cette référence est une unité de puissance, pas une température que l'eau doit atteindre : une chaudière limitée à 60 °C ou une pompe à chaleur fonctionnent de la même façon, et le facteur de puissance de l'émetteur reste alors sous 1 même par grand froid.
- **Utiliser une sonde de température d'eau** : à cocher quand une sonde mesure la température de l'eau de départ de l'émetteur.
- **Sonde de température d'eau** : l'entité de la sonde, affichée quand la case précédente est cochée.

### Avec une sonde

SmartPI lit la sonde à chaque calcul. Seul un état numérique compte : `unavailable`, `unknown` et un état non numérique comptent comme une absence de valeur.

- La température d'eau n'est échantillonnée que pendant que l'émetteur est commandé à l'état marche sans interruption depuis 5 minutes (la moitié du temps de marche pour les marches plus courtes) : une eau de départ froide au début d'un cycle ne dit rien de l'émetteur. Les échantillons sont filtrés avec une constante de temps de 5 minutes.
- Le facteur de puissance de l'émetteur vient de la température d'eau filtrée, de la température de la pièce et du type d'émetteur. Il vaut au plus 1 et ne descend jamais sous 0,05. Un relais garde une valeur sur tout un cycle ; une vanne prend une nouvelle valeur quand elle varie de plus de 2 %.
- Le premier facteur attend trois échantillons de chauffe pris à au moins une heure d'intervalle : un échantillon seul peut lire une eau stagnante qui refroidit pendant que la chaudière est arrêtée. D'ici là, la commande n'est pas divisée et seul l'apprentissage de `a` attend (`skip: waiting for water sample`) ; `b`, le temps mort et les impulsions de mesure continuent. La médiane des trois derniers échantillons de chauffe est le facteur de chauffe auquel l'état appris est converti (voir [Changer l'option](#changer-loption)).
- La puissance que le PI peut demander est limitée au facteur : l'émetteur ne peut pas fournir plus que cette part de la puissance de référence.
- La vitesse de chauffe apprise `a` et la puissance de maintien sont exprimées en puissance à la température d'eau de référence. Le coefficient de pertes `b` ne dépend pas du facteur.

**Eau trop froide.** Quand l'eau moyenne de l'émetteur est à moins de 4 K au-dessus de la pièce, l'émetteur fournit peu et de façon bruitée. L'apprentissage de `a` est sauté (`skip: water too cold`) jusqu'à ce que l'écart dépasse de nouveau 5 K ; `b` continue d'apprendre. L'apprentissage de `a` est aussi sauté tant que le facteur est à une de ses limites, 0,05 ou une température d'eau au-dessus de celle de référence (`skip: water output limited`). La régulation continue.

**Sonde absente.** Tant que la sonde ne donne pas de valeur, SmartPI garde le dernier facteur (il est sauvegardé, un redémarrage le reprend) et suspend tout apprentissage avec la raison `water temperature missing` ; l'intégrale reste libre. Avant le premier facteur, `learning.block_reason` vaut `water temperature missing` tant que la sonde ne donne pas de valeur et `waiting for water sample` quand elle en donne une ; avec `waiting for water sample`, seul l'apprentissage de `a` attend. Les échantillons de chauffe déjà pris sont sauvegardés : un rechargement ou un redémarrage les garde. SmartPI ne juge pas la santé de la sonde : c'est le rôle de Versatile Thermostat.

**Entité de chauffage indisponible.** Avec l'[entité de chauffage indisponible](#suspendre-lapprentissage) configurée, la température d'eau n'est pas échantillonnée tant qu'elle est à `on`, et le facteur de puissance en vigueur est maintenu : la commande garde son facteur. Quand la chaleur revient, la sonde est échantillonnée aussitôt (l'attente de 5 minutes ci-dessus ne compte que depuis l'ouverture de la vanne ou le début du cycle) ; le premier échantillon après le retour relance le filtre, et les échantillons des 5 minutes suivantes sont pris sans filtre, pour que le facteur suive le départ pendant qu'il chauffe. L'apprentissage compte la puissance que l'émetteur délivre maintenant : la commande multipliée par le facteur de la lecture d'eau présente (non filtrée) sur le facteur en vigueur. Les échantillons de chauffe derrière le premier facteur ne sont pas pris tant que l'entité est à `on` ni pendant ces 5 minutes après le retour, et le premier facteur n'en est pas tiré.

### Sans sonde

La commande n'est pas divisée et le feed-forward extérieur est coupé (raison `no water sensor`), car la loi d'eau suit déjà la température extérieure ; l'intégrale porte la puissance de maintien. L'apprentissage continue comme pour tout autre émetteur. Sans sonde, l'option ne convient qu'à une loi d'eau : laissez-la décochée quand l'eau est maintenue à température fixe.

### Où placer la sonde

- Sur le départ commun aux émetteurs du circuit, avant la vanne ou la tête thermostatique propre à la pièce, pas après : après la vanne, l'eau mesurée suivrait le propre cycle de chauffe de la pièce, et le facteur avec elle.
- Avec une vanne mélangeuse, après la vanne mélangeuse : la sonde lit l'eau qui arrive aux émetteurs. Un ballon qui alimente directement les émetteurs se lit à sa sortie chauffage.
- Avec une loi d'eau, quand la chaudière le permet, désactivez son influence d'ambiance et son abaissement de nuit, pour que la température d'eau suive la seule loi d'eau.
- Une sonde qui ne voit pas de débit pendant la priorité eau chaude sanitaire (interne à la chaudière, ou sur un tuyau que la vanne de priorité coupe) peut rester chaude alors que le chauffage ne reçoit rien. SmartPI ne peut pas le voir : seule l'**Entité de chauffage indisponible** couvre ce cas (voir [Suspendre l'apprentissage](#suspendre-lapprentissage)).

### Changer l'option

L'option, le type d'émetteur et la sonde peuvent être changés sur un thermostat qui a déjà appris. L'état appris est converti une fois, pas réinitialisé : la vitesse de chauffe et ses mesures sont converties au facteur de chauffe (la médiane de trois échantillons de chauffe pris à au moins une heure d'intervalle, jamais un relevé d'eau isolé), l'état du PI et les commandes précédentes au facteur en vigueur, pour que la commande ne saute pas. Couper la sonde ou l'option reconvertit de la même façon, au facteur de chauffe sauvegardé. Le modèle de pièce repart de zéro, et ce qui retient la puissance de la commande sur une courte durée (fenêtres, historique de commandes) est oublié. Passer de « avec sonde » à « sans sonde » déplace la puissance de maintien dans l'intégrale ; l'inverse l'en sort.

### Coûts connus

- Sur un plancher lent, la régulation remonte plus tard et peut rester plus chaude au début d'un abaissement.
- Sans sonde, l'anticipation extérieure est coupée : les remontées sont plus lentes.

### Diagnostics

Le bloc `live.water` publie le mode, le type d'émetteur, la température d'eau filtrée, le facteur de puissance de l'émetteur en vigueur et l'état « eau trop froide ». Voir [Chauffage à eau chaude](diagnostics.md#chauffage-à-eau-chaude) dans le guide des diagnostics.

## Temps mort et retard de l'émetteur

SmartPI décrit le temps qui sépare une commande de son effet par deux grandeurs seulement, et toute cette documentation, les diagnostics et les cartes utilisent ces deux noms.

- **Temps mort** : le début de la réponse, le temps qu'il faut après la mise en chauffe pour que la pièce commence à réagir (le temps entre un changement de la commande et le premier mouvement visible de la température de la pièce). SmartPI le mesure après un démarrage de la chauffe (`model.deadtime_heat_s` ; après un démarrage du refroidissement en COOL, `model.deadtime_cool_s`). Le bootstrap le mesure (voir l'[étape 1](#étape-1--mesure-des-temps-morts)) et SmartPI continue de le mesurer à chaque démarrage. La règle des gains lit le temps mort après un démarrage (elle attend un temps mort apparent). Tant que le modèle de réponse ci-dessous n'est pas publié, les maintiens de l'intégrale après un démarrage ou une reprise et l'horizon de repli de l'anticipation le lisent aussi.
- **Retard de l'émetteur** (`T_ar`, le temps de séjour moyen d'Astrom et Hagglund) : le temps moyen d'arrivée de la chaleur, compté depuis le changement de la commande : le temps mort plus le reste du chemin que la chaleur met pour atteindre la pièce. Il est toujours au moins égal au temps mort, typiquement environ deux fois plus long. Le modèle de réponse ci-dessous le mesure : l'horizon de l'anticipation et le modèle de pièce le lisent.

SmartPI ajuste aussi un modèle de réponse sur des événements de mesure entiers (impulsions, phases du bootstrap, impulsions de calibration, et retours au confort de la régulation la nuit) : un temps mort (`model.dead_time_s`) suivi du reste du retard de l'émetteur (`model.response_time_constant_s` : la part du retard de l'émetteur après le temps mort, due à l'émetteur, à l'air et à la masse proche ensemble), avec sa source, sa confiance et le temps mort effectif (le temps mort plus la moitié du reste du retard de l'émetteur, `analysis.control.effective_dead_time_s`). L'apprentissage de `a` et `b` le lit : aucune fenêtre d'apprentissage de la phase d'apprentissage avant lui, la chaleur réellement délivrée lorsque `a` est appris, et l'attente avant le début d'une fenêtre d'apprentissage après un démarrage ou un arrêt de la chauffe. L'horizon de l'anticipation est son retard de l'émetteur, la bande proche en chauffage lit son temps mort effectif au-dessus de la consigne et son retard de l'émetteur au-dessous, les impulsions de calibration sont dimensionnées à partir des deux, et les impulsions de mesure du démarrage direct continuent tant qu'il n'est pas publié. Lorsque le modèle ne sépare pas le temps mort (`dead time assumed`), ces usages prennent la borne prudente : le retard de l'émetteur entier pour l'horizon et ses trois quarts comme temps mort effectif. Les maintiens de l'intégrale après un démarrage de la chauffe, une reprise de fenêtre ou de délestage, ou la fin d'une période de chauffage indisponible durent son temps mort effectif ; les gains gardent le temps mort après un démarrage (`analysis.control.gain_delay_s` ; voir les [diagnostics](diagnostics.md#modèle-de-réponse)).

## Phases de fonctionnement

### Phase d'apprentissage

SmartPI démarre dans une phase d'apprentissage qui dure jusqu'à la publication d'un premier modèle thermique. L'option **Démarrage de l'apprentissage** choisit comment cette phase se déroule :

- **Amorçage** (bootstrap, par défaut) : cycles d'hystérésis à pleine puissance, puis régulation une fois le modèle appris (de quelques heures à deux jours). Il est décrit ci-dessous.
- **Démarrage direct** : régulation PI dès la première minute avec des impulsions de mesure légères près de la consigne : trois au début, davantage jusqu'à ce que des valeurs soient conservées et que le modèle de réponse soit publié (voir [Démarrage direct](#démarrage-direct)).

Le choix s'applique quand l'apprentissage repart d'un état vierge : un nouveau thermostat, ou un thermostat dont l'apprentissage a été réinitialisé avec `reset_smartpi_learning`. Un thermostat qui a déjà appris garde son modèle et le démarrage avec lequel son apprentissage a commencé ; changer l'option prend effet à sa prochaine réinitialisation de l'apprentissage.

Avec le démarrage par amorçage, SmartPI utilise une stratégie de chauffe simple pour observer le comportement de la pièce, puis en extrait les paramètres physiques dont il a besoin pour réguler correctement.

#### Comment le bootstrap chauffe

Pendant le bootstrap, SmartPI ne cherche pas à maintenir la température avec précision. Il alterne entre chauffe complète et arrêt complet pour observer des réponses thermiques nettes :

- la chauffe démarre quand la température descend sous `consigne - 0.3°C`,
- la chauffe s'arrête quand la température monte au-dessus de `consigne + 0.5°C`.

Cela produit des oscillations de température visibles, qui sont attendues et volontaires à ce stade.

#### Étape 1 — Mesure des temps morts

La première chose que SmartPI doit apprendre est **le temps de réaction de la pièce** quand la chauffe démarre : le *temps mort* (voir [Temps mort et retard de l'émetteur](#temps-mort-et-retard-de-lémetteur)), c'est-à-dire le temps entre le moment où SmartPI envoie une commande de chauffe et le moment où la température intérieure commence à monter. La première phase de chauffe donne aussi le modèle de réponse, qui indique combien de temps l'émetteur continue d'agir après un arrêt.

Le temps mort dépend du type d'émetteur, de la taille de la pièce et du placement du capteur.

SmartPI continue de mesurer le temps mort de chauffe à chaque démarrage de chauffe qui suit un arrêt assez long, et publie la médiane des dernières mesures. Une pièce qui se réchauffe déjà avant le démarrage du chauffage, par exemple au lever des occupants, ferait paraître la chauffe plus réactive qu'elle ne l'est. SmartPI compare donc la température à l'évolution qu'elle suivait avant le démarrage, lue une fois que l'émetteur a cessé d'agir après le dernier arrêt (un retard de l'émetteur du modèle de réponse après cet arrêt). Lorsque cette évolution est trop forte ou trop irrégulière pour distinguer la chauffe, la mesure est écartée et le temps mort précédent est conservé. Une pièce qui se réchauffait avant le démarrage, ou un démarrage qui suit un arrêt trop court pour juger de son évolution, ne raccourcit jamais le temps mort : seule une mesure au moins aussi longue que la valeur en vigueur est retenue.

#### Étape 2 — Apprentissage des déperditions (`b`)

Une fois que la première phase de chauffe a donné un modèle de réponse (voir [Temps mort et retard de l'émetteur](#temps-mort-et-retard-de-lémetteur)), SmartPI commence à collecter des **observations de refroidissement** : il mesure à quelle vitesse la pièce perd sa chaleur quand le chauffage est éteint.

À partir de ces observations, il calcule `b`, le coefficient de déperdition thermique. Ce paramètre représente la vitesse à laquelle la pièce se refroidit en fonction de la différence entre température intérieure et extérieure.

SmartPI a besoin d'au moins 5 observations de refroidissement valides avant que `b` soit considéré comme utilisable.

Dans un long refroidissement, les murs et les pièces voisines rendent de la chaleur à l'air, si bien que les observations tardives montrent une déperdition trop faible. SmartPI garde comme référence la moyenne des deux premières observations d'un refroidissement : une observation plus de 25 % sous cette référence, et les suivantes du même refroidissement, ne sont pas utilisées (`skip: b low late in passive period`). Un redémarrage qui n'est pas repris termine pour `b` le refroidissement en cours (`skip: b passive period not observed`) : `b` est de nouveau appris dès le prochain arrêt du chauffage.

#### Étape 3 — Apprentissage du gain de chauffe (`a`)

SmartPI collecte aussi des **observations de chauffe** : il mesure à quelle vitesse la pièce se réchauffe pour une commande de chauffe donnée. Celles faites avant que `b` ait ses 5 observations sont conservées et recalculées dès que `b` est connu.

À partir de ces observations, il calcule `a`, le gain de chauffe. Ce paramètre représente l'efficacité avec laquelle votre système de chauffage fait monter la température intérieure.

Après un démarrage de chauffe, la pièce se réchauffe progressivement : l'émetteur, l'air et la sonde mettent un certain temps avant que la température monte à plein régime. SmartPI ignore le début de chaque phase pendant un retard de l'émetteur (celui du modèle de réponse), puis tient compte de la chaleur réellement délivrée. Après un arrêt, l'émetteur continue de chauffer : une observation de refroidissement commence un retard de l'émetteur après l'arrêt et tient compte de la chaleur que l'émetteur donne encore, dès que `a` est connu (les observations de refroidissement faites avant sont alors recalculées). `a` n'est publié qu'une fois le modèle de réponse connu (ou après 4 phases de chauffe sans lui, par exemple avec une sonde qui rapporte trop rarement). Une phase de chauffe est une période de chauffe continue ; les interruptions de moins de 10 minutes n'en démarrent pas une autre.

SmartPI a besoin de 5 observations de chauffe valides pour `a`, ou de 4 lorsqu'elles concordent nettement.

Le bootstrap prend donc plus de temps dans les pièces lentes ou avec des sondes lentes : SmartPI privilégie un `a` précis plutôt qu'une sortie rapide du bootstrap.

#### Sortie du bootstrap

SmartPI quitte le bootstrap et bascule en régulation normale une fois que `a` et `b` disposent de suffisamment d'observations pour publier un premier modèle thermique.

Pendant ses chauffes et ses arrêts du bootstrap, SmartPI lit aussi chaque phase de chauffe complète et le pic de température qui la suit, dans leur ensemble. Lorsque deux lectures concordent, leur vitesse de chauffe et leur taux de pertes servent de valeurs de départ du modèle tant que l'apprentissage continu n'a pas les siennes. Elles sont remplacées par les valeurs apprises dès que celles-ci sont disponibles.

Les buffers d'observation continuent ensuite à se remplir jusqu'à 31 échantillons pendant la régulation normale, ce qui permet au modèle de continuer à se consolider après le bootstrap. La confiance complète reste plus stricte que la sortie de bootstrap — tant que le nombre d'observations n'est pas suffisant pour cette confiance complète, SmartPI régule avec le modèle publié tout en gardant certaines corrections internes gelées.

Ce qu'il faut retenir pendant le bootstrap :

- les oscillations de température sont normales et attendues,
- la régulation est volontairement simple à ce stade,
- les diagnostics sont particulièrement utiles pour suivre la progression,
- `model.confidence` indique `ab_bootstrap` jusqu'à ce que le premier modèle thermique soit disponible (`ab_learning` avec le démarrage direct),
- la vitesse dépend de la qualité des observations réelles, pas seulement du temps écoulé.

#### Démarrage direct

Avec le démarrage direct, il n'y a pas de cycles d'hystérésis : SmartPI régule avec son PI dès la première minute, sur des gains par défaut sûrs, et la pièce reste proche de la consigne. Pour obtenir les mesures que donnerait le bootstrap, il fait des impulsions de mesure légères par mode (chauffage ou refroidissement) : trois au début, davantage jusqu'à ce que des valeurs soient conservées et que le modèle de réponse soit publié (voir ci-dessous). Une impulsion démarre quand la pièce est à la consigne ou au plus 0,3 °C en dessous (en miroir en refroidissement), et comporte trois étapes :

1. un repos sans chauffage, de 45 minutes au plus ou jusqu'à ce que la pièce soit 0,5 °C sous la consigne,
2. une chauffe à pleine puissance jusqu'à ce que la pièce ait nettement répondu et soit revenue à la consigne (au plus 0,1 °C en dessous) ; une fois que l'étape a duré 30 minutes, elle s'arrête dès que la pièce a nettement répondu ; elle dure 2 heures au plus et s'arrête quand la pièce est 0,3 °C au-dessus de la consigne,
3. un arrêt jusqu'à la fermeture de l'événement de mesure de l'impulsion, c'est-à-dire jusqu'à la confirmation du pic de température qui suit (environ 30 minutes après lui), pendant 4 heures au plus ; la régulation reprend la main pendant cet arrêt dès que la pièce est 0,5 °C sous la consigne et plus basse qu'au début de l'arrêt, et dans tous les cas à 0,8 °C en dessous.

Deux des trois premières impulsions sont séparées d'au moins 6 heures. Les impulsions continuent, dans ces limites, tant que le modèle de réponse du mode n'est pas publié ou que deux impulsions ne concordent pas encore.

Aucune impulsion de l'étape d'apprentissage, automatique ou demandée par le service, ne démarre pendant les 10 premières minutes qui suivent un redémarrage de Home Assistant ou un rechargement de l'intégration : les premières températures après un redémarrage peuvent être périmées, et une impulsion ne doit pas démarrer dessus. Une impulsion qui se termine avant son étape de chauffe ne compte pas : ni dans les trois impulsions du mode, ni pour l'écart, la suivante peut donc démarrer tout de suite. C'est le cas d'une impulsion coupée pendant son repos par un redémarrage, un arrêt du thermostat, un changement de consigne ou de mode, et d'une impulsion dont le repos se termine alors que la pièce est déjà à 0,3 °C ou plus au-dessus de la consigne (en dessous en refroidissement) : elle se termine sans chauffer. `pulses_done` ne compte que les impulsions qui ont chauffé.

Lorsque trois impulsions d'un mode sont faites, d'autres impulsions peuvent démarrer tant que l'étape d'apprentissage dure, jusqu'à ce que des valeurs soient conservées dans le mode et que son modèle de réponse soit publié : une par 20 heures au plus, comptées depuis la fin de l'impulsion précédente (une coupure du chauffage attendue à cette heure ne les retient pas, contrairement à une impulsion de calibration), et, lorsque la position du domicile est connue, seulement dans la fenêtre calme (voir [Quand démarre une impulsion](#quand-démarre-une-impulsion) ; les deux jours d'observation ne sont pas exigés). Elles s'arrêtent dès que des valeurs sont conservées et que le modèle de réponse est publié, ou que l'étape d'apprentissage se termine. Une étape d'apprentissage qui n'a conservé aucune valeur après 3 jours dans un mode (les lectures ne se sont jamais accordées, ou trop peu ont pu être lues) arrête ses impulsions et laisse les fenêtres d'apprentissage ordinaires s'ouvrir sans modèle de réponse, pour qu'elles terminent l'étape avec ce qu'elles mesurent (`learning.start.stage_limit`, quel que soit le démarrage de l'apprentissage). Une étape d'apprentissage qui a conservé des valeurs mais n'a toujours pas de modèle de réponse après 3 jours (aucun ajustement de ses événements de chauffe assez proche de la température de la pièce, comme avec un plancher chauffant lent dans une pièce massive) fait partir le modèle de réponse du retard de l'émetteur conservé par les lectures, et les fenêtres d'apprentissage s'ouvrent sur lui. Appeler le service [`force_smartpi_calibration`](#force_smartpi_calibration) pendant l'étape d'apprentissage demande une impulsion tout de suite (voir le service) : elle démarre sans l'écart de 6 heures, lorsque la pièce est entre 0,2 °C au-dessus de la consigne et 0,3 °C en dessous (en miroir en refroidissement), compte avec les autres et sa lecture rejoint les leurs. Une étape d'apprentissage qui se termine avec un modèle de réponse non confirmé est suivie d'une calibration automatique (voir [Calibration automatique](#calibration-automatique)).

Pendant l'étape d'apprentissage, les mesures de la vitesse de chauffe `a` et du taux de pertes `b` commencent une fois que la première impulsion a donné un modèle de réponse, avec les mêmes attentes après un démarrage ou un arrêt qu'au bootstrap (voir l'[étape 3](#étape-3--apprentissage-du-gain-de-chauffe-a)).

SmartPI lit chaque impulsion dans son ensemble, comme les phases de chauffe du bootstrap (voir [Sortie du bootstrap](#sortie-du-bootstrap)). Lorsque deux impulsions concordent, leur vitesse de chauffe `a`, leur taux de pertes `b` et le retard de l'émetteur sont conservés. Tant que l'apprentissage n'a pas publié son propre modèle, les valeurs conservées en tiennent lieu : elles donnent les gains de la régulation, l'horizon de l'anticipation tant que le modèle de réponse du mode n'est pas publié, et les valeurs de départ de `a` et `b`. À la publication du premier modèle, le terme intégral de la régulation repart de zéro. En simulation, le premier modèle est publié en environ 8 à 24 heures.

Ce qu'implique le démarrage direct :

- la pièce est régulée dès la première minute ; il n'y a pas les oscillations du bootstrap,
- l'apprentissage demande des changements de consigne programmés chaque jour (un abaissement quotidien suffit) pour continuer à mesurer les temps morts et à apprendre `a` et `b` : une consigne maintenue constante jour et nuit ne lui donne pas ce dont il a besoin,
- il convient surtout à une sonde précise au 0,01 °C,
- les impulsions et les valeurs conservées sont résumées dans `live.learning.start` (voir [Diagnostics](diagnostics.md)).

### Phase stable

Quand le modèle thermique devient fiable, SmartPI bascule dans son mode normal de régulation.

À ce moment-là, SmartPI :

- calcule automatiquement ses gains PI à partir du modèle appris,
- ajoute une part anticipative de maintien basée sur la pièce et la température extérieure (issue du modèle appris),
- adapte son comportement près de la consigne avec une deadband et des protections supplémentaires.

Près de la température cible, SmartPI cherche à éviter les micro-corrections permanentes. Le résultat attendu est une régulation plus stable, avec moins de corrections inutiles qu'un TPI fixe.

SmartPI anticipe la température, en HEAT comme en COOL : les branches proportionnelle et intégrale lisent la température mesurée plus la distance que la pièce est sur le point de parcourir pendant le temps entre une commande et son effet, estimée à partir de la pente de la température. Cela abaisse la commande avant que la pièce n'atteigne la consigne, ce qui limite le dépassement des émetteurs lents (plancher chauffant, radiateurs à eau) et celui d'un refroidissement qui continue d'agir après son arrêt. L'horizon est le retard de l'émetteur du modèle de réponse du mode ; tant que le modèle n'est pas publié, c'est le retard de l'émetteur conservé des impulsions de mesure du démarrage direct, sinon c'est le temps mort après un démarrage du mode. La correction est limitée à 1 °C et s'établit progressivement lorsque la pièce approche de la consigne depuis loin, afin qu'une montée ou une descente depuis loin de la consigne ne soit pas ralentie. Lorsque la pièce entre dans la deadband autour de la consigne, la correction est conservée jusqu'à ce qu'elle s'éteigne, puis il n'y en a plus tant que la pièce y reste : la commande ne saute pas à l'arrivée, et une petite variation rapide de la sonde ne la fait pas bouger ensuite. Après un arrêt puis une reprise du chauffage (fenêtre ou porte ouverte, délestage, thermostat éteint, chauffage indisponible), la pente n'est lue qu'à partir de la reprise : la baisse de la pièce pendant l'arrêt n'est pas prise pour une tendance, si bien qu'il n'y a pas d'anticipation pendant la première moitié de la fenêtre de pente après la reprise. Les deux branches utilisent la consigne brute.

### Calibration

Une calibration se lance sur demande, avec le service [`force_smartpi_calibration`](#force_smartpi_calibration), ou d'elle-même tant que le modèle de réponse du mode n'est pas confirmé (voir [Calibration automatique](#calibration-automatique)), une fois le premier modèle publié, quel que soit le démarrage de l'apprentissage. Elle mesure de nouveau la pièce avec au plus trois impulsions de mesure près de la consigne. Elle mesure d'abord le modèle de réponse de la pièce, son temps mort et son retard de l'émetteur, que l'apprentissage de la vitesse de chauffe et du coefficient de pertes lit : la calibration se termine dès que deux de ses impulsions se confirment là. Elle corrige aussi la vitesse de chauffe lorsque ses lectures concordent et montrent que la valeur en usage est nettement fausse et, lorsque l'apprentissage a ses propres mesures, qu'elles la confirment.

Les impulsions sont dimensionnées à partir de ce que SmartPI sait déjà de la pièce (son modèle de réponse et l'horizon de l'anticipation ; sans modèle, leurs durées comptent zéro) :

- une impulsion démarre quand la pièce est entre 0,2 °C au-dessus de la consigne et 0,3 °C en dessous (en miroir en refroidissement) et que la commande est sous 80 % ; jusque-là la régulation fonctionne normalement,
- repos : pas de chauffe pendant le retard de l'émetteur plus 20 minutes, le temps dont l'apprentissage des temps morts a besoin pour mesurer le démarrage suivant ; le repos s'arrête plus tôt lorsque le point le plus bas vers lequel va la pièce (sa baisse actuelle prolongée pendant le temps mort effectif) atteint 0,5 °C sous la consigne,
- pleine puissance jusqu'à ce que la réponse au démarrage soit vue et que la pièce soit revenue à la consigne (au plus 0,1 °C en dessous), ou dès que la réponse est vue une fois que l'étape a duré 30 minutes, ou que la pièce soit 0,3 °C au-dessus de la consigne, au plus deux fois le temps mort effectif plus l'horizon de l'anticipation (entre 2 et 4 heures),
- arrêt jusqu'à la fermeture de l'événement de mesure de l'impulsion (le pic de température qui suit la chauffe est confirmé) ; la régulation ne reprend la main plus tôt que lorsque la pièce est 0,5 °C sous la consigne et continue de baisser, et dans tous les cas à 0,8 °C en dessous,
- aucune étape ne dure plus de 4 heures ; deux impulsions sont séparées de deux fois l'horizon de l'anticipation (entre 1 et 6 heures).

Chaque impulsion donne à l'apprentissage des temps morts un démarrage depuis la pleine puissance, mesuré comme en régulation : ce temps mort rejoint ceux qui sont appris. SmartPI lit chaque impulsion dans son ensemble, comme les impulsions du démarrage direct. Chaque impulsion dont la réponse est lue donne au modèle de réponse un événement (temps mort et retard de l'émetteur) ; deux événements de la calibration dont les retards de l'émetteur concordent confirment le modèle de réponse du mode. À part, lorsque deux lectures de la vitesse de chauffe des impulsions de la calibration concordent, leur vitesse de chauffe, leur coefficient de pertes et le retard de l'émetteur forment la lecture de la calibration. À toute fin de la calibration sauf une annulation, cette lecture, lorsqu'elle existe, est comparée aux valeurs en usage dans le mode de la calibration :

- vitesse de chauffe : lorsque la valeur en usage s'écarte de la lecture de plus de 30 % de la lecture, la lecture doit être confirmée par l'apprentissage lui-même, car les deux impulsions d'une calibration partagent les conditions d'une même journée (une perte ou un apport de chaleur non mesuré pendant les impulsions les biaise de la même façon). Rien de ce que l'apprentissage a mesuré n'est effacé :
  - lorsque l'apprentissage n'a encore aucune mesure propre, la lecture remplace la vitesse de chauffe jusqu'à ce que l'apprentissage publie sa propre valeur,
  - sinon, au moins 3 de ses mesures récentes (ses 3 dernières mesures acceptées et les mesures qu'il a mises de côté comme dérive possible) doivent se trouver à moins de 30 % de la lecture. La lecture remplace alors la valeur tant que l'apprentissage n'a pas publié la sienne ; une fois qu'il l'a publiée, les mesures mises de côté rejoignent son historique et l'apprentissage accepte les mesures du nouveau niveau, si bien que sa vitesse de chauffe y va à mesure qu'elles arrivent,
  - sans cette confirmation, la valeur en usage est conservée et la lecture est seulement publiée,
- coefficient de pertes : il est lu et publié (`reading_b`), pas corrigé : le coefficient de pertes lu sur une impulsion est biaisé dans une pièce à murs épais. L'apprentissage garde le sien,
- retard de l'émetteur : le modèle de réponse le corrige lui-même, quel que soit le démarrage : les impulsions de calibration sont des événements du modèle, et deux d'entre elles qui concordent remplacent son historique lorsque leur retard de l'émetteur s'écarte de plus de 30 % de celui qu'il publiait avant elles. L'horizon de l'anticipation, la bande proche et l'apprentissage suivent le modèle.

Une valeur en usage à moins de 30 % de la lecture est laissée telle quelle : une calibration d'une pièce bien apprise ne change rien. La décision sur la vitesse de chauffe est publiée dans `live.calibration.heating_rate_decision`. Lorsqu'une valeur est corrigée, le changement de la puissance de maintien est reporté dans le terme intégral, si bien que le feed-forward et le terme intégral ne sautent pas (le terme proportionnel suit son nouveau gain comme d'habitude), et la progression de la rampe du feed-forward est conservée. Les valeurs corrigées sont conservées après un redémarrage. Pendant une calibration, l'apprentissage ne prend aucune mesure de la vitesse de chauffe (les impulsions et les remontées qui les suivent la biaiseraient) ; le coefficient de pertes et les temps morts continuent d'être appris. Après chaque impulsion, le terme intégral est figé jusqu'à ce que la pièce soit revenue à la consigne, afin que la remontée après l'impulsion n'accumule pas une intégrale qui surchaufferait la pièce ensuite.

Une calibration se termine avec le résultat `response confirmed` dès que deux de ses impulsions se confirment dans le modèle de réponse et que les lectures de ses impulsions sont terminées : aucune impulsion ne démarre après, et une impulsion au repos rend la main à la régulation aussitôt. Sinon, elle se termine avec `pulses done` lorsque ses trois impulsions sont faites et lues, `time limit` après 48 heures, ou `cancelled`. Une lecture de la vitesse de chauffe peut aussi concorder avec une lecture d'une calibration précédente restée sans partenaire : une nouvelle calibration garde les deux dernières lectures de ce type du mode, si elles ont moins de 7 jours (une calibration dont les lectures de vitesse de chauffe ont concordé n'en laisse aucune). Avec un chauffage disponible quelques heures par jour seulement, deux calibrations demandées deux jours différents peuvent ainsi se compléter sur leur lecture de vitesse de chauffe. Lorsque cette fin arrive pendant une impulsion, une impulsion au repos rend la main à la régulation aussitôt, une impulsion qui chauffe à pleine puissance passe à son étape d'arrêt, et une impulsion dans son étape d'arrêt continue : la calibration se termine, et applique ses corrections, quand cette impulsion se termine. Une impulsion compte dès qu'elle a commencé à chauffer ; celle qui s'arrête pendant son repos (un changement de consigne, par exemple) ne compte pas. Éteindre le thermostat (ou une fenêtre, ou un délestage), l'entité de perturbation ou une température d'eau absente terminent l'impulsion en cours ; la calibration attend et continue avec son impulsion suivante dès que la pièce peut de nouveau être mesurée, dans ses 48 heures. Une impulsion écourtée ainsi, ou dont la lecture est écourtée ainsi, ne compte pas. L'entité de chauffage indisponible n'interrompt pas une impulsion : l'impulsion continue, une impulsion dont l'étape à pleine puissance commence pendant que la chaleur est indisponible démarre sa mesure du temps mort quand la chaleur revient, une impulsion dont l'attente du temps mort est arrêtée par une coupure de chaleur pendant son étape à pleine puissance continue jusqu'à la montée de la température ou jusqu'à ses limites, et une impulsion donne un seul événement de mesure même lorsqu'une coupure de chaleur tombe dans son étape à pleine puissance. Un passage entre chauffage et refroidissement, une réinitialisation de l'apprentissage ou une mise en pause de l'apprentissage par le service l'annule aussitôt, avec son impulsion. Un redémarrage conserve la calibration en cours et son nombre d'impulsions ; l'impulsion en cours s'arrête.

Le service peut être appelé par une automatisation : une demande qui ne peut pas lancer de calibration est refusée ou ignorée sans erreur, et la raison est publiée dans `live.calibration.last_request`. Une demande est refusée tant que le premier modèle est en cours d'apprentissage avec le démarrage bootstrap (avec le démarrage direct, elle demande à la place une impulsion de mesure de l'étape d'apprentissage, voir [Démarrage direct](#démarrage-direct)), que l'apprentissage est en pause par le service et que le thermostat est éteint ; elle est ignorée pendant une calibration en cours, sauf pendant une calibration automatique : la demande la reprend, garde ses impulsions et ses lectures, et ses impulsions suivantes n'attendent plus une nuit calme. Une demande n'a pas d'intervalle minimum depuis la dernière calibration, et ses impulsions démarrent dès que la pièce est prête, à une exception près : avec une entité de chauffage indisponible, une impulsion ne démarre pas tant qu'une coupure du chauffage est attendue pendant sa durée (voir [Quand démarre une impulsion](#quand-démarre-une-impulsion)) ; les coupures brèves et répétées, comme le verrouillage du brûleur d'une chaudière de quelques minutes plusieurs fois par heure, ne retiennent pas une calibration. Tant qu'une calibration attend, `live.calibration.waiting_reason` en donne la raison. Une fenêtre ouverte, un délestage, une coupure de la chauffe après un dépassement ou l'entité de perturbation ne la refusent pas : les impulsions attendent que la pièce puisse être mesurée. L'entité de chauffage indisponible ne la refuse pas et n'interrompt pas ses impulsions. Par exemple, une pièce dont la consigne change rarement donne peu d'occasions de mesure à son apprentissage ; une automatisation hebdomadaire peut vérifier son modèle :

```yaml
triggers:
  - trigger: time
    at: "10:00:00"
conditions:
  - condition: time
    weekday: sun
actions:
  - action: vtherm_smartpi.force_smartpi_calibration
    target:
      entity_id: climate.mon_thermostat
```

La calibration est résumée dans `live.calibration` (voir [Diagnostics](diagnostics.md)).

#### Quand démarre une impulsion

Une impulsion écarte la pièce de sa consigne pendant des heures : les impulsions d'une calibration automatique (voir ci-dessous) ne démarrent que dans une fenêtre calme, de même que les impulsions de l'étape d'apprentissage du démarrage direct au-delà des trois premières d'un mode lorsque la position du domicile est connue (sans les deux jours d'observation ci-dessous). Les trois premières impulsions de l'étape d'apprentissage du démarrage direct, l'impulsion demandée pendant cette étape et celles d'une calibration demandée par l'utilisateur n'ont pas de règle de moment. Au moment du démarrage d'une impulsion de calibration automatique :

- il fait nuit à la position du domicile (la position de Home Assistant ; le soleil est calculé, aucun capteur n'est nécessaire), et la nuit dure pendant la durée dont une impulsion a besoin (ci-dessous), pour que sa réponse de chauffe soit lue de nuit : un départ peu avant le lever du soleil attend le soir suivant. Une calibration que vous demandez n'a pas cette règle : demandez-la de jour si vous savez qu'aucun soleil n'atteint la pièce,
- la consigne et le mode (chauffage, refroidissement, arrêt) n'ont pas changé depuis au moins 1 heure,
- lorsque SmartPI observe la consigne depuis au moins les deux jours précédents, la consigne n'a pas changé aux mêmes heures de ces deux jours, pendant la durée dont une impulsion a besoin : six retards d'émetteur, entre 3 et 6 heures (3 heures tant que le retard est inconnu). Un changement programmé se répète d'un jour à l'autre : cette règle l'anticipe. Sans deux jours d'observation, ou sans position du domicile connue, aucune impulsion de calibration automatique ne démarre.

SmartPI garde pour cela les instants des changements de consigne et de mode des 72 dernières heures (un petit journal enregistré avec son état). La règle s'applique à chaque impulsion d'une calibration automatique.

Les impulsions de toute calibration, demandée ou automatique, attendent aussi tant qu'une coupure du chauffage est attendue. Avec une entité de chauffage indisponible, SmartPI garde de la même façon les périodes où elle était à on sur les 72 dernières heures, et regarde les mêmes heures que ci-dessus (la durée dont une impulsion a besoin) de chacun des deux jours précédents. Une coupure du chauffage est attendue lorsque, l'un de ces jours, dans ces heures :

- le chauffage a été indisponible pendant une seule période de plus de 30 minutes (une coupure au début de l'étape de chauffe laisserait alors moins des trois quarts de la plus courte étape), ou
- il a été indisponible pendant plus du quart de ces heures au total.

Seule la part d'une coupure comprise dans ces heures compte. Les coupures brèves et répétées, comme le verrouillage du brûleur d'une chaudière de quelques minutes plusieurs fois par heure, restent très en dessous des deux limites et ne retiennent pas une calibration ; une coupure aux mêmes heures chaque jour, ou un verrouillage qui occupe la plupart des heures, la retient. D'un jour précédent dont les heures commencent avant l'enregistrement de l'entité par SmartPI (moins de deux jours d'observation), seules les heures observées comptent : une coupure au-delà des limites dans ces heures retient les impulsions. Sans l'entité, rien n'attend. Les impulsions de l'étape d'apprentissage n'attendent jamais une coupure attendue.

Tant que les impulsions d'une calibration attendent, `live.calibration.waiting_reason` donne la première condition qui les retient : `quiet night`, `steady setpoint` ou `setpoint history` pour les règles ci-dessus (calibration automatique), `heating cut expected` (toute calibration), `learning blocked`, ou `pulse start conditions` (les règles de départ de l'impulsion elle-même : la pièce assez proche de la consigne, une commande inférieure à 80 % de la pleine puissance).

#### Calibration automatique

La réponse du modèle d'un mode est confirmée lorsque deux événements mesurés du mode concordent sur son retard de l'émetteur (à 20 % près ; la répartition entre le temps mort et le reste du retard n'est pas exigée). Un thermostat mis à jour depuis une version antérieure démarre avec un modèle de réponse tiré de son temps mort enregistré (source `previous version`, confiance provisoire) : ces valeurs restent en place jusqu'à ce que deux événements mesurés du mode concordent, un événement seul ne les remplace pas. Pour le mode courant (chauffage ou refroidissement), SmartPI demande lui-même une calibration tant que son modèle de réponse n'est pas confirmé, lorsque toutes ces conditions sont réunies :

- l'étape d'apprentissage du mode est terminée et, pour un mode qui ne tient que les valeurs reprises d'une mise à jour, cet état a duré au moins 3 jours dans le mode (l'instant où il a été vu pour la première fois est sauvegardé),
- l'apprentissage n'est ni en pause ni bloqué (pause, perturbation), le thermostat est allumé, aucune calibration n'est en cours et la dernière calibration non annulée s'est terminée il y a plus de 24 heures,
- le moment est une fenêtre calme avec deux jours d'observation et aucune coupure du chauffage n'est attendue (voir plus haut) ; rien ne se passe sans position du domicile connue,
- moins de 3 calibrations automatiques ont été lancées dans le mode, et la dernière a été lancée il y a plus de 20 heures.

Elle suit le même chemin et les mêmes refus que le service. Elle s'arrête dès que le modèle de réponse du mode est confirmé, par une calibration ou par les événements de la régulation. `live.calibration.automatic_status` indique où elle en est.

Lorsqu'elle ne peut pas démarrer, SmartPI vous prévient une fois dans la notification de calibration du thermostat : après 3 jours passés à n'attendre qu'une nuit calme (nuits trop courtes pour une impulsion, consigne qui change chaque nuit ; le temps où le thermostat est éteint, l'apprentissage bloqué ou une calibration en cours ne compte pas), ou tout de suite lorsque la position du domicile est inconnue. Demandez alors vous-même une calibration, à un moment où le soleil n'atteint pas la pièce et où la consigne reste inchangée pendant environ la durée d'une impulsion, de jour s'il le faut. Lorsque les nuits ont été refusées parce qu'une coupure du chauffage y était attendue, la notification le dit à la place : une calibration que vous demandez attend aussi tant qu'une coupure du chauffage est attendue dans les heures qui suivent la demande, et démarre à d'autres heures.

#### Rapport de fin de calibration

Chaque calibration, demandée ou automatique, enregistre les impulsions interrompues : un `setpoint change`, un `thermostat stopped` (arrêt, fenêtre, délestage), un `mode change`, un `learning paused` (pause du service), un `disturbance` (perturbation) ou un `water temperature missing` (température d'eau absente), avec l'heure. À la fin de la calibration, SmartPI émet l'événement `vtherm_smartpi_event` avec `type: calibration_ended` et ces champs : `result`, `automatic`, `interruptions` (raison et heure), `pulses` (impulsions qui ont eu lieu), `response_confirmed`, `responses` (réponses de chauffe que le modèle de réponse a prises), `heating_rate` (`agree`, `disagree` ou `not read` : si les lectures de la vitesse de chauffe concordent), `outcomes` (ce qu'est devenue chaque réponse, en mots simples) et `retry` (`true` lorsque SmartPI redemandera une calibration automatique).

La notification persistante, une par thermostat et remplacée par la suivante, suit le modèle de réponse :

- lorsque la réponse est confirmée, il n'y a pas de notification, et une notification antérieure est supprimée, que des impulsions aient été interrompues ou non ;
- lorsqu'elle n'est pas confirmée, SmartPI ne crée la notification que pour une calibration que vous avez demandée, ou pour une calibration automatique qu'il ne redemandera pas (essais épuisés, ou position du domicile inconnue) ; une calibration automatique que SmartPI va répéter donne seulement l'événement.

La notification donne le résultat, le nombre d'impulsions qui ont eu lieu, le nombre de réponses de chauffe mesurées et la raison pour laquelle la réponse n'est pas confirmée (trop peu de réponses, ou des réponses qui ne concordent pas ; une calibration terminée sans aucune impulsion parce qu'une coupure du chauffage était attendue pendant les heures dont une impulsion a besoin le dit, et une calibration que vous demandez attend pour la même raison), si les lectures de la vitesse de chauffe concordent, les interruptions avec leur heure, que la régulation continue avec les valeurs qu'elle a apprises, et quoi faire : rien lorsque SmartPI réessaie seul une nuit calme, sinon vous pouvez redemander une calibration plus tard. Lorsqu'un changement de consigne a interrompu une impulsion, elle ajoute ce conseil : une impulsion dure environ la durée de la fenêtre calme ci-dessus ; gardez la consigne inchangée pendant ce temps, de préférence la nuit.

### Modèle de pièce

SmartPI peut aussi tenir à jour un modèle de pièce. C'est une option expérimentale, désactivée par défaut (**Modèle de pièce (expérimental)** dans les réglages) : tant qu'elle est désactivée, aucun historique de la pièce n'est enregistré, aucun modèle n'est identifié, aucun calcul ne tourne pour lui et le bloc `live.room_model` est absent des diagnostics. Désactiver l'option conserve les données de la pièce déjà enregistrées ; la réactiver les recharge. Le modèle décrit la pièce avec son air, ses murs et son émetteur. SmartPI s'en sert pour prévoir la température de la pièce et confronte ces prévisions à la température mesurée. Le modèle de pièce est en observation seule : il ne change jamais la commande (voir **Ce qu'il change** ci-dessous).

**Données**

Le modèle lit les signaux que SmartPI enregistre pendant que le modèle de pièce est actif, sur les 7 derniers jours : la température intérieure à chaque changement, la température extérieure, la consigne, et les moments où le chauffage s'allume et s'éteint (reconstitués à partir des cycles PWM). Ils sont conservés dans leur propre fichier de stockage.

Les périodes calmes sont des plages sans soleil, à consigne constante, avec des données valides. Elles proviennent des données enregistrées et de la position de la maison dans Home Assistant ; aucune heure n'est fixée et rien n'a à être déclaré.

- **Pas de soleil.** Le soleil est calculé à partir de la latitude et de la longitude de la maison. Une période se termine quelques minutes avant le lever du soleil et commence quelques minutes après le coucher, jamais après le lever : un soleil bas sur une fenêtre qui lui fait face chauffe déjà la pièce. Sans position valide de la maison, aucune période n'est trouvée ; les diagnostics l'indiquent.
- **Consigne basse.** Une période commence à la baisse de consigne (ou à la tombée de la nuit si la consigne était déjà basse, ou ne change jamais) et se termine à la prochaine hausse de consigne, ou au lever du soleil. Une hausse qui reste sous la consigne d'avant la baisse, alors que la pièce est encore au-dessus de la nouvelle consigne, ne demande pas de chauffe et ne la termine pas. Chaque nuit donne au plus une période. Un changement de consigne ou des données manquantes ou exclues la coupent, et le plus long morceau est conservé (au moins 1 heure). Le catalogue conserve les 60 dernières périodes.
- **Partie régulée.** La partie d'une période qui commence au premier démarrage du chauffage où la pièce est à moins de 0,3 °C de sa consigne basse. Une pièce qui ne refroidit jamais jusqu'à sa consigne basse (dormeurs, voisin plus chaud) n'a pas de partie régulée.
- **Une période ne compte qu'une fois.** Une période a une seule clé, fixée par ses événements. Une seconde montée de consigne la même nuit, un nouveau calcul ou un redémarrage ne la compte jamais deux fois.

Le modèle n'utilise que les données enregistrées pendant que SmartPI pilote le chauffage. Ces périodes sont exclues et interrompent une période calme comme une donnée manquante (elles ne sont jamais comblées) :

- aucune donnée depuis plus de 20 minutes, température intérieure ou extérieure indisponible, ou commande inconnue ;
- la durée d'arrêt d'un redémarrage de Home Assistant ou du thermostat qui n'est pas ponté (voir [Redémarrages](#redémarrages)) ; un redémarrage ponté n'est qu'un échantillon manquant ;
- un saut de température de plus de 0,5 °C à plus de 20 °C/h, qu'aucun chauffage ne produit (la valeur est ignorée ; un nouveau niveau confirmé par 3 lectures est conservé) ;
- une fenêtre ouverte, un délestage, le mode sécurité, un mode HVAC autre que le chauffage, une commande remplacée par Versatile Thermostat, ou une pause de l'apprentissage (voir [Suspendre l'apprentissage](#suspendre-lapprentissage)), ou l'entité de chauffage indisponible à `on` (les relevés enregistrent la commande, non la puissance délivrée).

Un ajustement d'identification n'utilise que les tronçons de données valides compris dans ses périodes, en séquences d'au moins une heure, et exige au moins 40 relevés de température dans ces tronçons. Un occupant présent uniquement lorsque la consigne est haute n'est pas détecté.

**Ce qu'il calcule**

- **Identification, sur les périodes calmes.** Le modèle est ajusté sur les périodes calmes (voir **Données** plus haut : pas de soleil, consigne constante, données valides), à partir des signaux qu'il conserve ; aucune heure n'est fixée. À chaque fin de période, SmartPI ajuste le modèle en arrière-plan sur les 3 dernières périodes, chacune avec la réponse à la hausse de consigne qui la termine, pendant 2 heures au plus tant qu'il fait encore nuit. Une série de périodes n'est calculée qu'une fois, au plus une par heure ; après un long arrêt, les séries non encore calculées se suivent, de la plus ancienne à la plus récente. Le modèle porte la réponse de chauffe `a` à travers l'émetteur, la perte de l'air vers l'extérieur et vers les murs, ainsi que la réponse lente des murs. L'état des murs au début de chaque période est estimé, jamais supposé stabilisé, et deux périodes ne sont jamais jointes.
- **Bilan thermique, une fois par jour.** Vers 20 minutes après minuit, quelles que soient les périodes calmes, SmartPI calcule le bilan thermique de chaque journée entière conservée dans son stockage (jusqu'à 7) : la puissance de chauffe moyenne, la variation de la température intérieure retirée, rapportée à l'écart moyen intérieur-extérieur. Une droite passant par ces points journaliers donne le modèle statique de la pièce. Sa pente est la puissance nécessaire par °C d'écart intérieur-extérieur, dans les unités de `model.b / model.a`. Son ordonnée à l'origine est un apport gratuit de chaleur constant, en % de la pleine puissance : chaleur d'une pièce plus chaude voisine ou d'occupants présents de façon stable, ou perte vers une pièce plus froide lorsqu'il est négatif. La perte de chaleur propre du modèle est vérifiée par rapport à ce modèle statique. Le bilan thermique ne dépend pas du retard de l'émetteur.
  - Un jour compte lorsque au plus 20 % de ses données sont manquantes ou invalides et qu'il comporte du chauffage (2 % de la pleine puissance en moyenne) : un jour sans chauffage ne dit rien des pertes.
  - Le modèle demande au moins 4 jours de ce type, un chauffage moyen d'au moins 5 % de la pleine puissance et un écart moyen intérieur-extérieur d'au moins 6 °C.
  - La pente doit être connue à ±5 % près (confiance de 95 %, d'après la dispersion des jours autour de la droite et la variation de la pente lorsqu'un jour quelconque est retiré), puisque la perte propre du modèle est vérifiée à 5 % près par rapport à elle.
  - Un apport gratuit ne se distingue des pertes que lorsque l'écart intérieur-extérieur a varié d'un jour à l'autre (écart-type d'au moins 1 °C). Tant que ce n'est pas le cas, la pente seule est utilisée : la puissance moyenne rapportée à l'écart moyen, sans apport. Elle est juste aux conditions habituelles de la pièce, moins quand on s'en éloigne. Une fois que l'écart a varié, la droite avec son apport doit être déterminée ; sinon le jour ne donne aucune nouvelle valeur (`free heat gains detected; the outdoor temperature has not varied enough yet to separate them from the losses` lorsque les jours montrent un apport, `the heating need varies too much from one day to the next` sinon).
  - Les jours ne doivent pas dériver : lorsque le besoin de chauffe évolue dans un même sens d'un jour à l'autre de plus de 2,5 % au-delà de ce qu'explique la droite, les murs stockent ou restituent encore de la chaleur (début de la saison de chauffe, coup de froid), et le jour ne donne aucune nouvelle valeur.
  - Sinon, le dernier modèle conservé reste en vigueur.
- **Recherche de l'émetteur.** L'émetteur en vigueur est le modèle de réponse de chauffe (son temps mort et son retard de l'émetteur) lorsqu'il est publié, sinon un émetteur du premier ordre dont le retard est le temps mort de chauffe après un démarrage ; sans l'un ni l'autre, les périodes sont refusées (`heating response delay not known yet`). À chaque identification, le modèle est ajusté avec un retard de l'émetteur (le premier moment de sa réponse) sur une échelle fixe de 1 minute à 1 heure (13 valeurs, chacune égale à 1,41 fois la précédente), affiné autour de la meilleure ; chaque valeur est découpée en un temps mort et le reste du retard, dans les proportions du modèle de réponse lorsqu'il est publié. Le temps mort en vigueur ne fixe pas l'échelle. Un émetteur plus rapide n'est pas résolu par les pas de 1 minute de l'ajustement ; un émetteur plus lent serait confondu avec les murs, dont la constante de temps est d'au moins 3 heures. La remontée de l'erreur d'ajustement loin de la meilleure valeur est pesée contre le bruit résiduel, compté en mesures indépendantes. Lorsque la meilleure valeur se situe à l'une des extrémités de l'échelle et que la remontée est significative, le vrai retard de l'émetteur est hors de l'échelle et la série ne publie rien (`the heating response delay does not match the measured temperature`). Lorsque la remontée n'est pas significative, ces périodes ne déterminent pas le retard de l'émetteur : l'identification se poursuit avec l'émetteur en vigueur lorsque le modèle de réponse est publié, sinon avec la meilleure valeur de l'échelle, et l'accord avec le bilan thermique juge le résultat.
- **Information.** Les périodes doivent déterminer le modèle, quelle que soit leur durée. Pour chaque ajustement, SmartPI calcule avec quelle précision les mesures fixent ce que l'ajustement donne : `a` et `b_eq / a` pour le modèle simple, `a`, la perte de l'air et la part que prennent les murs pour le modèle avec murs (son `b_eq / a` est plutôt vérifié par le bilan thermique), recherche de l'émetteur comprise, et compte les erreurs corrélées comme moins de mesures. Un ajustement dont l'incertitude (95 %) est plus large que la tolérance utilisée pour comparer deux séries de périodes (15 % sur `a`, 25 % sur `b_eq / a` et sur la perte de l'air, 35 % sur la part des murs) est refusé (`the quiet periods do not determine the model precisely enough yet`) : deux séries de ce type concorderaient ou divergeraient par hasard. De longues nuits avec un peu de chauffage déterminent en général les murs ; quelques périodes courtes peuvent ne pas suffire.
- **Publication.** Les valeurs d'une série ne sont publiées que si le modèle suit la température mesurée de près et sans erreur systématique, si ces valeurs concordent avec celles des 3 périodes précédentes (d'autres périodes, jamais partagées), et si ces valeurs antérieures prédisent aussi les nouvelles périodes. Le contrôle de l'erreur cherche un biais, une dispersion importante, de longues séries de moyennes horaires de même signe, une corrélation sur une heure, et un lien avec le chauffage, la consigne ou la température extérieure. Les ondulations plus courtes, dues à la réponse de la sonde ou aux cycles de chauffe, ne comptent pas à l'échelle du modèle. Un modèle dont la réponse de chauffe `a` est plus du double ou moins de la moitié du `a` appris par la régulation est refusé (`the heating response differs too much from the one measured by the regulation`) : un tel modèle confond les murs avec l'air. Les ajustements prennent l'apport gratuit du bilan thermique en vigueur comme une entrée de chaleur connue. Une fois un bilan thermique en vigueur, un modèle dont le rapport `b_eq / a` s'écarte de sa pente de plus de 5 % est refusé lui aussi (`the model's heat loss disagrees with the measured heat balance`) : avec des murs épais, `b_eq` est la petite différence entre la perte de l'air et la part que prennent les murs, et un retard de l'émetteur légèrement faux le décale de plusieurs %. Les murs d'un tel modèle ne correspondraient pas non plus aux pertes mesurées. Deux résultats concordants sont moyennés, et les valeurs publiées sont la médiane des 3 derniers résultats acceptés ; les deux portent sur `a`, le rapport `b_eq / a`, la part des murs dans la perte de l'air et le taux des murs, afin que le rapport statique garde la valeur sur laquelle les ajustements concordent. Sinon, les dernières valeurs publiées sont conservées.
- **Modèle simple.** Les murs ne restent dans le modèle qu'avec une sonde de température précise (pas de 0,015 °C ou moins), lorsqu'ils portent une part réelle des pertes dans les deux séries de périodes, lorsque leur constante de temps est d'au moins 3 heures, et lorsqu'ils prédisent les périodes suivantes mieux que le modèle simple. Sinon, le modèle est le modèle simple, avec `a` et `b_eq` seulement, comme le modèle A/B.
- **Perturbations.** Une fois un modèle publié, le suivi (ci-dessous) mesure les apports ou les pertes de chaleur que le modèle n'explique pas. Une période calme dont la moyenne sur sa partie ajustée s'écarte de plus de 0,08 °C/h de la médiane des périodes récentes (au moins 4 heures suivies) est exclue de l'identification. Un apport présent à chaque période (dormeurs à chaque nuit, par exemple) n'est pas détecté.
- **Suivi.** Une fois un modèle publié, SmartPI suit l'état de la pièce (air, murs et apports non expliqués) à chaque calcul de la régulation, avec la puissance réellement appliquée et la température extérieure. Il corrige cet état à chaque nouvelle valeur de température ; une valeur répétée par la sonde n'est pas une nouvelle mesure. Avec une sonde par pas de 0,1 °C, un changement est lu comme le franchissement du point médian entre les deux valeurs. Le suivi est suspendu hors chauffage et lorsque SmartPI n'a pas la main sur la commande (mode sécurité, commande remplacée). Après une pause ou un redémarrage de 3 heures au plus, l'état est repris ; au-delà, il repart avec les murs en équilibre avec l'air et se stabilise pendant environ 3 heures. Un redémarrage ponté (voir [Redémarrages](#redémarrages)) n'est pas une pause : le suivi se poursuit comme si rien ne s'était passé.
  - **Délestage.** Le délestage ne suspend pas le suivi : le chauffage est coupé à une puissance connue, donc l'état continue d'être corrigé sans chauffage dès le début du délestage (le reste du cycle interrompu n'est pas compté) jusqu'à ce que la commande de SmartPI reprenne.
  - **Fenêtre ouverte.** La fenêtre modifie l'air, pas les échanges entre l'air et les murs. Pendant qu'elle est ouverte, l'air du modèle suit la température mesurée et les murs suivent cet air. À la fermeture, le suivi reprend à partir de la température mesurée et est de nouveau `ok` aussitôt. Une fenêtre ouverte pendant plus de 3 heures relance le suivi comme ci-dessus.

**Ce qu'il change**

Rien dans la commande. La puissance de maintien (le feed-forward) est la part de la commande qui compense les pertes pour la consigne et la température extérieure ; elle vient toujours du modèle A/B appris, quoi que le modèle de pièce ait publié, en chauffage comme en refroidissement, avec des radiateurs pilotés par cycles PWM comme avec des vannes. Les gains, l'anticipation, la consigne et les protections ne lisent pas non plus le modèle de pièce. `live.room_model.used_by_regulation` vaut `false` pour le dire.

**Ce qu'il affiche**

- La prévision de la température de la pièce à 1, 2, 6 et 12 heures si la puissance de chauffe actuelle était maintenue.
- L'erreur des prévisions passées par rapport à la température mesurée, sur les 7 derniers jours, à côté de l'erreur d'une prévision qui garde la température inchangée.
- Avec une sonde précise et des murs identifiés : la puissance supplémentaire que les murs absorbent actuellement au-delà de leur part en régime établi, en % de la pleine puissance. Elle est positive pendant que les murs se réchauffent (après une montée le matin, par exemple) et négative pendant qu'ils restituent de la chaleur.
- Le bilan thermique en vigueur (pente, apport gratuit et nombre de jours), le jour où il a été calculé, et la raison pour laquelle le dernier jour n'a pas donné de nouvelle valeur.

**Prérequis et limites**

- Chauffages pilotés par cycles PWM ; les vannes ne sont pas encore prises en charge.
- La position de la maison, telle que définie dans Home Assistant : sans elle, il n'y a aucune période calme et rien n'est identifié (le bilan thermique continue de tourner).
- Une première publication demande 6 périodes calmes avec du chauffage qui déterminent le modèle (environ 6 jours avec un abaissement de nuit), ainsi qu'un bilan thermique en vigueur : la perte statique du modèle est contrôlée par rapport à ce bilan, à 5 % près, lors de la publication, et rien n'est publié avant un premier bilan thermique (il demande 4 journées entières exploitables de signaux enregistrés). Une maison aux nuits seulement courtes (été aux latitudes élevées) peut n'en donner aucune.
- Il utilise les paquets `numpy` et `scipy`, installés avec l'intégration et chargés seulement par les calculs en arrière-plan ; ils tournent jusqu'à environ une minute par identification et par thermostat, et le balayage solaire quotidien de l'historique prend quelques secondes. S'ils ne peuvent pas être chargés, rien n'est enregistré et les diagnostics affichent `numerical libraries unavailable`.
- Chauffage uniquement : rien n'est enregistré en refroidissement. En mode vanne, rien n'est enregistré et les diagnostics affichent `valve heaters are not supported yet`.
- Ses paramètres et son état sont conservés dans leur propre fichier de stockage et survivent aux redémarrages. Le service `reset_smartpi_learning` les efface.

Avec l'option activée, le bloc `live.room_model` des [diagnostics](./diagnostics.md#modèle-de-pièce) affiche l'état du modèle, ses valeurs, le bilan thermique en vigueur, les prévisions et leurs erreurs. `live.feedforward.source` vaut toujours `learned model` : la puissance de maintien vient du modèle A/B.

### Redémarrages

Lorsque Home Assistant redémarre ou que l'intégration se recharge, Versatile Thermostat laisse le chauffage dans son état : un chauffage allumé reste allumé jusqu'à la première commande de SmartPI après le redémarrage. Un redémarrage court n'est donc qu'un trou de quelques mesures, et SmartPI le **ponte** : il poursuit comme si de rien n'était.

Un redémarrage est ponté lorsque toutes ces conditions sont réunies :

- l'arrêt a duré 10 minutes au plus ;
- le thermostat était dans le même mode avant et après, chauffage ou refroidissement, avec les mêmes réglages de cycle ;
- SmartPI avait la main avant et après (pas de fenêtre ouverte, de délestage, de mode sécurité ni de commande remplacée) ;
- la température intérieure n'a pas sauté pendant l'arrêt ;
- les données stockées sont récentes (un plantage qui a perdu les dernières écritures fait paraître l'arrêt long).

La décision est prise au premier calcul qui dispose de la température intérieure : une sonde qui rapporte quelques secondes après le redémarrage ne l'empêche pas, et l'arrêt est compté jusqu'à ce moment. Pendant cette attente, SmartPI garde la commande d'avant l'arrêt tant que les autres conditions ci-dessus sont remplies ; le chauffage n'est pas interrompu. Si la température manque encore 10 minutes après l'arrêt, la commande passe à 0 jusqu'à son arrivée et le redémarrage n'est pas ponté.

Après un redémarrage ponté, les mesures en cours reprennent (temps mort, fenêtres d'apprentissage), le chauffage est considéré comme inchangé pendant l'arrêt, rien n'est exclu des données du modèle de pièce (en chauffage uniquement, option activée), et l'apprentissage n'est pas suspendu. Une consigne modifiée pendant l'arrêt est traitée au premier tick comme tout changement de consigne. Après tout autre redémarrage, SmartPI repart avec prudence : les mesures en cours sont abandonnées, l'apprentissage est suspendu pendant un cycle, et seul l'arrêt lui-même est exclu des données d'apprentissage.

Le capteur de diagnostic affiche le dernier redémarrage dans `control.last_restart`.

## Réglages conseillés

Les réglages par défaut conviennent dans la plupart des installations.

Pour démarrer simplement :

- gardez les seuils d'hystérésis par défaut si votre sonde est précise et publie souvent (voir ci-dessous sinon),
- ajustez d'abord la deadband si la température oscille trop autour de la cible,
- activez la détection d'ouverture de Versatile Thermostat (capteur de fenêtre ou détection automatique).

Quand Versatile Thermostat détecte une fenêtre ouverte, SmartPI fige son terme intégral pendant l'ouverture et le maintient après la fermeture, le temps que le chauffage fasse de nouveau effet. Une ouverture que Versatile Thermostat ne détecte pas est vue comme une perte de chaleur ordinaire : le terme intégral la compense, puis la pièce peut légèrement dépasser la consigne après la fermeture.

Évitez de modifier plusieurs paramètres à la fois pendant la première phase d'apprentissage. Il vaut mieux laisser SmartPI terminer un cycle d'apprentissage propre, puis ne changer que ce qui est réellement nécessaire.

### Hystérésis du bootstrap selon le capteur

Pendant le bootstrap, SmartPI chauffe en tout-ou-rien entre consigne − *hystérésis marche* et consigne + *hystérésis arrêt*, et apprend `a` pendant les phases de chauffe et `b` pendant les phases de refroidissement. Chaque phase doit contenir assez de mesures distinctes de la sonde. Avec une sonde à résolution grossière ou qui publie rarement, les seuils par défaut donnent des phases trop courtes et le bootstrap peut durer plusieurs jours, voire ne pas aboutir.

| Sonde de température | Hystérésis marche / arrêt conseillée |
| --- | --- |
| Résolution 0,1 °C ou mieux, publication au moins toutes les 5 minutes | `0.3 / 0.5 °C` (défaut) |
| Résolution 0,1 °C publiant quelques fois par heure, ou résolution 0,2 °C | `0.5 / 0.8 °C` |
| Résolution 0,2 °C publiant toutes les 30 minutes ou moins souvent | `0.5 / 0.8 °C`, mais l'apprentissage initial peut ne pas aboutir, surtout en mi-saison : une sonde plus précise ou plus fréquente est recommandée |

Élargir davantage n'accélère pas l'apprentissage et dégrade la précision de `a`. Ces seuils ne s'appliquent que pendant le bootstrap : une fois SmartPI en régulation normale, ils n'ont plus d'effet. Pendant le bootstrap, la température varie entre les deux seuils.

Plus la pièce perd lentement sa chaleur (bonne isolation, temps doux), plus les phases de refroidissement sont longues et plus le bootstrap prend du temps.

### Cycle PWM selon l'installation

La durée du cycle PWM est le réglage de cycle de Versatile Thermostat. C'est la période sur laquelle SmartPI répartit sa puissance de chauffe : à 30 %, le chauffage est allumé 3 minutes sur un cycle de 10 minutes. Un cycle plus long commute moins souvent, mais laisse la température onduler pendant chaque cycle et ralentit la régulation, car SmartPI dimensionne sa réponse sur au moins deux cycles. Un cycle plus court que nécessaire n'apporte aucun confort et use seulement le relais.

| Installation | Sonde 0,1 °C publiant à chaque changement | Sonde précise (0,01 °C) publiant toutes les 5 min | Sonde 0,2 °C |
| --- | --- | --- | --- |
| Convecteur ou panneau rayonnant dans une pièce légère | 5 min | 5 min | 5 min |
| Émetteur électrique rapide dans une pièce lourde ou bien isolée | 15 min | 30 min | 30 min |
| Radiateur à eau ou à huile | 10 min | 30 min | 30 min |
| Radiateur à eau à forte inertie | 15 min | 30 min | 60 min |
| Plancher chauffant électrique | 20 min | 15 min | déconseillé : l'apprentissage initial aboutit rarement |

Pourquoi ces valeurs :

- dans une pièce légère, la température réagit en quelques minutes : dès 10 minutes, l'ondulation sur chaque cycle dépasse la deadband et l'erreur double,
- avec une sonde 0,1 °C qui publie souvent, un cycle plus long retarde surtout l'apprentissage initial,
- une sonde précise ou lente tolère des cycles longs avec le même confort, et beaucoup moins de commutations (48 par jour à 30 minutes contre 288 à 5 minutes),
- avec un plancher chauffant, au-delà de 15 à 20 minutes, l'apprentissage initial se dégrade : le gain de chauffe est appris moins précisément et, avec une sonde publiant toutes les 5 minutes, l'apprentissage peut ne pas aboutir.

Ces valeurs viennent de simulations de chaque type d'installation. Un cycle à un cran près du tableau convient ; en cas de doute sur la rapidité de la pièce, garder le plus court.

## Configuration

| Paramètre                            | Rôle                                                                                                   | Valeur par défaut |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ | ----------------- |
| **Délai minimal d'activation**       | Durée minimale pendant laquelle le chauffage reste allumé une fois activé. Sorties switch uniquement, ignoré pour les vannes.                             | `0 s`             |
| **Délai minimal de désactivation**   | Durée minimale pendant laquelle le chauffage reste éteint une fois désactivé. Sorties switch uniquement, ignoré pour les vannes.                          | `0 s`             |
| **Bande morte**                      | Zone de tolérance autour de la consigne.                                                               | `0.05°C`          |
| **Vitesse de l'intégrale dans la bande morte** | Vitesse de l'intégrale dans la bande morte, en part de sa vitesse normale : 0, 25, 50, 75 ou 100 %. Voir [Vitesse de l'intégrale dans la bande morte](#vitesse-de-lintégrale-dans-la-bande-morte). | `25%` |
| **Terme proportionnel dans la bande morte** | La branche proportionnelle agit dans la bande morte sur une part de l'erreur, ce qui amortit une oscillation lente à travers elle ; une vanne bouge plus souvent. Voir [Terme proportionnel dans la bande morte](#terme-proportionnel-dans-la-bande-morte). | `désactivé` |
| **Autoriser le redémarrage PWM aux transitions de bande** | Permet à SmartPI de redémarrer le cycle PWM courant lors d'une entrée ou sortie de deadband ou de near-band. | `désactivé` |
| **Démarrage de l'apprentissage**     | Comment l'apprentissage démarre depuis un état vierge : `Amorçage` (cycles d'hystérésis à pleine puissance jusqu'à ce que le modèle soit appris) ou `Démarrage direct` (régulation PI dès la première minute avec des impulsions de mesure légères). Voir [Démarrage de l'apprentissage](#démarrage-de-lapprentissage). | `Amorçage`        |
| **Modèle de pièce (expérimental)** | Enregistre l'historique de la pièce et en identifie un modèle, en observation seule (il ne change jamais la commande). Désactivé par défaut ; le désactiver conserve les données de la pièce enregistrées. Voir [Modèle de pièce](#modèle-de-pièce). | `désactivé` |
| **Hystérésis marche**                | Seuil de redémarrage pendant le bootstrap : le chauffage redémarre à consigne − seuil en HEAT, le refroidissement redémarre à consigne + seuil en COOL. Démarrage par amorçage uniquement. | `0.3°C`           |
| **Hystérésis arrêt**                 | Seuil d'arrêt pendant le bootstrap : le chauffage s'arrête à consigne + seuil en HEAT, le refroidissement s'arrête à consigne − seuil en COOL. Démarrage par amorçage uniquement. | `0.5°C`           |
| **Enregistrer les diagnostics complets (debug)** | Enregistre les diagnostics live complets pour l'analyse historique.                                    | `désactivé`       |
| **Activer la linéarisation de courbe de vanne** | Adapte la demande SmartPI aux vannes de radiateur non linéaires.                                       | `désactivé`       |
| **Modulation fine de la vanne**      | Thermostats à vanne uniquement. Répartit chaque cycle entre les deux ouvertures de vanne qui encadrent la demande, pour une chaleur plus fine et de petits mouvements de vanne. Voir [Modulation fine de la vanne](#modulation-fine-de-la-vanne). | `désactivé`       |
| **Dernière ouverture froide**        | Plus grande ouverture à laquelle le radiateur reste froid, lorsque la linéarisation est activée.       | `7%`              |
| **Ouverture radiateur chaud**        | Ouverture à partir de laquelle le radiateur est chaud sur toute sa surface.                            | `15%`             |
| **Ouverture maximale de vanne**      | Ouverture maximale autorisée lorsque la linéarisation est activée.                                     | `100%`            |
| **Chauffage à eau chaude** | Par thermostat uniquement. Pour un émetteur à eau chaude dont la température de l'eau de départ varie (loi d'eau, ou départ à température fixe avec une sonde de température d'eau) : ouvre l'écran **Chaudière / eau de départ** (type d'émetteur, sonde de température d'eau facultative). Voir [Chauffage à eau chaude](#chauffage-à-eau-chaude). | `désactivé` |
| **Entité de perturbation (facultative)** | Par thermostat uniquement. Un `binary_sensor` ou un `input_boolean` à `on` pendant qu'un apport ou une perte de chaleur non mesuré perturbe la pièce : l'apprentissage est suspendu. Voir [Suspendre l'apprentissage](#suspendre-lapprentissage). | aucune |
| **Entité de chauffage indisponible (facultative)** | Par thermostat uniquement. Un `binary_sensor` ou un `input_boolean` à `on` pendant qu'aucune chaleur n'atteint l'émetteur : l'apprentissage ne compte aucune puissance délivrée et l'intégrale est maintenue. Voir [Suspendre l'apprentissage](#suspendre-lapprentissage). | aucune |

### Démarrage de l'apprentissage

L'option choisit comment SmartPI apprend la pièce quand il part d'un état vierge :

- **Amorçage** (par défaut) : cycles d'hystérésis à pleine puissance jusqu'à ce que le modèle soit appris, de quelques heures à deux jours, puis régulation. La température oscille entre les deux seuils d'hystérésis pendant ce temps.
- **Démarrage direct** : régulation PI dès la première minute, avec des impulsions de mesure légères près de la consigne : trois au début, davantage jusqu'à ce que des valeurs soient conservées et que le modèle de réponse soit publié (une impulsion démarre lorsque la pièce est à la consigne ou au plus 0,3 °C en dessous). Le premier modèle est publié en environ 8 à 24 heures en simulation. Il demande des changements de consigne programmés chaque jour pour continuer à apprendre, et convient surtout à une sonde précise au 0,01 °C.

L'option s'applique à un nouveau thermostat et après `reset_smartpi_learning`. Un thermostat qui a déjà appris garde son modèle et le démarrage avec lequel son apprentissage a commencé ; une valeur modifiée prend effet à sa prochaine réinitialisation de l'apprentissage. Les seuils d'hystérésis ne s'appliquent qu'au bootstrap.

### Vitesse de l'intégrale dans la bande morte

Dans la bande morte, la branche proportionnelle est nulle (sauf si [le terme proportionnel dans la bande morte](#terme-proportionnel-dans-la-bande-morte) est activé) et l'intégrale avance à cette part de sa vitesse normale, dans les deux sens. Elle corrige lentement le petit excès ou manque de puissance de maintien qui, sinon, laisse la pièce avec un écart fixe dans la bande morte, d'un seul côté de la consigne. Les autres maintiens de l'intégrale (temps mort après un démarrage, température extérieure absente, retour à la consigne après une impulsion de calibration, chauffage indisponible, sécurité de Versatile Thermostat) restent prioritaires.

- **0 %** : l'intégrale est figée dans la bande morte. La température est stable, avec un écart jusqu'à la largeur de la bande morte.
- **25 %** (par défaut) : l'écart est corrigé en une heure environ.
- **100 %** : l'intégrale avance à sa vitesse normale. Elle corrige l'écart le plus vite, avec une oscillation plus large.

Avec l'intégrale seule dans la bande morte, une pièce stabilisée peut osciller lentement d'un bord de la bande morte à l'autre en plusieurs heures au lieu de garder un écart. L'oscillation est plus large sur une vanne dont un pas d'un pour cent est une grande part de la puissance de maintien (faibles ouvertures, sans linéarisation) : la puissance dont la pièce a besoin tombe alors entre deux pas de vanne, que l'intégrale alterne. Choisir 0 % pour garder plutôt un écart fixe, ou activer le terme proportionnel dans la bande morte.

### Terme proportionnel dans la bande morte

Désactivé par défaut. Activé, la branche proportionnelle agit dans la bande morte sur la racine carrée de la [vitesse de l'intégrale dans la bande morte](#vitesse-de-lintégrale-dans-la-bande-morte) appliquée à l'erreur (la moitié à 25 %, toute l'erreur à 100 %). Hors de la bande morte, elle agit sur l'erreur au-delà de la bande morte plus cette part de la bande morte, pour rester continue au bord. Elle amortit l'oscillation lente : une pièce stabilisée reste près de la consigne.

En contrepartie, la commande suit les petits mouvements de la température mesurée dans la bande morte, et une vanne bouge plus souvent (en simulation, deux à trois fois plus souvent avec un capteur un peu bruité), ce qui coûte de la pile sur une vanne à pile. L'option convient aux interrupteurs marche/arrêt (radiateurs sur relais ou fil pilote) ; la laisser désactivée sur une vanne à pile. Elle est sans effet avec une vitesse de l'intégrale de 0 %.

### Redémarrage PWM aux transitions de bande

Lorsque cette option est désactivée, une transition de deadband ou de near-band met à jour la prochaine commande SmartPI mais n'interrompt pas le cycle PWM déjà en cours. C'est le comportement conseillé avec des cycles courts, car redémarrer trop souvent les cycles peut créer des commutations inutiles.

Activez cette option uniquement sur les systèmes thermiques à très forte inertie avec des cycles PWM longs, lorsque attendre la prochaine frontière de cycle retarde trop la réponse physique après une entrée ou une sortie de deadband ou de near-band.

### Suspendre l'apprentissage

Deux causes suspendent tout apprentissage SmartPI, chacune à elle seule : le service obsolète [`set_smartpi_learning`](#set_smartpi_learning) et l'entité de perturbation. Une température d'eau absente le suspend aussi (voir plus bas). L'entité de chauffage indisponible ne le suspend pas (voir plus bas). Tant qu'une suspension s'applique :

- la régulation continue avec le modèle déjà appris et sa commande ne change pas ;
- SmartPI n'apprend rien : ni fenêtre `a`/`b`, ni temps mort, ni lecture de mesure pour les valeurs de départ ou le modèle de réponse, et l'historique de la pièce et le modèle de pièce enregistrent la période comme exclue. Leurs calculs attendent la fin de la suspension ;
- la température de la pièce reste enregistrée, l'anticipation continue donc de fonctionner ;
- aucune impulsion de mesure du démarrage direct n'a lieu, et une impulsion en cours se termine ;
- la pause du service refuse une demande de calibration et annule une calibration en cours ; l'entité de perturbation la reporte : une demande la lance, et une calibration en cours attend puis continue avec son impulsion suivante dès que l'entité repasse à off.

Rien de ce qui est appris n'est effacé. À la fin de la suspension, les mesures repartent d'observations neuves, avec leurs règles d'attente habituelles.

Avec l'option [chauffage à eau chaude](#chauffage-à-eau-chaude) et une sonde de température d'eau, une température d'eau absente suspend l'apprentissage de la même façon (raison `water temperature missing`), sans maintenir l'intégrale. Avant le premier facteur de puissance de l'émetteur, la raison `waiting for water sample` ne retient que l'apprentissage de `a`.

Les deux entités sont facultatives et se règlent par thermostat dans la configuration SmartPI. Chacune accepte un `binary_sensor` (un capteur binaire template, par exemple) ou un `input_boolean` (une entrée booléenne pilotée par des automatisations). SmartPI lit leur état à chaque cycle de régulation, dès le premier cycle après un redémarrage. Seul l'état `on` compte : `off`, `unavailable` (indisponible), `unknown` (inconnu) et une entité qui n'existe pas comptent comme off. Les entités ne modifient jamais le réglage du service.

- **Entité de perturbation** : à `on` pendant qu'un apport ou une perte de chaleur non mesuré perturbe la pièce, par exemple des invités, une cheminée, un fort ensoleillement ou un chauffage d'appoint. L'intégrale reste libre, puisque c'est elle qui compense la perturbation.
- **Entité de chauffage indisponible** : à `on` pendant que l'émetteur piloté par le thermostat ne peut pas produire, par exemple une chaudière arrêtée, une priorité eau chaude, un dégivrage de pompe à chaleur, un délestage tarifaire ou un circulateur arrêté, en chauffage comme en climatisation. Elle ne suspend pas l'apprentissage : l'apprentissage continue et compte une puissance délivrée nulle pendant cette période. Une fenêtre d'apprentissage garde ses contrôles sur la commande et rapporte la vitesse de chauffe `a` à la puissance réellement délivrée, moyennée sur la fenêtre, et une telle fenêtre dure au moins un cycle marche/arrêt complet de l'entité (un brûleur qui tourne 8 minutes sur 18, par exemple) ; une fenêtre où la chaleur a été indisponible la plupart du temps est sautée (`skip: heating unavailable for most of the window`) ; l'estimateur de temps mort ne voit aucune puissance pendant ce temps. Les impulsions de mesure du démarrage direct et les impulsions de calibration continuent : l'entité ne les interrompt ni ne les reporte (une coupure du chauffage longue ou dominante attendue retient toujours les impulsions d'une calibration, voir [Quand démarre une impulsion](#quand-démarre-une-impulsion)). Ne mettez l'entité à on que tant qu'aucune chaleur n'atteint l'émetteur : un verrouillage de la chaudière pendant lequel le circulateur continue de pousser de l'eau chaude dans l'émetteur ne doit pas être configuré comme indisponible pour cette partie, car la chaleur encore délivrée serait comptée comme nulle et fausserait l'apprentissage. L'historique de la pièce et le modèle de pièce excluent ces relevés (raison `heating unavailable`), puisqu'ils enregistrent la commande et non la puissance délivrée. `learning.block_reason` publie `heating unavailable`, en premier dans l'ordre de priorité, pour dire pourquoi l'apprentissage ne compte aucune puissance ; comme `waiting for water sample`, ce n'est pas une pause. L'intégrale est maintenue tant qu'elle est à `on` (`I:HOLD`, source `heating_unavailable`), pour que l'erreur de cette période ne la gonfle pas et que la reprise ne provoque pas de dépassement. Repassez-la à `off` quand l'émetteur produit de nouveau : l'intégrale reste alors maintenue pendant le temps mort effectif du modèle de réponse (source `heating_unavailable_resume`).

## Diagnostics et carte Markdown

Pour le schéma des diagnostics et les profils Recorder, consultez le [Guide des Diagnostics SmartPI](./diagnostics.md).

Le capteur de diagnostic SmartPI publie une enveloppe versionnée. Les dashboards
et cartes Markdown lisent les diagnostics complets dans `attributes.live` ; les
graphiques historiques lisent le contrat stable de trente-trois séries dans
`attributes.history`.

C'est l'endroit principal à consulter pour savoir :

- si SmartPI est encore en apprentissage ou déjà stable,
- si le modèle est considéré comme fiable,
- si une calibration est en cours et ce qu'elle a mesuré.

Le bloc live le plus utile pendant l'apprentissage est `live.learning`.

Champs importants :

- `stage` : état global comme `bootstrap`, `measurement pulses` (démarrage direct, premier modèle non publié), `learning`, `monitoring` ou `degraded`,
- `bootstrap_progress_percent` : progression du bootstrap,
- `bootstrap_status` : étape bootstrap en cours,
- `start` : le démarrage de l'apprentissage, les impulsions de mesure faites et les valeurs conservées (voir [Diagnostics](diagnostics.md)),
- `accepted_updates_a` : mises à jour acceptées du modèle de chauffe,
- `accepted_updates_b` : mises à jour acceptées du modèle de déperdition,
- `history_target` : taille cible des buffers A/B,
- `last_reason` : dernière raison d'acceptation ou de rejet d'apprentissage.

Autres blocs utiles sous `live` :

- `control` : phase et mode de régulation courants,
- `power` : informations de commande du cycle courant et du suivant,
- `temperature` : température mesurée, erreur, état de l'intégrale,
- `model` : `a`, `b`, niveau de confiance et temps mort après un démarrage appris,
- `feedforward` : source de la puissance de maintien,
- `setpoint` : état du boost de consigne,
- `calibration` : la calibration en cours ou la dernière : son état, ses impulsions, son résultat, si la réponse est confirmée et combien de réponses ont été lues, si les lectures de la vitesse de chauffe concordent, la dernière demande, son temps mort, sa lecture, les valeurs auxquelles elle a été comparée et ce qu'elle a corrigé.

Le bloc `setpoint` contient :

- `boost_active` : indique si le boost de consigne est actif.

Les valeurs avancées utilisées par la carte fournie sont toujours disponibles
dans `live.analysis`. Le mode debug n'ajoute ni ne retire de champs publiés : il
autorise le Recorder Home Assistant à conserver le bloc `live` complet. En mode
normal, le Recorder conserve uniquement `history`, tandis que toutes les valeurs
live restent visibles.

Une carte Markdown Home Assistant est aussi disponible pour afficher plus simplement les diagnostics SmartPI dans le tableau de bord.

https://github.com/KipK/vtherm_smartpi/tree/master/cards

## Panel de régulation avec Equinox

SmartPI publie aussi le résumé `specific_states.smart_pi` et la référence d'entité `specific_states.regulation_diagnostics` sur l'entité thermostat. La [carte Lovelace Equinox](https://github.com/KipK/equinox) utilise ces attributs pour afficher un panel **Régulation** dédié depuis le menu de la carte climate.

Avec Equinox, vous pouvez suivre la progression d'apprentissage SmartPI, la confiance du modèle, le détail de puissance, la gouvernance de consigne, les graphes d'historique et les actions de maintenance disponibles sans copier la carte Markdown de diagnostics.

![Vue d'ensemble du panel de régulation SmartPI dans Equinox](https://github.com/KipK/equinox/raw/master/assets/screens/regul-overview.png)

![Section apprentissage SmartPI dans Equinox](https://github.com/KipK/equinox/raw/master/assets/screens/regul-learning.png)

Installez Equinox depuis son dépôt ou HACS, configurez-le sur la même entité climate Versatile Thermostat et laissez `additional_dashboards` à sa valeur par défaut `auto`. Equinox détecte SmartPI automatiquement lorsque les diagnostics publiés sont disponibles.

## Outils de l'assistant (LLM)

SmartPI publie des outils en lecture seule pour l'API LLM de Home Assistant. Un assistant qui l'utilise (un agent de conversation avec un LLM dans Assist, ou tout client du serveur MCP de Home Assistant) peut lire ce que SmartPI fait pour un thermostat : sa régulation, son historique, pourquoi la commande a bougé et ce qui retient l'apprentissage. Les outils ne modifient rien : ils ne changent aucun réglage, n'appellent aucun service et ne lancent aucune calibration.

### Activation

Exposez le thermostat à Assist (**Paramètres > Assistants vocaux > Exposer**). Les outils couvrent les thermostats SmartPI exposés à l'assistant qui fait la demande : un autre thermostat n'est ni listé ni lisible. Les outils d'historique lisent le Recorder et demandent le droit de lecture de l'utilisateur sur le thermostat. Rien n'est à configurer dans SmartPI.

### Outils

| Outil | Ce qu'il retourne |
|---|---|
| `vtherm_smartpi__list_thermostats` | Les thermostats SmartPI exposés à l'assistant : entité climate, nom, entité de diagnostic, mode HVAC, phase de régulation et étape d'apprentissage |
| `vtherm_smartpi__get_status` (`entity_id`) | Un résumé compact de la régulation courante, jamais les diagnostics bruts : phase, mode, gains ; températures intérieure, de consigne, d'erreur, anticipée et extérieure ; commande, commande appliquée et termes feed-forward, proportionnel et intégral ; le modèle (`a`, `b`, temps mort, reste du retard de l'émetteur, retard de l'émetteur, confiance, source) ; l'anticipation ; l'apprentissage (activé, étape, raison de blocage, dernière raison, démarrage) ; la calibration ; la vanne ; le chauffage à eau chaude ; l'état du modèle de pièce. Les groupes et les champs portent les noms des chemins sous `live` |
| `vtherm_smartpi__get_history` (`entity_id`, `start`, `end`, `preset` ou `fields`, `resample_s`, `offset`, `limit`) | L'historique enregistré des diagnostics, projeté sur quelques champs, en `columns` et `rows` `[heure, valeur, ...]` |
| `vtherm_smartpi__explain_command` (`entity_id`, `start`, `end`, `min_change_percent`) | Pour chaque saut de la commande, ce qui l'a fait bouger |
| `vtherm_smartpi__diagnose` (`entity_id`) | Des constats tirés des diagnostics courants : un code, une gravité (`info` ou `warning`), un message et les champs lus |
| `vtherm_smartpi__get_guide` (`topic`) | Un guide pour l'assistant, installé avec SmartPI : les sujets `glossary`, `values` (le sens de chaque valeur publiée), `troubleshooting`, `explain_command`, `diagnose` (que vérifier pour chaque code de constat) et `docs` (les liens de cette documentation). Sans sujet, il les liste. Il ne lit rien d'un thermostat |

`start` et `end` sont des heures ISO 8601 avec fuseau horaire. Un `end` dans le futur est ramené à l'heure courante.

Les instructions que SmartPI ajoute à l'assistant sont en anglais ; l'assistant répond dans la langue de l'utilisateur. Le guide est en anglais.

### Historique

`get_history` lit l'attribut `history` du capteur de diagnostic, que le Recorder conserve toujours (voir [Diagnostics](./diagnostics.md)). Il retourne une ligne à chaque changement des valeurs choisies, pas des échantillons réguliers : les lignes identiques consécutives sont supprimées, et `resample_s` ne garde que le dernier enregistrement de chaque tranche de cette durée en secondes. Une période dure 14 jours au plus et une page 500 lignes au plus : récupérez toutes les pages avec les mêmes bornes, en suivant `next_offset` jusqu'à `null`. Une valeur `null` n'a pas été enregistrée ou pas calculée ; un trou peut venir de la rétention du Recorder ou d'une exclusion du Recorder.

Le `preset` est l'un de :

| Preset | Colonnes |
|---|---|
| `regulation` (défaut) | `indoor`, `anticipated`, `setpoint`, `command`, `applied`, `ff`, `p`, `i`, `integral_mode`, `regime`, `phase` |
| `learning` | `a`, `b`, `dead_time_s`, `response_time_constant_s`, `stage`, `block_reason`, `last_reason`, `calibration_state` |
| `water` | `water_temperature`, `heat_output_factor`, `command` |

`fields` remplace le preset par une liste de chemins : des chemins `history/...` parmi les séries du [guide des diagnostics](./diagnostics.md#profils-recorder) (par exemple `history/temperature/indoor`), et des chemins `live/...`. Le bloc `live` n'est enregistré que si l'option debug est activée : sans elle les colonnes `live` valent `null`, et le résultat le dit.

### Expliquer la commande

`explain_command` lit 48 heures au plus et compare les enregistrements consécutifs. Pour chaque changement de la commande d'au moins `min_change_percent` points (3 par défaut), il retourne les contributions en points de commande : termes feed-forward, intégral et proportionnel, le terme proportionnel étant réparti entre la part due à l'anticipation, à la consigne, à la température intérieure et à un changement de gain (`p_other` est le reste, par exemple le terme proportionnel gelé par la bande morte), et `output`, ce qui reste du changement une fois les trois termes retirés (l'écrêtage à 0-100 %, le diviseur d'eau chaude, une sortie forcée par une impulsion). Il donne aussi la variation de consigne et de température intérieure, le mode de l'intégrale, le régime et la phase avant et après, et une `main_cause`. Le terme proportionnel suit la consigne moins la température anticipée en chauffage et l'inverse en refroidissement ; le signe est lu dans les enregistrements. Au plus 100 événements sont retournés ; `summary` compte chaque cause sur l'ensemble.

La cause principale est la première règle qui s'applique :

| Cause principale | Règle |
|---|---|
| `regulation_stopped`, `regulation_restarted` | Le PI régulait avant et pas après, ou l'inverse : la phase a quitté ou rejoint `Stable` et `Learning`, ou l'intégrale est retenue par un thermostat éteint, une sonde absente, une remise à zéro du délestage ou la coupure du chauffage au-dessus de la consigne |
| `bootstrap_switching`, `calibration_pulse` | La commande change pendant que le bootstrap ou une impulsion de calibration la fixe |
| `setpoint_change` | Le plus grand terme est la part proportionnelle de la consigne, ou le feed-forward pendant que la consigne bougeait |
| `sensor_step`, `temperature_move` | Le plus grand terme est la part proportionnelle de la température intérieure : elle a bougé d'au plus 0,1 °C (un pas du capteur), ou de plus |
| `anticipation`, `gain_change`, `integral`, `feedforward` | Le plus grand terme est celui qui est nommé |
| `deadband` | Le plus grand terme est le terme proportionnel libéré ou gelé par la bande morte |
| `output_limit` | Le plus grand terme est `output`, avec la commande non écrêtée hors de 0-100 % |
| `water_output_factor` | Le plus grand terme est `output`, avec un changement de `water.heat_output_factor` |
| `other`, `not_recorded` | Aucun terme n'atteint 0,5 point ou `output` n'a pas de cause connue ; ou un enregistrement n'a pas le terme proportionnel ou intégral |

### Diagnostic

`diagnose` confronte les valeurs `live` courantes aux causes connues d'une commande qui ne fait pas ce qu'on attend : apprentissage en pause (service, entité de perturbation, sonde d'eau chaude absente), entité de chauffage indisponible à `on` (information) ou en attente de son premier modèle de réponse, étape du démarrage de l'apprentissage, calibration refusée, interrompue ou à sa limite de temps, réglages de vanne de Versatile Thermostat en conflit avec la linéarisation, eau trop froide, modèle de réponse provisoire ou avec un temps mort supposé, température intérieure absente, chauffage coupé au-dessus de la consigne, sortie saturée, gains de repli, redémarrage non relayé, capteur grossier, option debug qui enregistre tout le bloc `live` (volumineux dans le Recorder) et vitesse de l'intégrale à 0 % dans la bande morte. Un constat est une information pour l'utilisateur : SmartPI ne change jamais un réglage à cause de lui.

## Services

SmartPI expose quatre services dans le domaine `vtherm_smartpi`.

Chaque service utilise le paramètre standard `target:` de Home Assistant et accepte les entités climate de Versatile Thermostat. Les cibles qui ne sont pas des thermostats SmartPI sont ignorées, et l'appel échoue avec une erreur de validation lorsqu'aucune des entités ciblées n'est un thermostat SmartPI.

### `set_smartpi_learning`

> **Obsolète.** Ce service sera supprimé dans une version future. Pour suspendre l'apprentissage à la main, passez l'[entité de perturbation](#suspendre-lapprentissage) à on (un `input_boolean` convient), puis de nouveau à off. Chaque appel inscrit un avertissement dans le journal, et chaque appel qui met l'apprentissage en pause publie une notification persistante qui nomme le thermostat et renvoie vers l'entité de perturbation (une par thermostat, remplacée par la suivante). Un appel qui reprend l'apprentissage ne publie aucune notification.

Utilisez ce service pour mettre en pause ou reprendre l'apprentissage d'un thermostat SmartPI. Réglez le champ obligatoire `learning_enabled` sur `false` pour suspendre l'apprentissage ou sur `true` pour le reprendre.

Pendant la pause, tout apprentissage s'arrête et la régulation continue sans changement (voir [Suspendre l'apprentissage](#suspendre-lapprentissage)). La pause n'efface pas les paramètres appris. Le réglage est conservé après un redémarrage de Home Assistant et ne dépend pas de l'entité de perturbation.

Le réglage courant est disponible dans `specific_states.smartpi_learning_enabled` sur l'entité climate et dans `live.learning.enabled` dans les attributs du capteur de diagnostic. `live.learning.block_reason` indique pourquoi l'apprentissage est suspendu, quelle qu'en soit la cause.

### `reset_smartpi_learning`

À utiliser quand le comportement thermique du logement a changé de manière importante, par exemple après des travaux d'isolation ou un changement d'émetteurs.

Ce service efface l'apprentissage SmartPI et le relance depuis un état vierge, avec le démarrage de l'apprentissage réglé dans la configuration (bootstrap par défaut). Une calibration en cours est annulée.

### `force_smartpi_calibration`

À utiliser si vous souhaitez que SmartPI mesure de nouveau la pièce avec quelques impulsions de mesure près de la consigne : il confirme le modèle de réponse (temps mort et retard de l'émetteur) et corrige la vitesse de chauffe lorsque la mesure montre qu'elle est nettement fausse (voir [Calibration](#calibration)).

Ce service est utile si :

- les temps morts affichés semblent incohérents,
- la régulation fonctionne moins bien qu'avant,
- vous souhaitez comparer la vitesse de chauffe, le coefficient de pertes et le retard de l'émetteur de la pièce au modèle appris,
- la consigne de la pièce change rarement (un appel hebdomadaire depuis une automatisation).

L'appel n'échoue jamais sur un thermostat SmartPI : la demande est refusée tant que SmartPI apprend son premier modèle avec le démarrage bootstrap, que l'apprentissage est en pause par le service ou que le thermostat est éteint, et ignorée lorsqu'une calibration ou une impulsion de mesure est déjà en cours (`live.calibration.last_request` en donne la raison). Pendant l'étape d'apprentissage du démarrage direct, la demande n'est pas une calibration : elle demande une impulsion de mesure de l'apprentissage (`started: measurement pulse`), qui démarre lorsque la pièce est entre 0,2 °C au-dessus de la consigne et 0,3 °C en dessous, sans l'écart de 6 heures, compte comme une impulsion de l'étape d'apprentissage et dont la lecture rejoint les lectures du démarrage. Une fois que les lectures du démarrage ont gardé des valeurs et que le modèle de réponse du mode est publié, l'étape attend l'apprentissage lui-même et la demande est refusée (`refused: learning stage`). Mettre l'apprentissage en pause annule une calibration en cours.

### `reset_smartpi_integral`

À utiliser si l'intégrale a conservé une valeur inadaptée après un événement exceptionnel.

Exemples typiques :

- une longue coupure de chauffage,
- une fenêtre restée ouverte longtemps,
- toute situation où vous voulez garder le modèle appris mais repartir d'un état intégral neutre.

## Glossaire

- **Temps mort** : le début de la réponse, le temps qu'il faut après la mise en chauffe pour que la pièce commence à réagir ([détails](#temps-mort-et-retard-de-lémetteur)).
- **Retard de l'émetteur** : le temps moyen d'arrivée de la chaleur, le temps mort plus le reste du chemin que la chaleur met pour atteindre la pièce ; toujours au moins égal au temps mort.
- **Temps mort effectif** : une valeur dérivée des deux précédents, le temps mort plus la moitié du reste du retard de l'émetteur (`analysis.control.effective_dead_time_s`) ; les maintiens de l'intégrale durent ce temps.
- **Constante de temps de la pièce** : `1/b`, la lenteur avec laquelle la pièce perd sa chaleur vers l'extérieur (`model.tau_min`, en minutes) ; une propriété de la pièce, pas de l'émetteur.
- **Vitesse de chauffe `a`** : la vitesse à laquelle la pièce se réchauffe par unité de commande, en °C par minute à pleine puissance (la vitesse de refroidissement en COOL).
- **Coefficient de pertes `b`** : la part de l'écart entre les températures intérieure et extérieure que la pièce perd par minute.
- **Puissance de maintien** : la part de la commande qui compense les pertes à la consigne et à la température extérieure, à partir des `a` et `b` appris.
