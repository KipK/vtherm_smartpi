# Smart-PI: Documentation Technique et Scientifique

## 1. Introduction

**Smart-PI** est un régulateur proportionnel-intégral discret auto-adaptatif, disponible sous forme d'intégration autonome pour *Versatile Thermostat*. Il vise à remplacer un TPI à coefficients fixes par une boucle qui apprend en ligne le comportement thermique réel de la pièce.

Le code actuel repose sur trois idées directrices :

1. identifier un modèle thermique simple du premier ordre avec temps mort,
2. adapter la commande PI à partir de ce modèle,
3. accepter ou rejeter chaque fenêtre d'apprentissage selon le régime physique
   qui l'a produite.

Ce document décrit le comportement réellement implémenté dans le code SmartPI actuel.

---

## 2. Modèle thermique et loi de commande

### 2.1 Modèle thermique utilisé

Le modèle thermique appris est :

$$ \frac{dT_{int}}{dt} = a \cdot u(t) - b \cdot (T_{int}(t) - T_{ext}(t)) $$

Avec :

- $T_{int}$ : température intérieure,
- $T_{ext}$ : température extérieure,
- $u(t) \in [0,1]$ : commande normalisée de l'actionneur actif,
- $a$ : gain thermique signé de l'actionneur, positif en HEAT et négatif en COOL,
- $b > 0$ : coefficient d'échange passif avec l'extérieur.

Un VTherm SmartPI est mono-mode : il apprend soit un modèle HEAT, soit un
modèle COOL. L'équation reste identique dans les deux cas ; le signe de $a$
porte le sens de l'action active.

La constante de temps de la pièce associée est :

$$ \tau = \frac{1}{b} $$

Le modèle est volontairement simple. Le temps mort est appris séparément et injecté dans les heuristiques de réglage et dans les protections.
Pour les procédés physiques d'ordre supérieur, le `a` appris est donc un gain 1R1C
effectif et local au régime d'exploitation représenté par les fenêtres acceptées,
et non une constante physique unique de toute l'installation. Il doit être validé
sur des conditions d'exploitation représentatives, et non réglé à partir d'un seul
historique.

### 2.2 Chaîne de commande

La commande courante suit la structure :

$$ u = u_{FF} + u_{PI} $$

avec :

- `u_ff1` : feed-forward structurel (puissance de maintien), dérivé de $b/a$ (le modèle de pièce n'entre jamais dans la commande),
- `u_pi` : terme PI discret.

La sortie injectée dans le calcul est `u_ff1 + u_pi`, puis elle passe par :

- limitation de vitesse,
- anti-windup,
- contraintes de cycle et protections.

---

## 3. Identification en ligne

### 3.1 Ordre de bootstrap

En phase `HYSTERESIS`, l'apprentissage suit un ordre strict :

1. le modèle de réponse du mode (3.7) doit être publié avant toute fenêtre
   `a` ou `b`,
2. `b` doit progresser avant `a` via un soft gate : une fenêtre `a` soumise
   alors que `b` a moins de `AB_A_SOFT_GATE_MIN_B` mesures est conservée
   (`skip: a kept until b is learned`), recalculée à la publication de `b` (3.4),
   et publiée avec la collecte dès que `b` a ses mesures.

Règles effectivement codées :

- `AB_MIN_SAMPLES_B = 5`,
- `AB_MIN_SAMPLES_A = 5`,
- `AB_A_SOFT_GATE_MIN_B = 5`.

SmartPI quitte `HYSTERESIS` lorsque `b` dispose de 5 mesures et que `a` est publié.
`a` est publié à 5 mesures, ou dès `AB_MIN_SAMPLES_A_CONSISTENT = 4` mesures lorsqu'elles
concordent : leur écart absolu médian est au plus `AB_A_CONSISTENT_MAX_REL_MAD = 0.10`
de leur médiane. La première publication de `a` attend aussi le modèle de puissance
délivrée (3.7) : tant qu'il n'est pas établi (le modèle de réponse du mode est publié, ou
`RESPONSE_LAG_RESOLVE_EPISODES = 4` phases de chauffe se sont terminées sans lui), les mesures sont
collectées sans publication, jusqu'à ce que la collecte atteigne `AB_HISTORY_SIZE = 31`
mesures : la mesure admise suivante publie alors `a`. Les deux buffers continuent ensuite à se remplir jusqu'à
`AB_HISTORY_SIZE = 31` pendant la régulation SmartPI normale.

Dans la bande d'hystérésis, la sortie conserve son état tout-ou-rien précédent. Une
sortie modulée laissée par une autre phase n'est pas un état d'hystérésis : elle est
ramenée à 0 jusqu'au prochain seuil. L'état tout-ou-rien est persisté avec l'heure
murale du dernier calcul. Après un redémarrage ponté (5.4), le premier calcul
disposant de la température intérieure le reprend dans la bande, comme l'aurait fait une hystérésis jamais interrompue ; en attendant, l'état
tout-ou-rien d'avant l'arrêt est conservé, comme décrit dans Redémarrages.
Hors de la bande, les seuils décident. Après tout autre redémarrage, la sortie repart à 0. Une phase de chauffe ou de
refroidissement en cours peut ainsi reprendre après un redémarrage court.

Les phases de chauffe de l'hystérésis sont des événements de mesure : elles sont
enregistrées et lues dans leur ensemble, et à la fin du bootstrap les lectures
donnent à l'apprentissage des valeurs de départ pour `a` et `b` (3.7, Événements
de mesure et valeurs de départ). La commande d'hystérésis, l'ordre ci-dessus et
la règle de sortie sont les mêmes avec ou sans elles.

Cet ordre est celui du démarrage par amorçage. Avec le démarrage direct (option
`smart_pi_learning_start`, 3.7, Démarrage direct), l'étape `HYSTERESIS` est la même étape d'apprentissage,
mais la commande est le PI et l'étape attend `b` jusqu'à ce qu'une valeur de départ de `b` tienne lieu
ou que la constante de temps de la pièce propre à l'apprentissage ait été fiable. L'option n'agit que sur un
démarrage vierge : un état avec des mesures, des valeurs de départ, des impulsions ou des lectures garde
le démarrage avec lequel son apprentissage a commencé (le démarrage direct est sauvegardé sous
`learning_start`), et une réinitialisation de
l'apprentissage reprend le démarrage configuré.

La convergence de `b` utilisée pour l'apprentissage `a` avec détection de dérive repose sur `b_converged_for_a()` :

1. `learn_ok_count_b >= 11`,
2. `len(_b_hat_hist) >= 5`,
3. `MAD(b_hat)/Med(b_hat) <= 0.30`,
4. `range(last_5_b_hat)/Med(b_hat) <= 0.10`.

### 3.2 Fenêtre d'apprentissage réelle

L'apprentissage repose sur `LearningWindowManager` et sur une fenêtre glissante qui :

- exige une température extérieure disponible,
- respecte la gouvernance thermique,
- rejette ou réinitialise une fenêtre ON/`a` sur l'observation exacte du changement
  de consigne utilisateur, afin qu'une fenêtre ne puisse pas couvrir les deux
  régimes,
- conserve l'éligibilité de la montée active initiale suivant cette observation
  pour `a`, sous les garde-fous existants de temps mort, stabilité de puissance,
  pente robuste et gouvernance,
- conserve l'apprentissage passif OFF/`b` sous ses garde-fous physiques existants ;
  les réponses dues uniquement à une perturbation ne sont pas bloquées par ce gate
  de consigne,
- n'ouvre aucune fenêtre de l'étape d'apprentissage (bootstrap ou démarrage direct) avant la publication du modèle de réponse du mode, provisoire compris (`skip: learning stage - response model not yet published`, 3.7), sauf si l'étape dure depuis `LEARNING_STAGE_MAX_S` (3 jours) dans le mode sans valeurs conservées par les lectures, ou avec des valeurs conservées et sans modèle de réponse ajusté (`LearningStart.stage_overdue`, horloge `AutoCalibration.staged`, publié `learning.start.stage_limit`) : les fenêtres s'ouvrent alors sans modèle ou, avec des valeurs conservées, sur le modèle amorcé par le retard de l'émetteur $S$ conservé par les lectures ($\theta = \tau_e = S/2$, `LearningStart._seed_from_readings`, publié `start readings`, `dead time assumed`), et les impulsions de l'étape s'arrêtent (une impulsion demandée par l'utilisateur démarre toujours),
- applique une pause après reprise (`LEARNING_PAUSE_RESUME_MIN = 20`),
- retarde le début de fenêtre jusqu'à l'extinction de la réponse transitoire (`skip: response transient (a|b)`), avec les attentes du modèle de réponse (3.7) : une fenêtre `a` débute au moins `min(θ + τ_e, moitié de l'épisode actif médian)` après l'échelon de puissance, une fenêtre `b` au moins `θ + τ_e` après la coupure de puissance. Sans modèle (hors étape d'apprentissage), il n'y a pas d'attente,
- ne soumet pas une fenêtre active plus courte qu'un cycle PWM (`active_window_shorter_than_cycle`) : sa durée est fixée avant ses données, car arrêter dès qu'une fenêtre courte paraît significative favorise les pentes les plus fortes parmi les données bruitées. Pendant le bootstrap, le chauffage fonctionne à pleine puissance entre les seuils d'hystérésis et une phase de chauffe peut être plus courte qu'un cycle : le minimum est alors plafonné à la moitié de la phase de chauffe médiane (`AB_SETTLE_ACTIVE_CAP_FRAC`), mesurée sur les phases précédentes,
- ne soumet pas une fenêtre active pendant laquelle l'entité de chauffage indisponible a coupé la fourniture avant qu'elle contienne un cycle marche/arrêt complet de l'entité (trois changements de son état dans la fenêtre, `active_window_shorter_than_heating_cycle`) : la puissance délivrée moyenne d'une fenêtre plus courte dépend de l'endroit où elle tombe dans le cycle (un brûleur qui tourne 8 minutes sur 18, par exemple),
- clôt la fenêtre à sa dernière observation lorsque deux mises à jour ne sont pas contiguës (intervalle plafonné à un cycle) : la fenêtre est soumise sur les données jusqu'à cet instant lorsque sa pente y est robuste, sinon abandonnée (`skip: observation gap`) ; elle ne couvre jamais la période non observée,
- surveille la stabilité de puissance via le coefficient de variation (`U_CV_MAX`),
  évalué dès que la puissance moyenne de la fenêtre atteint `U_CV_MIN_MEAN = 0.05`
  (en dessous, une puissance qui revient dans une fenêtre OFF n'est pas détectée par ce contrôle),
- prolonge la fenêtre tant que la pente n'est pas jugée robuste,
- abandonne la pente après `DT_MAX_MIN = 240` minutes si aucun signal robuste n'émerge.

En pratique, la décision de soumettre ou d'étendre la fenêtre dépend de la robustesse de la pente, pas d'une durée minimale fixe. Une fenêtre fermée sans pente robuste n'est pas perdue : son bilan intégral alimente les pools décrits en 3.5.

### 3.3 Estimation robuste de pente

`ABEstimator.robust_dTdt_per_min()` applique des garde-fous sur la pente :

- amplitude minimale : `DT_DERIVATIVE_MIN_ABS = 0.05°C`,
- nombre minimal de changements de niveau : `OLS_MIN_JUMPS = 3`,
- significativité statistique : `OLS_T_MIN = 2.5`,
- étendue minimale : une fois la pente significative, la variation ajustée sur la
  fenêtre (`|pente| × durée`) doit couvrir au moins `OLS_MIN_SPAN_STEPS = 1.5` pas
  de capteur ; le pas est le plus petit changement observé dans la fenêtre, avec un
  plancher `OLS_SPAN_MIN_STEP_C = 0.05°C` qui sert de marge de bruit pour les
  capteurs à résolution fine. Sinon la fenêtre est prolongée
  (`span_below_resolution`).

La pente étant testée à chaque mise à jour, une fenêtre trop courte au regard de la
quantification serait soumise dès que sa pente paraît significative : avec un
capteur de 0,1 °C qui bascule entre deux niveaux et une pièce qui refroidit
lentement, l'échantillonnage déclenché par les publications domine alors
l'ajustement et `b` peut être faux de ±50 %. Sur une fenêtre couvrant plusieurs pas,
la pente est sans biais quel que soit le profil du capteur.

Les pentes sont calculées sur la température intérieure brute mesurée, et non sur les signaux filtrés, car le garde-fou de robustesse compte les sauts de valeur distincts de la mesure. L'historique brut (et l'historique filtré utilisé par la détection du temps mort) garde les échantillons des `TIN_HISTORY_RETENTION_MIN = 300` dernières minutes (`DT_MAX_MIN` + 60), dans la limite de `TIN_HISTORY_MAX_SAMPLES = 1800` échantillons. Un échantillon est ajouté à chaque changement de valeur ou après 60 s : toute la durée est couverte tant que les échantillons arrivent en moyenne au plus toutes les 10 s ; au-delà, le plafond d'échantillons raccourcit la durée couverte (environ 150 minutes avec un échantillon différent toutes les 5 s) et la pente d'une longue fenêtre n'utilise que ses échantillons les plus récents. Les pentes validées alimentent ensuite `ABEstimator.learn()` qui :

- rejette les outliers physiques (`max_abs_dT_per_min = 0.35`),
- apprend `b` si `u < U_OFF_MAX`,
- apprend `a` si `u > U_ON_MIN`,
- exige `a > 0` en HEAT et `a < 0` en COOL,
- publie les valeurs avec une agrégation robuste (median ou weighted median selon la configuration).

### 3.4 Estimation de `a` et `b`

Le calcul suivi par `learn()` est :

- phase OFF :

$$ b = \frac{a \cdot p - dT/dt}{T_{int} - T_{ext}} $$

avec $p$ la puissance moyenne encore délivrée sur la fenêtre après la coupure (3.7)
et $a$ la valeur utilisable (publiée, ou valeur de départ en vigueur) ; tant que `a`
n'est pas utilisable, $p$ n'est pas compté ($b = -\frac{dT/dt}{T_{int} - T_{ext}}$).

- phase ON :

$$ a = \frac{dT/dt + b \cdot (T_{int} - T_{ext})}{u} $$

Les historiques sont filtrés par median/MAD. La magnitude publiée de `a` est
bornée tout en conservant le signe du mode ; `b` reste strictement positif.

Pour une fenêtre active, `u` est la puissance délivrée moyenne de la fenêtre (3.7), et non la commande appliquée.

Chaque mesure de `a` conserve son observation (`dT/dt`, `T_int - T_ext`, `u`). À
chaque publication d'une nouvelle valeur de `b`, toutes les mesures conservées sont
recalculées avec ce `b`, puis `a` est agrégé à nouveau s'il a déjà été publié : une
mesure de `a` faite avant que `b` soit précis suit donc ses corrections. Une mesure
restaurée sans observation, ou dont le recalcul contredirait le signe du mode,
garde sa valeur.

De même, chaque mesure de `b` conserve son observation (`dT/dt`, `T_int - T_ext`,
`p`, mode, et le début et la fin de sa fenêtre, sauvegardés en temps mural). À
chaque publication, valeur de départ ou correction de `a`, les mesures
de `b` conservées de ce mode avec une puissance résiduelle sont recalculées avec ce
`a`, puis `b` est agrégé à nouveau s'il a déjà été publié (sauf si une valeur de
départ de `b` est en vigueur). Une variation inférieure à `AB_VAL_TOLERANCE` ne
recalcule rien. Un recalcul n'en déclenche jamais un autre : une variation de `b`
recalcule les mesures de `a`, une variation de `a` recalcule les mesures de `b`, une
fois chacune. Une variation du modèle de réponse recalcule le `p` des mesures de
`b` (3.7, modèle établi) ; le `b` qui en résulte ne recalcule rien non plus.

Un épisode passif va d'une coupure de puissance au démarrage suivant de la
puissance. La moyenne des deux premières fenêtres `b` acceptées de l'épisode est
sa référence (recalculée à partir de leurs observations chaque fois que les
mesures de `b` le sont, donc elle suit un changement de `a`, du modèle de réponse
ou de l'unité de puissance). Une fenêtre acceptée plus tardive dont le `b` est
inférieur à la référence de plus de `B_EPISODE_DROP_REL` = 25 % est ignorée, ainsi
que les fenêtres suivantes de l'épisode, jusqu'à la coupure suivante
(`skip: b low late in passive period`) : tard dans un long refroidissement, les
murs et les pièces voisines rendent de la chaleur à l'air et biaisent `b` à la
baisse. Une fenêtre au-dessus de la référence n'est jamais ignorée. La règle vaut
à tous les stades de l'apprentissage et ne s'applique pas au bilan intégral (3.5).
L'épisode ouvert (début de la coupure, fenêtres de référence, indicateur de fin)
est sauvegardé sous `est_state.b_episode`. Un redémarrage ponté le conserve quand
la même coupure se poursuit. Après tout autre redémarrage, le temps non observé le
termine : la période passive qui suit ne prend aucune fenêtre `b` jusqu'à la
coupure suivante (`skip: b passive period not observed`).

### 3.5 Bilan intégral des fenêtres sans pente robuste

Avec un capteur grossier (pas de 0,2 °C) ou publiant rarement, une phase de
chauffe ou de refroidissement contient rarement les trois sauts de valeur
exigés par la pente OLS. Le modèle intégré entre deux instants donne pourtant
l'information sans pente significative :

$$ T(t_2) - T(t_1) = a \cdot U - b \cdot D, \quad U = \int u\,dt, \quad D = \int (T_{int} - T_{ext})\,dt $$

`ABWindowBalance` (`ab_window_balance.py`) suit chaque fenêtre acceptée :

- il enregistre à chaque pas de la température brute les intégrales cumulées
  de `u`, de `T_int - T_ext` et de `T_ext` ;
- à la fermeture d'une fenêtre par une garde, un timeout ou l'absence de pente
  robuste, il retient le segment entre le premier et le dernier pas : `b` si la
  puissance moyenne est inférieure à `U_OFF_MAX`, `a` si elle dépasse `U_ON_MIN` ;
- une fenêtre soumise par la pente OLS n'est jamais réutilisée, et une
  réinitialisation externe (reprise, apprentissage désactivé) l'écarte ;
- un timeout de pente ne ferme pas le segment, qui se poursuit dans la
  fenêtre suivante jusqu'à une garde.

Un segment n'est retenu que si :

- tous les pas de la fenêtre vont dans le sens de la réponse (sinon le
  capteur est bruité à l'échelle du pas et la fenêtre reste du ressort de l'OLS),
- il dure au moins `AB_BALANCE_MIN_SEGMENT_MIN = 15` minutes,
- la puissance n'a pas changé pendant la collecte : celle-ci s'arrête au
  premier tick qui s'écarte de la puissance moyenne, afin que la chaleur que l'émetteur donne encore après une coupure ne soit pas attribuée à la puissance précédente,
- pour `b`, les gardes de gradient intérieur/extérieur et de marge extérieure
  de la fenêtre passive sont respectées.

Les deux extrémités sont des pas dans le même sens. Un capteur qui publie au
changement franchit alors le même seuil de quantification, et la variation
mesurée est exacte ; un capteur échantillonné périodiquement fournit des valeurs
à un demi-pas près. Le modèle d'incertitude retient un demi-pas par extrémité :

$$ \sigma_{rel} = \frac{q \sqrt{n / 6}}{|N|} $$

avec `q` le plus petit pas observé (borné à `AB_BALANCE_MIN_RESOLUTION_C = 0.05`,
`AB_BALANCE_DEFAULT_RESOLUTION_C = 0.1` tant qu'aucun pas n'a été vu), `n` le
nombre de segments et `N` le numérateur (`ΔT + b·D` pour `a`, `ΔT` pour `b`).

Les segments sont cumulés par paramètre (au plus `AB_BALANCE_POOL_MAX_SEGMENTS = 12`,
âgés d'au plus 24 h, vidés au changement de mode HVAC). Dès que
`σ_rel <= AB_BALANCE_MAX_REL_UNC = 0.25`, le pool est soumis à `ABEstimator.learn()`
comme une mesure unique, avec la pente, la puissance et l'écart
intérieur/extérieur équivalents (moyennes sur la durée cumulée) ; l'agrégation
médiane/MAD, la détection de dérive et le soft gate s'appliquent sans changement.
Le pool `a` attend que `b` dispose de `AB_A_SOFT_GATE_MIN_B` mesures. Le seuil
est plus strict que celui de la pente OLS (`t >= 2.5` accepte une erreur
relative jusqu'à 0,40).

### 3.6 Estimation du temps mort

`DeadTimeEstimator` implémente une FSM indépendante qui mesure le temps mort
après un démarrage de puissance (OFF -> ON). Ses canaux décrivent la
réponse physique de la pièce, pas le sens de la transition de puissance :

- `deadtime_heat` : temps mort avant une montée de température,
- `deadtime_cool` : temps mort avant une baisse de température.

Ainsi, OFF -> ON apprend `heat` en mode HEAT et `cool` en mode COOL ; l'autre
canal reste vide. Une coupure de puissance n'arme rien : ce qui suit un arrêt est lu par le modèle de réponse (3.7).

La détection suit la température intérieure filtrée, en régulation comme pendant le bootstrap et les impulsions de mesure : une mesure brute qui oscille d'un pas de capteur détecterait sinon une réponse dès l'échelon de puissance. Une détection en cours reprend après un redémarrage ponté (5.4) : son état, son début, son creux ou son pic, la tendance avant le démarrage, la dernière puissance et la dernière coupure de puissance sont persistés en temps mural, et son délai d'expiration continue de courir depuis le début sauvegardé. Après tout autre redémarrage, elle est abandonnée, et la durée minimale OFF doit être observée à nouveau dans la session en cours avant qu'une détection puisse être armée.

Une réponse est détectée dès que la température s'est écartée de `0.05 °C` de son creux (chauffe) ou de son pic (refroidissement) depuis la transition de puissance. Le temps mort court de la transition au dernier instant à moins de `0.01 °C` de ce creux ou de ce pic, suivi pendant l'attente : il ne dépend donc pas de la rétention de l'historique de température. L'attente abandonne après `DEADTIME_ACTIVE_TIMEOUT_S = 14400 s`. Une coupure de puissance interrompt une attente en cours. L'issue de la dernière attente de chaque réponse et l'âge de l'attente en cours sont publiés (`analysis.deadtime`).

La réponse à un démarrage de puissance est l'écart de la température par rapport à l'évolution qu'elle suivait avant le démarrage. Sans chauffe, la température d'une pièce reste stable ou baisse : le suivi du creux ci-dessus date alors la réponse. Une pièce qui se réchauffe déjà avec le chauffage éteint (occupants, soleil, pièce voisine) s'éloigne par elle-même du niveau de démarrage, et le suivi du creux daterait la réponse trop tôt (en COOL, il en va de même pour une pièce qui se refroidit déjà avant le début du refroidissement). Ainsi, à un démarrage actif (puissance activée), `deadtime_trend.prestart_trend()` ajuste une droite sur la température brute de la période OFF précédant le démarrage :

- fenêtre : les `DEADTIME_PRESTART_WINDOW_S = 1800 s` précédant le démarrage, commençant au plus tôt à la dernière coupure de puissance augmentée du retard de l'émetteur `θ + τ_e` du modèle de réponse du mode (l'émetteur agit encore sur la pièce avant ce délai), plus le temps mort après un démarrage sans modèle ;
- avec moins de `DEADTIME_PRESTART_MIN_SPAN_S = 900 s` ou moins de `DEADTIME_PRESTART_MIN_SAMPLES = 4` échantillons, aucune tendance n'est retirée ;
- une tendance dont la variation ajustée reste dans un pas de capteur (la plus petite variation observée dans la fenêtre, au moins `DEADTIME_PRESTART_STEP_FLOOR_C = 0.01 °C`), ou qui va à l'encontre de la réponse, n'est pas non plus retirée : la détection est le suivi du creux (ou du pic) ci-dessus, inchangé. C'est le cas habituel pendant le bootstrap, où la chauffe reprend parce que la pièce s'est refroidie ;
- une tendance dans le sens de la réponse est ajustée sur toute la fenêtre et sur sa moitié récente (au moins `DEADTIME_PRESTART_MIN_HALF_SAMPLES = 3` échantillons par moitié). La détection est rejetée si la tendance n'est pas une droite : un résidu rms supérieur à la moitié du seuil de détection (et supérieur à un pas de capteur), ou une pente qui, de la première moitié à la seconde, croît dans le sens de la réponse de plus du seuil de détection par demi-fenêtre. Une droite sous-estimerait alors la tendance au démarrage ;
- sinon, le détecteur suit la température moins la tendance extrapolée, avec la pente la plus forte des deux ajustements : en retirer trop ne fait que retarder la détection. Le creux, le seuil de `0.05 °C` et la rétrospection de `0.01 °C` s'appliquent à cette différence ;
- au moment de la détection, la mesure est rejetée si la tendance seule couvre au moins le seuil de détection depuis le démarrage : la réponse n'est alors pas séparable de la tendance.

Une mesure rejetée publie l'issue `rejected` et laisse les détections inchangées : le temps mort conserve sa valeur précédente.

Une mesure qui ferait baisser le temps mort publié est aussi ignorée (issue `ignored`, le temps mort garde sa valeur) lorsque la preuve est faible : la tendance avant le démarrage va nettement dans le sens de la réponse (variation ajustée d'au moins `DEADTIME_PRESTART_RISE_MIN_STEPS = 2` pas du capteur sur la fenêtre, même si elle a été retirée plutôt que rejetée), ou la fenêtre est trop courte pour évaluer une tendance. Une pièce qui se réchauffe avant le démarrage ne peut que faire paraître la réponse plus précoce : elle ne raccourcit donc jamais le temps mort. Une mesure égale ou plus longue que la valeur publiée suit les règles ci-dessus, de même que toute mesure avant la première valeur publiée.

La fiabilité devient vraie dès qu'au moins une mesure valide a été capturée sur le canal correspondant. Chaque canal garde ses 6 dernières détections ; la valeur publiée est leur médiane, de sorte qu'une détection aberrante isolée ne la déplace pas (avec une ou deux détections, la médiane vaut leur moyenne). Au redémarrage, la valeur publiée est recalculée à partir des détections restaurées.

### 3.7 Retard de l'émetteur et puissance délivrée

À l'échelle d'une fenêtre d'apprentissage, la pièce se comporte comme un intégrateur derrière un temps mort $\theta$ (sonde, transport, actionneur) et le reste du retard de l'émetteur $\tau_e$, du premier ordre (l'émetteur, l'air et la masse proche) : le modèle de réponse du mode (Modèle de réponse, ci-dessous). Après un échelon de puissance, la pente se stabilise progressivement ; une fenêtre comprise dans le régime transitoire sous-estime `a`, d'autant plus que le retard de l'émetteur $\theta + \tau_e$ est long ou que la sonde rapporte en retard. L'apprentissage de a/b lit le modèle publié de son mode (`ResponseModel.values`), et rien d'autre, pour trois choses.

**Échelons de puissance.** `PowerSteps` (`power_steps.py`) suit la puissance appliquée sur chaque intervalle de mise à jour : un épisode actif est une période de puissance après un échelon depuis le repos (il reste constant tant que la puissance varie d'au plus `RESPONSE_LAG_U_TOL = 0.05`), une coupure le termine. Une discontinuité de plus de 1 s entre deux mises à jour termine l'épisode au dernier instant observé, et la coupure de puissance est datée à la reprise. Les `RESPONSE_LAG_HISTORY = 7` dernières durées d'épisode sont conservées (leur médiane, dès que `RESPONSE_LAG_MIN_ESTIMATES = 3` sont connues, plafonne l'attente de `a`). Une phase de chauffe regroupe les épisodes actifs séparés par des coupures de puissance inférieures à `RESPONSE_LAG_PHASE_MIN_OFF_S = 600 s`.

**Puissance délivrée.** La puissance délivrée à la pièce est la commande retardée de $\theta$, puis filtrée par un premier ordre de $\tau_e$ (la répartition publiée). Sans modèle, la puissance délivrée est égale à la puissance appliquée. `a` est rapporté à la puissance délivrée moyenne de sa fenêtre ; la puissance délivrée résiduelle d'une fenêtre `b` entre dans `b` (3.4) ; les pools de bilan de `b` (3.5) gardent la puissance appliquée. La commande appliquée est conservée en points de changement sur les dernières `RECORD_SPAN_S` (30,5 h, au plus `RECORD_MAX_POINTS = 6000` points), les périodes non observées étant marquées. Lorsque le filtre suivait la puissance appliquée (pas encore de modèle, ou redémarrage sans son historique) et que le modèle du mode est publié, le filtre est reconstruit sur les commandes observées depuis la dernière période non observée, sa sortie valant la plus ancienne d'entre elles à son début : les premières fenêtres `b` après une coupure comptent la chaleur que l'émetteur donne encore, au lieu d'un filtre repartant de la puissance appliquée (0). Après une période non observée (coupure de garde, OFF, intervalle plafonné à un cycle), le filtre repart de la puissance appliquée. Pour une fenêtre active qui débute $t_0$ après l'échelon et dure $W$, la fraction délivrée moyenne vaut (`response_model.delivered_fraction`) :

$$ \eta = \frac{1}{W}\int_{t_0}^{t_0+W} \left(1 - e^{-(t-\theta)/\tau_e}\right)\mathbb{1}_{t>\theta}\,dt $$

**Attentes de stabilisation.** Une fenêtre débute un retard de l'émetteur $H = \theta + \tau_e$ après l'échelon de puissance (`a`) ou la coupure (`b`), quelle que soit la répartition (tant que la répartition est supposée, $H = S$). L'attente de `a` est plafonnée à la moitié de l'épisode actif médian (`AB_SETTLE_ACTIVE_CAP_FRAC`) : une attente plus longue dépasserait une phase de chauffe du bootstrap avec un émetteur lent. Le modèle de puissance délivrée corrige le reste du transitoire : la montée dans `a`, la chaleur résiduelle de l'émetteur après la coupure dans `b`. La même règle vaut en régulation, au bootstrap et au démarrage direct. Sans modèle, il n'y a pas d'attente.

**Modèle établi.** Le modèle de puissance délivrée de `a` est établi dès que le modèle du mode est publié, ou après `RESPONSE_LAG_RESOLVE_EPISODES = 4` phases de chauffe sans lui (la puissance appliquée est alors utilisée) ; jusque-là, les mesures de `a` sont collectées sans publication. Pendant l'étape d'apprentissage, aucune fenêtre ne s'ouvre avant le modèle : sa première publication ne trouve donc aucune collecte ; lorsque le modèle varie ensuite de plus de `RESPONSE_LAG_MODEL_CHANGE_REL = 0.5` de son retard de l'émetteur (sur $S$ ou sur $\theta$) avant la première publication de `a`, les mesures collectées sont recalculées avec la nouvelle puissance délivrée. Seules les fenêtres admises par l'attente de stabilisation sont recalculées ; les autres sont écartées, puisque leur correction dépend de la forme de la réponse. Sur la même variation (première publication comprise, pas la première mise à jour après un chargement), les mesures de `b` du mode recalculent la puissance délivrée sur leur fenêtre à partir de l'historique des commandes avec le nouveau modèle, puis leur valeur (3.4) ; une fenêtre que l'historique ne couvre pas (avant lui, à moins de `RECORD_PRE_S` = 6 h de son début tronqué, ou à cheval sur une période non observée) garde sa puissance. Sans modèle, aucune fenêtre de l'étape d'apprentissage ne s'ouvre : l'étape attend le modèle (`learning.bootstrap_status` vaut `step1 - waiting response model`).

Un redémarrage ponté (5.4) reprend la période passive ou l'épisode actif en cours lors de la sauvegarde. Le contexte est persisté en temps mural (dernier instant observé, puis début de la période passive avec la puissance délivrée et les températures à la coupure, ou début, puissance et constance de l'épisode) et reconverti en horloge monotone au chargement. Le chauffage a conservé la puissance engagée pendant l'arrêt, et la première mise à jour après le redémarrage couvre l'arrêt avec cette puissance : une période passive se poursuit, et l'arrêt compte comme passif ; un épisode se poursuit, et la première observation le prolonge ou le termine comme toute autre. Après tout autre redémarrage, la période passive est abandonnée, un épisode est compté comme terminé, et la période passive qui suit est marquée comme non observée depuis sa coupure (3.4 ; sauvegardé sous `cut_lost` dans le contexte de redémarrage tant qu'elle dure). Les épisodes sont sauvegardés sous `lw_state.power_steps`, et l'historique des commandes sous `lw_state.power_steps.commands` (origine en temps mural, décalages en secondes) : un redémarrage ponté le reprend, le chauffage ayant conservé sa commande pendant l'arrêt, et un modèle publié ensuite reconstruit le filtre dessus ; après tout autre redémarrage, l'historique et le filtre repartent de la première observation.

#### Événements de mesure et valeurs de départ

Un détecteur unique (`measure_event.py`, `MeasureEventDetector`, détenu par la fenêtre
d'apprentissage) surveille la puissance appliquée à l'émetteur et la température de la pièce, en
chauffage et en refroidissement. Un événement est un repos, une phase de puissance supérieure à
1 % et une coupure, puis la recherche du pic de température. Les chauffes séparées de moins de
`EVENT_PHASE_MIN_OFF_S` (10 minutes) appartiennent à la même phase, sauf l'étape de chauffe
d'une impulsion, qui ouvre toujours sa propre phase ; aucune coupure n'est vue tant que
l'impulsion qui mène la phase est dans son étape de chauffe (un trou sans puissance délivrée,
le chauffage indisponible, appartient à la phase : une impulsion, un événement). Un repos plus court que
`EVENT_MIN_REST_S = 1800 s` avant la phase marque l'événement comme tel (les événements de la
régulation ne sont alors pas lus). Une référence, la droite des moindres carrés des échantillons
de température sur la fin du repos (au plus `EVENT_BASELINE_SPAN_S = 3600 s`, au moins 4
échantillons), tient lieu de trajectoire passive. La recherche du pic (`peak_search.py`) regroupe
les échantillons en tranches consécutives de `EVENT_PEAK_BIN_S = 300 s` à partir de la coupure ;
la première tranche à la moyenne strictement la plus élevée (la plus basse en refroidissement) est
le pic, confirmé lorsqu'une tranche fermée se trouve au moins `EVENT_PEAK_CONFIRM_S = 1800 s`
après elle ; la recherche est abandonnée lorsque la chauffe reprend alors que la meilleure tranche
est la dernière à contenir des échantillons, ou après `EVENT_PEAK_MAX_S = 4 h`. Chaque événement
porte la source qui commandait au début de sa phase : impulsion de mesure, hystérésis du
bootstrap, impulsion d'une calibration ou régulation. Une impulsion n'est la source que pendant
son étape de chauffe : la puissance vue pendant son repos (la fin de la commande qui la précède)
relève de la régulation. Le lecteur ci-dessous lit ceux du bootstrap
et des impulsions ; le lecteur du modèle de réponse les lit tous (3.7, Modèle de réponse). La
phase de chauffe en cours, ou le repos qui la précède, est sauvegardée (`lw_state.event_restart`),
reprise après un redémarrage ponté et abandonnée sinon.

Jusqu'à ce que des valeurs soient retenues, pendant la phase d'apprentissage, une calibration ou une lecture, un
enregistrement borné (`MeasureRecord`) conserve la puissance appliquée, la température de la pièce
et la température extérieure sous forme de points de changement : 6000 points au plus par canal et
environ 30,5 heures. Pour un contacteur, le canal de puissance contient les vrais fronts de marche et
d'arrêt de chaque cycle que l'ordonnanceur a appliqué (d'après les accusés de commande appliquée) ;
pour une vanne, ou un ordonnanceur sans accusés, il contient la fraction de cycle. L'enregistrement
est sauvegardé.

Un événement fermé du bootstrap ou d'une impulsion de mesure ouvre une lecture (`event_reading.py`). Sa fenêtre commence
1800 s avant l'échelon de chauffe et se termine d'abord à la fermeture de l'événement : elle contient
donc les échantillons qu'attendait la confirmation du pic. Un ajustement (`event_fit.py`) explique
ensuite la température enregistrée avec toute la chaîne : l'émetteur donne à la pièce la puissance
appliquée retardée d'un temps mort $D$ et filtrée par le reste du retard de l'émetteur $\tau$, du premier ordre, et la pièce
suit $dT/dt = a\,q - b\,(T - T_{out})$. Il trouve $D$, $\tau$ et $b$ par recherche et $a$ par
moindres carrés ; le retard de l'émetteur de la lecture vaut $D + \tau$. L'ajustement s'exécute en
arrière-plan, hors de la régulation : c'est l'un des travaux de la boucle d'arrière-plan unique qui
exécute aussi l'historique de la pièce (son balayage solaire quotidien), le modèle de pièce et les ajustements de lecture, un travail à la fois, et
le calcul suivant en applique le résultat. Après chaque ajustement, la fenêtre est prolongée à six
retards de l'émetteur du résultat, au plus 8 ajustements, et la lecture est complète lorsque la fenêtre en couvre 90 %.
numpy et scipy sont chargés au premier ajustement.

Deux lectures complètes du même mode concordent lorsque leur `a` et leur retard de l'émetteur diffèrent
chacun d'au plus 20 % du plus grand. Les moyennes de deux lectures concordantes sont retenues pour leur
mode, sauvegardées, et effacées par une réinitialisation de l'apprentissage. Les valeurs retenues sont par
mode, comme le canal `a` de l'estimateur : une période dans l'autre mode démarre sans valeurs retenues et
fait ses propres lectures et impulsions. Un arrêt du thermostat, un changement de mode ou le début d'une
calibration termine les lectures en cours.

**Valeurs de départ.** Le `a` retenu de chaque mode est donné une seule fois à l'apprentissage de `a` et
`b` comme valeur de départ, et le `b` retenu (propriété de la pièce, partagé par les modes) avec la
première transmission seulement : avec le démarrage direct à la rétention, avec le démarrage par amorçage
à la fin du bootstrap. Elles tiennent lieu des valeurs propres de l'apprentissage et n'écrivent aucun
historique de mesures : `a` cesse de tenir lieu à la première publication de `a` par l'apprentissage
lui-même, et `b` lorsque la constante de temps de la pièce propre à l'apprentissage devient fiable. Un changement de
mode HVAC met de côté le `a` en place avec son canal et le restitue avec lui. Les valeurs de la première
transmission rapportent 5 mesures de crédit de montée en charge du feedforward (4.2) par valeur donnée,
conservé lorsqu'elle est relâchée ; une transmission ultérieure de l'autre mode n'en rapporte aucune.
Avec le démarrage par amorçage, le retard de l'émetteur des lectures est publié avec les valeurs ; il ne
fixe pas l'horizon de l'anticipation.

**Démarrage direct.** Le PI commande dès le premier calcul, sur les gains de repli. Des
impulsions de mesure par mode (`measure_pulse.py`) remplacent la commande du PI
pour une courte séquence, tant que l'étape d'apprentissage dure et que les lectures n'ont retenu aucune
valeur dans le mode ou que son modèle de réponse n'est pas publié : `PULSE_MAX_COUNT = 3` d'abord, puis, sous la même condition, une par
`PULSE_EXTRA_GAP_S = 20 h` après la fin de la précédente et, lorsque la position du domicile est connue, dans
la fenêtre calme sans l'historique (`LearningStart._start_allowed`). Une demande de l'utilisateur
(`MeasurePulse.force`, depuis `LearningStart._request_pulse`) démarre une impulsion dès que la pièce est entre
`CALIBRATION_START_OVER_C` au-delà de la consigne et `PULSE_START_UNDER_C` du côté de la demande, sans écart, et
s'éteint au changement de mode ou à la fin de l'étape d'apprentissage ; l'impulsion compte. Aucune impulsion de l'étape
d'apprentissage ne démarre pendant `PULSE_RESTART_WAIT_S = 10 min` après le premier calcul qui suit le chargement d'un
état sauvegardé (`LearningStart._restart_waiting` ; un démarrage à blanc n'attend pas, les impulsions d'une calibration
non plus). Une impulsion démarre lorsque la pièce est à la consigne ou au plus
`PULSE_START_UNDER_C = 0,3 °C` du côté de la demande, que la commande précédente est inférieure à
`PULSE_START_MAX_COMMAND = 0,8` et que `PULSE_MIN_GAP_S = 6 h` se sont écoulées depuis l'impulsion
précédente. Elle se repose (au plus `PULSE_REST_MAX_S = 45 min`, ou jusqu'à ce que la pièce soit à
`PULSE_REST_UNDER_C = 0,5 °C` du côté de la demande), chauffe à pleine puissance jusqu'à ce que
l'estimateur de temps mort ait détecté la réponse, qu'elle se détache de trois pas de la sonde et que la
pièce soit revenue à moins de `PULSE_HEAT_BACK_C = 0,1 °C` du côté de la demande de la consigne, cette
dernière condition seulement tant que l'étape a duré moins de `PULSE_HEAT_EXTEND_MAX_S = 30 min` (au plus
`PULSE_HEAT_MAX_S = 2 h`, ou dès que la pièce est à `PULSE_HEAT_OVER_C = 0,3 °C` de l'autre côté), puis
s'arrête jusqu'à la fermeture de l'événement de mesure de l'impulsion : coupure vue et recherche de pic terminée (au plus `PULSE_STOP_MAX_S = 4 h` ; le PI reprend la
main lorsque la pièce est à `PULSE_TAKEOVER_C = 0,5 °C` du côté de la demande et plus basse d'un pas de la
sonde qu'au début de l'arrêt, et dans tous les cas à `PULSE_TAKEOVER_CAP_C = 0,8 °C`). Une impulsion interrompue
par un redémarrage, un arrêt, un changement de consigne ou de mode n'est pas reprise ; elle compte une fois qu'elle a
chauffé. Une impulsion qui se termine avant son étape de chauffe ne compte pas (`MeasurePulse._uncount`) : ni dans
`count` ni dans le compte de son mode (`PULSE_MAX_COUNT`, `learning.start.pulses_done`), et `_last_end_s` n'est pas
mis à jour, donc aucun écart ne la suit (règle d'une impulsion de calibration terminée avant sa chauffe). Outre
l'interruption du repos, une impulsion de l'étape d'apprentissage dont le repos se termine (limite de temps) alors que
la pièce est à au moins `PULSE_HEAT_OVER_C` de l'autre côté de la consigne se termine tout de suite, sans chauffer
(`end_reason` `room over the setpoint`) ; le repos d'une impulsion de calibration se prolonge au contraire tant que la
pièce est aussi loin au-delà de la consigne. La pièce à `PULSE_HEAT_OVER_C` au-delà de la consigne termine une étape à
pleine puissance aussi pendant que la chaleur est indisponible. L'état sauvegardé garde le compte sans l'impulsion en repos. Les lectures des événements que provoquent les impulsions donnent les valeurs retenues. Tant que
l'apprentissage n'a pas publié son propre modèle, elles en tiennent lieu : `pre_model_gains` donne les
gains à partir du `a` retenu et du temps mort actif après un démarrage (4.1 ; la règle IMC/SIMC d'une pièce lente, aucun gain
au-dessus de sa valeur de repli), le retard de l'émetteur retenu est l'horizon de l'anticipation (source
`measurement pulses`). Le terme intégral repart de zéro au calcul où l'étape d'apprentissage se termine.

**Calibration.** Sur demande (`force_smartpi_calibration`), une fois le premier modèle publié, une
calibration (`calibration.py`) lance des impulsions de mesure quel que soit le démarrage, avec son propre
compte (`PULSE_MAX_COUNT = 3` impulsions au plus) ; elles ne comptent pas pour l'étape d'apprentissage.
`Calibration.request` répond à chaque demande sans lever d'erreur et publie la réponse (`last_request`) :
refusée pendant l'étape d'apprentissage, avec l'apprentissage en pause, avec le thermostat éteint par
l'utilisateur (le dernier calcul a vu le mode HVAC OFF sans la raison fenêtre) ; ignorée pendant une
calibration en cours ; une fenêtre, une coupure de garde ou un délestage diffèrent seulement les impulsions.
Une demande n'a pas d'intervalle minimum depuis la dernière calibration (`Calibration.too_soon`,
`CALIBRATION_MIN_INTERVAL_S = 24 h`, est une condition de la seule calibration automatique).
Les impulsions d'une calibration ont leurs propres limites, calculées à chaque calcul par `pulse_limits` à
partir du modèle de réponse du mode (`Le` = $\theta + \tau_e/2$ le temps mort effectif, `S` = $\theta + \tau_e$
le retard de l'émetteur, tous deux 0 sans modèle), de l'horizon d'anticipation en usage `H` et de la vitesse de baisse `s` (moindres carrés sur les dernières
`CALIBRATION_FALL_WINDOW_S = 900 s` de la température brute, du côté de la demande, au moins 0) ; les
limites statiques sont figées au début de l'impulsion :

| Étape | Impulsion d'une calibration |
|---|---|
| démarrage | demande dans [-`CALIBRATION_START_OVER_C` = -0,2 °C, `PULSE_START_UNDER_C` = 0,3 °C], commande précédente < 0,8, `clamp(2 H, 1 h, 6 h)` après la fin de l'impulsion précédente |
| repos | se termine à `min(S + CALIBRATION_REST_EXTRA_S, 4 h)` (`CALIBRATION_REST_EXTRA_S` = 900 s de fenêtre libre + 300 s), ou quand `demande + s Le >= PULSE_REST_UNDER_C` = 0,5 °C |
| chauffe | montée vue et (`demande <= PULSE_HEAT_BACK_C` = 0,1 °C ou étape >= `PULSE_HEAT_EXTEND_MAX_S` = 30 min), 0,3 °C au-dessus, ou `clamp(2 (Le + H), 2 h, 4 h)` |
| arrêt | événement fermé ; reprise à `demande >= 0,5 °C` une fois la pièce plus basse d'un pas du capteur qu'au début de l'arrêt, ou à `demande >= CALIBRATION_DEPTH_CAP_C` = 0,8 °C ; 4 h |

Les impulsions de l'étape d'apprentissage gardent les constantes de `measure_pulse.py`. Une impulsion est
appliquée comme une commande tout-ou-rien : engagée aussitôt, puis l'estimateur de temps mort est alimenté
avec la puissance engagée, une fois par calcul ; ses mesures rejoignent la médiane des temps morts après un démarrage comme
toute autre. La phase est `Calibration` tant qu'une impulsion de la calibration commande la sortie ; entre
deux impulsions, la régulation fonctionne en phase stable. Les événements des impulsions de calibration
(source `calibration`) sont lus comme les autres mais forment un ensemble à part, comparés entre eux
seulement : deux lectures concordantes (`a` et retard de l'émetteur à 20 % près) donnent la lecture de la calibration. Les mêmes événements alimentent aussi le modèle de réponse, qui juge la calibration (ci-dessous).
`EventReader.start_calibration(now)` garde les lectures complètes des calibrations précédentes restées sans partenaire
(au plus `CALIBRATION_CARRY_READINGS` = 2 par mode, terminées depuis moins de `CALIBRATION_CARRY_S` = 7 jours, `at_wall`
sauvegardé avec elles ; une lecture sauvegardée sans lui n'est pas gardée), si bien qu'une lecture de la nouvelle
calibration peut concorder avec l'une d'elles ; un mode dont la dernière calibration a concordé repart vide. La lecture
concordante contient (`a`, `b`, retard de l'émetteur, et si les deux `b` concordent à 20 % près). À la fin sur cette lecture,
`LearningStart._correct` compare `a` et `b` aux valeurs en vigueur dans le mode de la calibration
(`|a|`, `b` ; l'horizon d'anticipation en usage est publié à côté du retard de l'émetteur de la lecture) et retient comme
candidats ceux pour lesquels `|lecture - en vigueur| > CALIBRATION_CORRECT_REL * lecture` (0,30). Ceci vaut pour toute fin hors annulation, lorsque deux lectures de la vitesse de chauffe concordent :

- `a` : les deux lectures d'une calibration partagent les conditions d'une même journée, si bien que la
  lecture ne prime jamais seule sur les mesures propres de l'apprentissage et que rien n'est effacé
  (`heating_rate_decision`, publiée en `live.calibration.heating_rate_decision`). Sans aucune mesure propre de
  `a` (historique et candidats de dérive vides), `ABEstimator.correct_a` pose la lecture comme valeur de départ
  (`StartingValues.correct`), libérée à la première publication propre de `a`. Avec des mesures propres, la
  lecture doit être confirmée par au moins `CALIBRATION_OWN_RECENT` (3) d'entre elles dans le seuil de la
  lecture, lues parmi les 3 dernières mesures acceptées et les candidats de dérive (`confirming_measures`) ;
  non confirmée, rien ne change. Confirmée avant la première publication propre, la lecture est posée comme
  ci-dessus et les mesures collectées sont conservées. Confirmée après, `ABEstimator.confirm_a` fait entrer
  les candidats de dérive qui confirment dans l'historique (sans observation), republie `a` depuis
  l'historique (médiane pondérée) et met le canal de dérive en `RECENTERING`, sa porte sur la médiane des
  mesures qui confirment, jusqu'à ce que les mesures proches de la lecture tiennent la médiane de
  l'historique (`AB_HISTORY_SIZE // 2 + 1` d'entre elles) ; une mesure que cette porte rejette met fin au
  recentrage comme pour toute dérive. Aucune valeur n'est imposée : `a` bouge à mesure qu'arrivent les mesures
  du nouveau niveau ;
- `b` : lu et publié seulement (`CALIBRATION_CORRECT_B = False` : le `b` lu sur une impulsion est biaisé
  dans une pièce à murs épais). Avec l'interrupteur activé et les deux `b` concordants,
  `ABEstimator.correct_b` vide le canal de `b` (mesures, historique publié, compteur, dérive, `own_b`) et pose
  la lecture, libérée quand la constante de temps de la pièce propre est de nouveau fiable ; les mesures de `a` sont
  rejouées avec elle.

Le retard de l'émetteur est corrigé par le modèle de réponse lui-même, quel que soit le démarrage : les
événements concordants de la calibration remplacent son historique selon la même règle des 30 % (Modèle de
réponse, ci-dessous), et l'horizon, la bande proche et l'apprentissage de a/b le suivent.

Une correction verrouille le crédit du feed-forward au compte de la rampe d'avant
(`StartingValues.latch`) et note le gain appris `b / a` d'avant dans le transfert de pas
(`LearnedStepTransfer.note`) : au feed-forward suivant, le saut de la puissance de maintien apprise,
évalué à la même consigne, la même température extérieure et la même montée en charge, est reporté dans
l'intégrale. Un changement de `Kp` qui suit une correction n'est pas reporté
dans l'intégrale : le terme proportionnel agit sur l'erreur comme d'habitude, et un changement de `Ki` ne fait que
remettre l'intégrale à l'échelle (`SmartPIController.transfer_gains`). Un démarrage par bootstrap dont `b` est posé par une correction ne revient pas à son étape
d'apprentissage. Le détecteur d'événements et les échelons de puissance observent les impulsions comme
toute phase de chauffe. La calibration mesure d'abord le modèle de réponse : l'apprentissage de `a` et `b` en lit le temps mort et le premier ordre de l'émetteur. `LearningStart._follow_calibration` lit à chaque calcul si deux événements de la calibration se confirment dans le modèle de réponse (`ResponseModel.calibration_confirmed` : deux événements de la calibration qui peuvent se confirmer et concordent sur $S$ à 20 % près), combien d'événements le modèle a pris (`calibration_responses`) et si les lectures de la vitesse de chauffe concordent (`agree` lorsqu'une lecture concordante de la calibration existe, `disagree` avec deux lectures complètes ou plus, reprises comprises, qui ne concordent pas, `not read` avec moins), et les publie (`Calibration.progress`). `Calibration.check` termine la calibration avec `response confirmed` lorsque la réponse est confirmée et que les lectures de ses impulsions sont terminées (aucune lecture n'attend sa fenêtre ou son ajustement) ; aucune impulsion ne démarre une fois la réponse confirmée (`calibration_pulses_left`), et une impulsion au repos rend la main aussitôt. Sinon elle se termine avec `pulses done` lorsque ses impulsions sont faites et leurs lectures terminées, avec `time limit` `CALIBRATION_MAX_S = 48 h` après son premier calcul, ou avec `cancelled` ; ses lectures en cours se terminent alors. Le résultat `readings agree` n'est gardé que comme résultat d'une calibration sauvegardée par une version antérieure. Lorsque cette fin arrive pendant une impulsion de la calibration, l'impulsion se termine d'abord : au
repos elle rend la main aussitôt, dans son étape de chauffe elle passe à son étape d'arrêt
(`MeasurePulse.stop_heating`, raison `calibration ended`), dans son étape d'arrêt elle continue ; la
calibration se termine au calcul où l'impulsion se termine, avant que le PI calcule, et les corrections
s'appliquent à ce calcul. La fin est aussi vérifiée sur un calcul coupé par la garde
(`LearningStart.follow_calibration`). Pendant une calibration (de la demande à la fin), `ABEstimator.learn`
ne prend aucune mesure de `a` : une fenêtre avec `u > U_ON_MIN` est écartée (`skip: calibration in
progress`) ; les fenêtres de `b`, le temps mort, les événements de mesure et les échelons de puissance continuent.
Après chaque impulsion de calibration (`LearningStart.recovering`), l'intégrale est figée (`I:HOLD`, source
`calibration_recovery`) jusqu'à ce que la pièce atteigne la consigne ; les impulsions de l'étape
d'apprentissage ne la figent pas. Un arrêt du thermostat ou un blocage de l'apprentissage par une entité
(`LearningStart.interrupt`, `LearningStart.block` avec `cancel` faux) termine l'impulsion en cours et les lectures en
cours, et la calibration continue avec son impulsion suivante ; une impulsion de calibration coupée après son étape de
chauffe (`MeasurePulse.interrupt` renvoie vrai) et chaque lecture de calibration terminée (`EventReader.interrupt`/`block`
renvoient leur nombre) sont retirées de son compte (`Calibration.give_back`). Un changement de
mode HVAC, un retour de l'étape d'apprentissage, une réinitialisation ou une mise en pause de
l'apprentissage par le service l'annule (`cancelled`) et termine aussitôt son impulsion. La demande, les impulsions faites, le mode, le début, la dernière
demande, les valeurs en vigueur et les corrections sont sauvegardés (`calibration`) ; les
valeurs de départ corrigées sont sauvegardées avec `corrected` dans `starting_values` et se chargent même
sans valeurs transmises.

**Moment des impulsions, calibration automatique, rapport.**
`pulse_timing.quiet_window(wall, position, log, lag_s, require_history)` (pure) est vraie lorsque : il fait nuit à la
position du domicile de `wall` à `wall + D` (`quiet_periods/solar.py`, `is_dark(position, wall, until)`, les blocs
d'une nuit polaire enchaînés ; $D$ ci-dessous), pour que l'événement de l'impulsion ne soit pas coupé au lever du
soleil et lu de jour (`ModelReader`) ; la consigne et le mode HVAC n'ont pas changé depuis
`QUIET_STABLE_S = 1 h` (`SetpointLog.last_change`, le début de l'observation s'il n'y a aucun changement) ; et, lorsque
le journal couvre au moins `QUIET_DAYS = 2` jours (`wall - since`), pour $d = 1, 2$ aucun changement n'a lieu dans
$[t - 24d\,\mathrm{h},\ t - 24d\,\mathrm{h} + D]$ avec $D = \mathrm{clamp}(6S, 3\,\mathrm{h}, 6\,\mathrm{h})$
(`pulse_window_s`, $S$ l'horizon d'anticipation du mode, 3 h s'il est inconnu) ; sans cette couverture le contrôle est
ignoré, ou la fenêtre est refusée avec `require_history`. `SetpointLog` garde les instants (temps mural) des changements
de consigne et de mode des `LOG_KEEP_S = 72 h` dernières heures, au plus `LOG_MAX = 256`, et le début de l'observation ;
il est alimenté à chaque calcul (`LearningStart.begin`), un écart de plus de `LOG_GAP_S = 1 h` entre deux calculs compte
comme un changement, et il est sauvegardé sous `setpoint_log` (un état sauvegardé sans lui démarre un nouveau journal).
`LearningStart._start_allowed` donne à `MeasurePulse.update(start_allowed=...)` son booléen à partir de
`start_obstacle(wall, position, setpoints, cuts, lag_s, quiet)` (pure), la décision unique des impulsions de
calibration et de la demande d'une calibration automatique (`_auto_calibrate`) : elle renvoie la première condition en échec en mots simples, None
lorsque l'impulsion peut démarrer. Avec `quiet` (calibration automatique), elle vérifie d'abord la fenêtre avec l'historique de deux jours
(`quiet_obstacle` : `quiet night` (`REASON_NIGHT`) sans `model_reading.position` valide (astral importable ;
sans lui les impulsions ne démarrent jamais), sans observation ou lorsqu'il ne fait pas nuit sur $D$ ; `steady setpoint`
(`REASON_STEADY`) ; `setpoint history` (`REASON_HISTORY`)) ; puis, pour toute calibration, `heating cut expected`
(`REASON_CUT`) tant que `cut_expected(wall, cuts, lag_s)` (pure) est vraie : pour $d = 1, 2$ et les heures
$[t - 24d\,\mathrm{h},\ t - 24d\,\mathrm{h} + D]$, chaque période de `CutLog` est tronquée à ces heures (une période encore ouverte
se termine à $t$), et le jour retient l'impulsion lorsque sa plus longue période tronquée dépasse
`CUT_LONGEST_MAX_S = CALIBRATION_HEAT_MIN_S / 4` (30 min : une coupure au début de l'étape de chauffe en laisse les trois quarts
de la plus courte) ou que le total tronqué dépasse `CUT_SHARE_MAX = 0.25` de $D$. Les coupures brèves et répétées (un verrouillage de quelques minutes
plusieurs fois par heure) restent sous les deux limites. D'un jour dont les heures commencent avant `CutLog.since`, seule la partie
après `since` compte : une coupure au-delà des limites y retient l'impulsion, les heures avant `since` sont sans historique. `CutLog` garde les périodes `[start, end]` (temps mural, `end` nul
tant qu'elle dure) où l'entité de chauffage indisponible était à on, sur `LOG_KEEP_S`, au plus `CUT_LOG_MAX = 1024`
(72 h d'une coupure toutes les cinq minutes y tiennent), l'instant de sa dernière observation (`seen`) et le début de sa couverture
(`since`). Il est alimenté à chaque calcul par `LearningBlock.read` lorsque l'entité est configurée (aussi à l'arrêt ou pendant une coupure de garde). Une période encore ouverte
lorsque deux observations sont distantes de plus de `LOG_GAP_S` (Home Assistant arrêté) se termine à `seen`. `since` est la première observation ;
il avance à `wall - LOG_KEEP_S` quand le journal est élagué et au-delà des périodes écartées par la borne de taille, pour que des heures que le
journal ne tient plus ne soient jamais lues comme des heures sans coupure. Il est sauvegardé sous `heating_cut_log` (`cuts`, `seen`, `since`, aussi sans coupure une fois observé ; un état
sauvegardé sans `since` compte comme couvert) ; sans l'entité il reste vide et rien n'est sauvegardé. Les `PULSE_MAX_COUNT` premières impulsions de l'étape
d'apprentissage n'ont aucune règle, pas plus que l'impulsion demandée par l'utilisateur ; les suivantes attendent la fenêtre calme lorsque la position est
connue, jamais une coupure attendue (une coupure dans une impulsion la laisse un seul événement). Rien
d'autre de la logique des impulsions ne change.

`LearningStart.waiting_reason` (non sauvegardé, publié sous `calibration.waiting_reason`, `null` sans calibration en cours) est posé à chaque calcul par
`_wait_reason` : `null` tant qu'une impulsion de calibration se déroule, puis `learning blocked` tant que l'apprentissage est bloqué, sinon
l'obstacle trouvé par `_start_allowed` (les valeurs de `start_obstacle` ci-dessus), sinon `pulse start conditions` (les règles de départ de l'impulsion
elle-même : fenêtre d'écart, commande précédente, délai après l'impulsion précédente). Il est repris par `take_report` dans le rapport de fin et remis à zéro là.

`LearningStart._auto_calibrate` (règles dans `auto_calibration.py`) s'exécute à chaque calcul en HEAT ou COOL. `AutoCalibration.observe` enregistre, par mode, l'instant (temps mural) où le modèle de réponse du mode a été vu repris pour la première fois (source `previous version`, `ResponseModel.carried` : `seen`) ou, hors de l'étape d'apprentissage, sinon non confirmé (`ResponseModel.confirmed` : deux événements se confirment mutuellement et aucune amorce ne subsiste, la répartition de $\theta$ n'étant pas exigée : `unconfirmed`), et les oublie tous deux dès que le mode est confirmé. Il demande une calibration (`request_calibration(automatic=True)`, les refus du service) lorsque `due` (un mode repris vu depuis `AUTO_CALIBRATION_WAIT_S = 3 jours`, tout autre mode non confirmé tout de suite ; moins de `AUTO_CALIBRATION_ATTEMPTS = 3` tentatives dans le mode, la dernière il y a au moins `AUTO_CALIBRATION_RETRY_S = 20 h`), que l'étape d'apprentissage est terminée, que l'apprentissage n'est pas bloqué, que le thermostat est allumé, qu'aucune calibration n'est en cours, que la dernière calibration non annulée s'est terminée il y a plus de `CALIBRATION_MIN_INTERVAL_S`, que la position du domicile est connue, que la fenêtre calme avec `require_history` est vraie et qu'aucune coupure n'est attendue ; une tentative compte quand la demande démarre. L'état est sauvegardé sous `auto_calibration` (`seen`, `unconfirmed`, `attempts`, `last`, `staged` par mode). `AutoCalibration.staged` est l'horloge de l'étape d'apprentissage du mode sans valeurs conservées par les lectures (`observe_stage`, `LearningStart.stage_overdue`). `automatic_status` en est publié à partir de l'état : `not needed` pour un mode ni `seen` ni `unconfirmed`, puis `in progress`, `attempts used`, `home position unknown`, `waiting: quiet night (response not confirmed)` pour un mode non confirmé, `waiting: 3 days after the update` ou `waiting: quiet night` pour un mode repris. Lorsque la calibration est due et que seule la fenêtre calme (ou une coupure attendue) la retient, `AutoCalibration.note_wait(wall, mode, waiting, obstacle)` ajoute à `waited` le temps écoulé depuis le calcul précédent dans ce cas (au plus `NOTICE_GAP_S = 1 h`) ; toute autre retenue remet à zéro le décompte de cette attente. Il garde dans `refused` le dernier obstacle d'une fenêtre sombre autre que `quiet night`. Après `AUTO_CALIBRATION_NOTICE_S = 3 jours`, l'avis `heating cut expected` (`NOTICE_HEATING_CUT`) est donné une fois lorsque la dernière fenêtre sombre a été refusée pour la coupure (une demande de l'utilisateur l'attend aussi : l'avis le dit et n'en conseille pas), sinon `no quiet night` ; une attente donne l'un des deux. L'avis `home position unknown` est donné tout de suite lorsque la calibration est due sans position (`note_no_position`) ; `noticed` garde l'avis donné. Tous sont sauvegardés dans `auto_calibration` (`waited`, `noticed`, `refused`) et oubliés quand une calibration automatique démarre ou que le mode est confirmé. `LearningStart.take_notice` le donne une fois à `calibration_report.schedule_report`, qui l'affiche dans la notification de calibration du thermostat (`async_notify_waiting`, textes `issues.calibration_notice_no_night`, `calibration_notice_heating_cut` et `calibration_notice_no_position`), sans événement sur le bus.

Chaque calibration enregistre les interruptions de ses impulsions (`MeasurePulse.interrupted` repris par `LearningStart._note_interruptions` ; raisons `setpoint change`, `thermostat stopped`, `mode change`, `learning paused`, `disturbance`, `water temperature missing`), sauvegardées avec la calibration et son indicateur `automatic`. `Calibration.finish` laisse un rapport (`take_report`, une seule fois ; une réinitialisation de l'apprentissage n'en laisse pas) : `result`, `automatic`, `mode`, `interruptions`, `pulses`, `response_confirmed`, `responses`, `heating_rate` ; `LearningStart.take_report` ajoute `waiting_reason`, `outcomes` (le résultat de chaque événement de la calibration dans le modèle de réponse, en mots simples), `retry` (la réponse n'est pas confirmée, la position du domicile est connue et le mode a encore des tentatives automatiques), `room_past_setpoint` (sur la plupart des calculs où la calibration attendait, seules les règles de départ de l'impulsion la retenaient et la pièce était à plus de `CALIBRATION_START_OVER_C` au-delà de la consigne, coupures de chauffe au-dessus de la consigne comprises ; compté depuis la demande ou le dernier redémarrage) et `duration_s` (la durée de la fenêtre d'impulsions, pour le conseil). Le gestionnaire appelle `calibration_report.schedule_report` après son calcul ; une tâche émet l'événement `calibration_ended` (champs `result`, `automatic`, `interruptions`, `pulses`, `response_confirmed`, `responses`, `heating_rate`, `outcomes`, `retry`) et, pour la notification `vtherm_smartpi_calibration_<unique id>` (textes des traductions `issues`), la supprime lorsque la réponse est confirmée (impulsions interrompues ou non) et la crée ou la remplace lorsque la réponse n'est pas confirmée et que l'utilisateur peut agir : la calibration a été demandée, ou elle était automatique et `retry` est faux (tentatives épuisées, ou position du domicile inconnue). Son texte donne le résultat, les impulsions, les réponses mesurées et la cause (moins de deux, ou pas de concordance ; une coupure du chauffage attendue lorsque `waiting_reason` valait `heating cut expected` et qu'aucune impulsion n'a eu lieu ; la pièce au-delà de la consigne lorsque `room_past_setpoint` est vrai et qu'aucune impulsion n'a eu lieu ; avec moins de deux réponses, les causes des `outcomes` qui n'ont pas alimenté le modèle, comptées ; omise pour une calibration annulée), la lecture de la vitesse de chauffe (omise pour une calibration annulée), les interruptions, ce que cela change pour la régulation et l'action (rien lorsque `retry`, une demande qui attend pour la même raison après une coupure du chauffage, sinon une demande plus tard) ; le conseil sur la consigne n'est ajouté que lorsqu'un `setpoint change` a interrompu une impulsion. Toute exception est interceptée et journalisée.

L'enregistrement, les lectures en cours, les valeurs retenues et les impulsions démarrées sont sauvegardés
(`measure_events`, `event_reading`, `measure_pulse` et `learning_start`, et `starting_values` dans
`est_state`). Après un redémarrage ponté, les lectures reprennent
(un ajustement en cours est remis en file) ; sinon les lectures en cours se terminent et l'enregistrement
est abandonné.

#### Modèle de réponse

`response_model.py` tient, par mode, un modèle dynamique de la réponse de la pièce à la
puissance : un temps mort $\theta$ (sonde, transport, actionneur) suivi du
reste du retard de l'émetteur $\tau_e$, du premier ordre (l'émetteur, l'air et la masse
proche ensemble). L'apprentissage de a/b le lit (3.7 : aucune fenêtre de l'étape
d'apprentissage avant lui, puissance délivrée, attentes de stabilisation), de même que
l'horizon d'anticipation (retard de l'émetteur $\theta + \tau_e$, 4.3), la bande proche en
chauffage (temps mort effectif au-dessus de la consigne, retard de l'émetteur au-dessous,
4.4), les limites des impulsions de calibration (ci-dessus) et les impulsions de mesure du
démarrage direct, voulues tant que le modèle du mode n'est pas publié ou que les lectures
ne retiennent pas de valeurs. Les maintiens de l'intégrale (4.3) lisent son temps mort
effectif ; les gains (4.1) gardent le temps mort actif après un démarrage. Il est publié à côté des temps morts et des retards de l'émetteur ci-dessus.

Un second lecteur (`ModelReader`, `event_reading.py`) lit les événements de mesure avec
les mêmes fenêtres que le lecteur ci-dessus (avance de 1800 s, première fin à la clôture
de l'événement, prolongée à six retards de l'émetteur de la dernière estimation, 8 ajustements, 24 h),
sur un enregistrement propre qui tourne à chaque étape et avec son propre travail
d'arrière-plan. Il lit les événements des impulsions, du bootstrap et des calibrations
quelles que soient les valeurs retenues, et les événements de régulation qui suivent un
repos de 1800 s, une chauffe d'au moins 600 s en équivalent pleine puissance, une hausse
d'au moins 0.3 °C jusqu'à leur pic, alors que SmartPI pilote l'actionneur sur toute la
fenêtre (ni arrêt, ni exclusion vue par le thermostat : fenêtre, délestage, mode sécurité,
commande remplacée) et seulement avec une position home connue. La fenêtre d'un événement
de régulation se termine six retards d'émetteur après le début de sa chauffe (le retard de l'émetteur
publié ; sans modèle publié, celui de sa dernière estimation, une fenêtre plus longue
étant ajustée de nouveau plus courte), quelle que soit la clôture de la phase régulée.

Avec une position home connue, la fenêtre d'un événement dont la chauffe démarre dans
l'obscurité (`quiet_periods/solar.py`) se termine au lever du soleil suivant. Un événement
est de jour lorsque sa chauffe ne démarre pas dans l'obscurité, ou lorsque l'obscurité
qui suit le début de la chauffe dure moins de trois retards d'émetteur (le retard de l'émetteur publié,
sinon celui de son estimation). Un événement de jour, de
toute source, est ajusté et montré avec `daytime` ; il n'est donné au modèle que lorsque
le mode n'a encore aucun événement, et le premier événement dans l'obscurité le remplace
alors. Sans position home aucun événement n'est de jour (et aucun événement de régulation
n'est lu). L'événement d'une impulsion demandée par l'utilisateur (une calibration
demandée par le service, une calibration automatique reprise par l'utilisateur avant
l'impulsion, ou l'impulsion que le service lance pendant la phase d'apprentissage du
démarrage direct) n'est jamais de jour et sa fenêtre n'est pas coupée au lever du soleil :
l'utilisateur qui la déclenche garantit qu'aucune perturbation n'agit sur la pièce. Les
impulsions d'une calibration automatique gardent la règle.

L'ajustement (`event_fit.fit_response`) explique la pièce avec la chaîne du lecteur
ci-dessus, avec des résidus seulement aux franchissements de niveau de la pièce : un
changement d'un pas de sonde (au plus 1.5 pas) est pris au milieu des deux niveaux, un
changement plus grand à sa nouvelle valeur, et le modèle est interpolé à ces instants.
Le pas de sonde est le plus petit changement de la fenêtre qui revient au moins une fois
(le plus petit changement si aucun ne revient) : un changement isolé, comme 0.04 °C sur une
sonde à 0.1 °C, ne fait pas paraître la sonde plus fine qu'elle ne l'est.
Une grille de profils de $\theta$ (0 à 1200 s par pas de 60 s, puis 1500 à 5400 s par pas
de 300 s) et de $\tau_e$ (24 valeurs sur échelle logarithmique, de 60 s à 4 h) cherche $b$
par une recherche scalaire bornée pour chaque cellule ($a$ et la température de départ par
moindres carrés), puis Nelder-Mead affine la meilleure cellule dans les bornes de la
grille. Les résidus de franchissements successifs sont corrélés sur environ
$S = \theta + \tau_e$ : le nombre de résidus indépendants est pris égal à
$n = \max(W/S, 1)$, $W$ étant la fenêtre après le début de la chauffe. Les cellules dont
le coût est au plus le minimum multiplié par $1 + 3.84 / n$ donnent les plages de $\theta$
et de $S$ ; l'ajustement distingue $\theta$ lorsque la plage de $\theta$ est au plus
$\max(300\,s, 0.5\,S)$. Un ajustement est rejeté avec moins de 8 franchissements, une
hausse de moins de 3 pas de sonde et de moins de 0.10 °C (avec une sonde à 0.1 °C la règle des pas donne 0.3 °C), aucune chauffe vue ($a = 0$), $\theta$ ou $\tau_e$ sur
sa borne haute (5400 s, 4 h), ou une racine de la moyenne des carrés des résidus de plus de
2 pas de sonde (0.01 °C au moins) : `fit too far from the room temperature`. Un ajustement
dont $\tau_e$ est sur sa borne basse (60 s, un émetteur rapide dont la vraie valeur peut
être plus courte) est accepté à 60 s et montré comme `accepted, response time constant at
its lower limit`. Un ajustement dont $\tau_e$ est sur cette borne et $\theta$ sous
`THETA_FLOOR_S` est plus rapide que ce que la sonde peut distinguer (une petite hausse lue
sur une sonde grossière finit aussi là) : il est conservé et compté, montré comme
`accepted, faster than the sensor can tell: confirms no other event`, et ne confirme aucun
autre événement (ci-dessous).

Par mode, les 7 derniers événements acceptés sont conservés. $S$ est leur médiane, $\theta$
la médiane des événements qui le distinguent, sinon $S/2$ (le milieu de
$[0, S]$ : temps mort effectif $3S/4$) ; $\tau_e = S - \theta$, au moins 60 s (la première
valeur de la grille ; $S/2$ quand $S$ est sous 120 s). Un $\theta$ sous `THETA_FLOOR_S`
(30 s, la moitié du premier pas de la grille) est sur la borne basse de l'ajustement et ne le distingue
pas : l'ajustement l'a seulement trouvé plus court que sa grille. Un événement publie le modèle en `provisional`, deux événements qui
se confirment (leurs $S$ concordent à 20 % près) le rendent `measured`, et aucun événement qui distingue $\theta$
le rend `dead time assumed`. Un événement plus rapide que ce que la sonde peut distinguer ne
confirme aucun autre événement : deux d'entre eux ne concordent pas, quel que soit leur $S$.
Les événements d'une calibration rejoignent l'historique ;
lorsque deux d'entre eux se confirment (`calibration_confirmed`, qui juge la fin de la calibration) et que leur moyenne s'écarte de plus de 30 %
du $S$ de l'historique, ces deux-là le remplacent. Grandeurs dérivées : temps mort
effectif $\theta + \tau_e/2$, retard de l'émetteur $\theta + \tau_e$, attentes de
stabilisation de l'apprentissage de a/b (3.7). Chaque pic confirmé après une coupure donne aussi un
échantillon $\tau_e = (t_{peak} - \theta) / \ln(1 + s_{cut}/\ell)$, avec $\ell = b\,(T_{cut}
- T_{out})$ et $s_{cut}$ la pente aux moindres carrés de la pièce sur les dernières
$\min(\tau_e, 1800\,s)$ avant la coupure, lorsque $s_{cut} \ge \ell$ et que le pic vient au
moins 600 s après $\theta$ ; les échantillons sont publiés seulement.

Un événement éloigné du modèle en vigueur doit être confirmé. La référence d'un mode est son
$S_{ref}$ publié : la médiane de ses événements, ou l'amorçage tant qu'il n'en a pas. Un
événement (hors calibration) dont le $S$ sort de $[S_{ref}/2, 2\,S_{ref}]$ est mis en
attente, 3 au plus par mode (le plus ancien abandonné), et ne change rien : `not used: far
from the model in force, waiting for a confirming event`. Un événement ultérieur hors de la
bande du même côté, dont le $S$ concorde à 20 % près avec un événement en attente, le
confirme (aucun des deux n'étant plus rapide que ce que la sonde peut distinguer) : les deux remplacent l'historique du mode (`accepted with an earlier event far
from the model, both replace it`) et les événements en attente du mode sont abandonnés, de
sorte qu'un changement durable de la pièce, comme un nouvel émetteur, déplace encore le
modèle. Un mode sans référence (ni événement, ni amorçage) prend son premier événement tel
quel. Sans cette règle, un seul événement peut lire un mode lent de la pièce au lieu de
l'émetteur (par exemple la nuit dans une chambre occupée) et multiplier par dix l'horizon
d'anticipation.

Lorsque la séparation est incertaine (`dead time assumed`), chaque utilisateur du modèle
prend pour son propre usage l'extrémité prudente de $\theta \in [0, S]$ : les maintiens de
l'intégrale lisent le temps mort effectif $3S/4$, la bande proche au-dessus de la consigne et les impulsions de
calibration lisent aussi $3S/4$, et l'horizon d'anticipation et la bande proche au-dessous de
la consigne lisent $S$. Les fenêtres de l'apprentissage attendent $S$ quelle que soit la
répartition.

Le modèle, ses lectures et son enregistrement sont sauvegardés sous `response_state`. Un
état sauvegardé sans `response_state` est amorcé à partir du temps mort actif $L$ de
chaque mode (`dt_est_state`) et du retard de l'émetteur $S$ retenu par les lectures, s'il y en a un :
$\theta = \mathrm{clamp}(2L - S, 0, L)$, ou $2L/3$ sans $S$ (la séparation en
moitiés de $S = 4L/3$), et $\tau_e = 2(L - \theta)$, de sorte que le temps mort effectif égale $L$. L'amorçage est
publié en `previous version`, `provisional` (valeurs reprises d'un état sauvegardé sans modèle de
réponse), jusqu'à ce que deux événements donnés au mode se confirment : un événement seul est
conservé, compté et affiché mais ne remplace pas les valeurs avec lesquelles la pièce était régulée, et l'amorçage
reste la référence de la règle des événements éloignés en attendant ; un mode sans $L$ fiable n'a pas d'amorçage.
Un événement de calibration, qui échappe à la règle des événements éloignés, ne confirme aucun autre événement tant
que l'amorçage tient, sauf si la racine de la moyenne des carrés de ses résidus vaut au plus la moitié de celle de
l'amorçage sur sa fenêtre (`prediction_rms_c`, `CALIBRATION_CLEARER_RATIO = 0.5`) : `accepted, not clearer than the
values in force: does not replace them`. Sur une sonde grossière, un ajustement et l'amorçage restent tous deux dans
l'escalier des lectures, et deux impulsions d'une même calibration ne sont pas des mesures indépendantes.

Une étape d'apprentissage qui conserve des valeurs de ses lectures mais n'a aucun événement ajusté au bout de
`LEARNING_STAGE_MAX_S` (tous les ajustements rejetés : sur un émetteur lent à plusieurs retards dans une pièce massive,
un retard pur et un premier ordre restent à plus de `FIT_MAX_RMS_STEPS` pas de sonde de la température de la pièce)
amorce le modèle du mode avec le retard de l'émetteur $S$ conservé par les lectures, $\theta = \tau_e = S/2$, publié en
`start readings`, `dead time assumed`. Il est remplacé comme l'amorçage d'un état sauvegardé (deux événements qui se
confirment) et n'est pas un état repris pour la calibration automatique (`ResponseModel.carried` faux,
`ResponseModel.from_readings` vrai) : l'horloge de l'étape continue de tourner.

### 3.8 Périodes calmes du modèle de pièce

L'historique de la pièce et le modèle de pièce n'existent que lorsque l'option expérimentale **Modèle de pièce** est activée (désactivée par défaut). Sans elle, ni l'un ni l'autre n'est construit, aucun stockage n'est ouvert pour eux, aucun calcul ne tourne pour eux et `live.room_model` est absent ; les données stockées d'une exécution antérieure restent sur le disque, intactes.

Le modèle de pièce sélectionne ses données, conservées par l'historique de la pièce (`smartpi/room_history/`), avec `smartpi/quiet_periods/`, un module Python pur partagé par les méthodes qui ont besoin d'une pièce à l'abri des apports solaires. Aucune heure locale n'intervient dans la sélection ; les temps sont des secondes epoch et des intervalles semi-ouverts `[start, end)`.

**Obscurité.** La position provient de la configuration de Home Assistant (`hass.config.latitude`, `hass.config.longitude`), injectée par le handler et validée par le manager : nombres finis dans [-90, 90] et [-180, 180] (zéro est valide). L'élévation géométrique du centre du soleil est calculée avec le paquet `astral` livré avec Home Assistant. L'obscurité correspond à un centre situé sous `-0.833 - 0.5 = -1.333` degrés : -0,833 degré est le lever et le coucher du soleil standard (le bord supérieur sur l'horizon apparent, 34' de réfraction plus 16' de rayon), et 0,5 degré couvre l'étalement habituel de la réfraction près de l'horizon. L'élévation est échantillonnée toutes les 600 s sur une grille alignée sur l'epoch ; un échantillon ne compte comme sombre qu'à 0,05 degré sous le seuil (l'élévation s'écarte d'une corde d'au plus 0,014 degré sur un pas de 600 s près de l'horizon), chaque franchissement est affiné par dichotomie à 1 s, puis chaque borne est repoussée de 120 s vers l'intérieur pour la précision de l'algorithme solaire. L'obscurité se termine donc quelques minutes avant le lever du soleil et commence quelques minutes après le coucher, jamais plus tard que le lever. Une obscurité de plus de 24 h (nuit polaire) est découpée en blocs de 24 h ancrés sur son début réel ; un jour polaire n'a pas d'obscurité. Sans position valide (ou sans `astral`), il n'y a ni obscurité ni période : les méthodes restent silencieuses et `room_model.quiet_periods.reason` en donne la raison.

**Périodes.** Un plateau est un intervalle maximal à consigne constante. Une séquence de baisse de consigne va de la baisse à la hausse suivante (les baisses suivantes restent dans la séquence). Une hausse vers une consigne encore inférieure à celle d'avant la baisse, avec la pièce strictement au-dessus de la nouvelle consigne au moment de la hausse, ne demande pas de chauffe : elle ne termine pas la séquence, et son plateau en est un morceau de plus. Une obscurité contient au plus un épisode : la plus longue partie d'une séquence de baisse de consigne située dans l'obscurité, ou toute l'obscurité lorsque la consigne ne change pas à l'intérieur (consigne maintenue). L'épisode se termine à la hausse qui achève la séquence, ou à la fin de l'obscurité. Ses composantes calmes sont ses morceaux de plateau intersectés avec les plages valides de l'historique (`RoomHistory.valid_spans` : tout sauf les intervalles invalides) ; un redémarrage ponté ne laisse aucun intervalle invalide et ne les coupe pas. La composante retenue est la plus longue (au moins 1 h, la plus ancienne en cas d'égalité).

**Début régulé** (`regulated_from` dans les diagnostics). Pour une composante, le premier démarrage du chauffage à partir du début de son plateau avec la température intérieure à moins de 0,3 °C de la consigne ; lorsqu'il précède la composante, le début de la composante si les données entre les deux sont valides. Un démarrage du chauffage dans les 60 s suivant un redémarrage ne compte pas. Aucun lorsque la pièce ne régule jamais à cet endroit.

**Intervalle d'identification.** La composante retenue, prolongée après la hausse qui termine l'épisode tant qu'il fait encore nuit, que la nouvelle consigne reste constante et que les données sont valides, pendant 2 h au plus. La réponse à la hausse est la principale excitation de la réponse de l'émetteur : sans elle, la réponse de chauffe d'une pièce régulée est mal déterminée.

**Clés.** Un épisode est fermé dès que sa fin est antérieure ou égale à la dernière observation, établi dès que son intervalle d'identification est connu lui aussi, et complet lorsque l'historique le couvre depuis son début. Sa clé est `q<version>:<origine>:<début de la composante retenue>` à 0,1 s près, l'origine étant le début de l'épisode. Le manager reconstruit le catalogue au plus toutes les 10 minutes et conserve les épisodes établis et complets (60 au plus) avec leurs composantes : le catalogue conservé n'avance que vers l'avant, si bien qu'une clé ne change jamais lorsque l'historique est élagué, et une période retrouvée reçoit la même clé.

**Usages.**

| Règle | Données |
|---|---|
| Fenêtre d'identification | les intervalles d'identification de trois épisodes établis consécutifs (tranches entièrement comprises dans celles-ci), l'état des murs commençant 10 h avant le premier ; comparée à la fenêtre des trois épisodes précédents, sans recouvrement |
| Modèle de pièce | les mêmes fenêtres de trois épisodes établis et leurs intervalles d'identification, moins les périodes que le suivi a trouvées perturbées (voir 4.2) ; la perturbation du suivi est sommée par clé |

---

## 4. Contrôle Smart-PI

### 4.1 Gains PI

`GainScheduler.calculate()` applique la logique suivante :

1. si `tau` ou le signe de `a` ne sont pas fiables, ou qu'aucun temps mort $L$ n'est connu,
   repli sur `KP_SAFE = 0.55` et `KI_SAFE = 0.010`,
2. sinon calcul IMC/SIMC avec la magnitude du gain actif, avec
   $\lambda = \max(3L, 2\,cycle, 5\,min)$ ($4L$ en mode vanne) :

$$ K_p = \frac{1}{|a| \cdot (\lambda + L)} $$

3. calcul du temps intégral SIMC (Skogestad, 2003)
   $T_i = \min(\tau, 4(\lambda + L))$ (`GAIN_TI_LAMBDA_FACTOR = 4`), puis
   $K_i = K_p / T_i$,
4. bornage des gains ($K_p \in [0.10, 5.0]$, $K_i \in [0.001, 0.050]$) puis application des gels de gouvernance.

Pour une pièce, $\tau$ (de plusieurs heures à plusieurs jours) dépasse largement l'horizon
en boucle fermée $\lambda + L$ : la pièce se comporte presque comme un intégrateur et
$T_i = 4(\lambda + L)$. Avec $T_i = \tau$, $K_i$ tomberait sur le plancher `KI_MIN = 0.001`
et l'intégrale mettrait des jours à corriger une erreur de modèle. L'atténuation de $K_i$
près de la consigne est bornée par ce même plancher.

Le temps intégral effectif $T_i = K_p / K_i$ des gains appliqués est publié en
minutes dans `control.ti_min` (`None` quand $K_i \le 0$).

À chaque changement du $K_i$ appliqué, l'intégrale est multipliée par
$K_{i,old} / K_{i,new}$ : la puissance intégrale $K_i \cdot I$ reste inchangée (transfert
sans à-coup). Le rescale s'applique à tout changement, même minime : l'atténuation près
de la consigne fait varier $K_i$ par petits pas, et un seuil laisserait dériver $K_i \cdot I$
pendant les maintiens.

`GainScheduler.generation` compte les changements des gains du modèle non
atténués (IMC/SIMC ou gains de sécurité). Elle n'avance que tant que les gains
ne sont pas gelés et n'est pas avancée par l'atténuation en bande proche.

Le temps mort $L$ de la règle (`gains.start_dead_time`) est le temps mort actif fiable après
un démarrage du mode (`deadtime_heat` en HEAT, `deadtime_cool` en COOL), tel quel, source
`dead time` ; sans lui, gains de sécurité. Le modèle de réponse (3.7) n'entre pas dans les
gains : les maintiens de l'intégrale lisent son temps mort effectif $\theta + \tau_e/2$ (4.3).
Le temps mort actif est une lecture à seuil de la première montée, plus courte que le temps
mort effectif ; la règle et son facteur 3 sont calibrés sur lui.

Les gains d'avant modèle du démarrage direct (vitesse de chauffe retenue des impulsions,
avant le premier modèle a/b) lisent le même $L$. `analysis.control` publie `gain_delay_s`,
`gain_delay_source` et le temps en boucle fermée `gain_closed_loop_time_s` ($\lambda$).

Important :

- l'amortissement near-band est appliqué continûment entre le bord de near-band configuré et la consigne,
- `NEAR_BAND_TAPER_KI_MIN` réduit le gain intégral plus fortement que `NEAR_BAND_TAPER_KP_MIN` près de la consigne.

### 4.2 Feed-forward

Le feed-forward structurel est calculé à partir de :

$$ k_{ff} = \frac{b}{a} $$

et :

$$ u_{ff1} = clamp(k_{ff} \cdot (SP - T_{ext}), 0, 1) \cdot warmup\_scale $$

En COOL, $a < 0$ et donc $k_{ff} < 0$. Lorsque l'extérieur est plus chaud que
la consigne, les deux différences négatives produisent bien une puissance de
refroidissement positive.

Le `warmup_scale` n'est pas un simple interrupteur. Il est le produit :

- du nombre d'apprentissages valides,
- du nombre de cycles depuis reset.

Le compteur de cycles est conservé au redémarrage. L'intégrale restaurée ne
porte que la part de la charge que le feedforward ne couvrait pas : le
feedforward repart donc au niveau qu'il avait avant le redémarrage, sans
à-coup.

Le nombre d'apprentissages valides est le plus grand des mesures admises et du
crédit des valeurs de départ (3.7, Événements de mesure et valeurs de départ) :
chaque valeur de départ donnée compte pour 5 mesures et garde ce crédit lorsqu'elle
est relâchée, si bien que la montée en charge ne recule jamais.

$k_{ff}$ est nul, et donc $u_{ff1}$ l'est aussi, lorsque le modèle n'est pas prêt (`a` non publié avec moins de 5 mesures, ou moins de 5 mesures de `b`), que `tau` n'est pas fiable, ou que le signe de `a` ne correspond pas au mode actif.

$T_{ext}$ est la dernière température extérieure valide reçue par SmartPI. Lorsque la sonde extérieure ne fournit aucune valeur, FF1, le modèle de consigne et la near-band continuent d'utiliser cette dernière valeur, sans limite d'âge. Tant qu'aucune température extérieure n'a été reçue, $u_{ff1}$ est nul (`ff_reason` `ff_no_ext_temp`).

#### Le modèle de pièce n'entre pas dans la puissance de maintien

La puissance de maintien est toujours la loi apprise ci-dessus, en HEAT et en COOL, avec des chauffages pilotés par cycles PWM et avec des vannes. Le modèle de pièce (ci-dessous) ne sert qu'à l'observation : il identifie, suit et prévoit, et publie `live.room_model` (`used_by_regulation` vaut `false`) ; il ne modifie jamais la commande, les gains, l'anticipation, la consigne ni les gardes. `feedforward.source` vaut toujours `learned model`. Un transfert sans à-coup subsiste pour la seule loi apprise : le saut d'une correction par la calibration (3.7) est reporté dans l'intégrale.

Le modèle statique du bilan énergétique (ci-dessous, `room_model.energy_balance_*`) est la référence à laquelle les ajustements du modèle de pièce sont confrontés, non une puissance de maintien. Avec des murs lourds, le $b_{eq} = b_{air} - b_{wall}$ ajusté est une petite différence de deux termes plus grands, et il se déplace avec le retard de l'émetteur utilisé par l'ajustement (d'une fraction de pourcent par seconde de retard de l'émetteur) ; le bilan énergétique sur plusieurs jours n'en dépend pas.

**Bilan énergétique.** Une tâche propre calcule, une fois par jour local, 20 minutes après le minuit local et quelles que soient les périodes calmes, le bilan de chaque journée locale entière de l'historique de la pièce qui précède le jour (7 au plus ; intervalles de 10 min, intervalles invalides exclus). Minuit n'est que la limite de ces journées civiles (journées de 23 h et de 25 h aux changements d'heure) ; il ne sélectionne aucune période :

$$ u_d = \frac{\sum u \, \Delta t - \Delta T_{in} / a}{\sum \Delta t}, \qquad D_d = \overline{T_{in} - T_{ext}} $$

avec $u$ la puissance appliquée équivalente en chaleur et $\Delta T_{in}$ la variation de
la température intérieure sur chaque segment valide (stockage d'air retiré avec le `a` en
ligne). Une journée est retenue lorsque au plus 20 % de ses intervalles sont invalides, que son
taux de chauffe moyen est d'au moins 0,02 et que $D_d > 0$. Les moindres carrés pondérés (poids :
la part valide du jour) ajustent

$$ u_d = s_{EB} \, D_d - g_{EB} + e_d $$

et la pente seule $u_d = s_0 D_d$. Les jours entiers laissent subsister dans chaque point une
petite part du stockage des murs lié à un changement de consigne ou de température extérieure.
Le verdict utilise les quantiles de Student $t_{0.975}$ sur la dispersion des résidus ; chaque écart-type
est au moins sa valeur par jackknife (un jour retiré à la fois), pour qu'une estimation qui repose
sur un seul jour éloigné des autres ne soit pas retenue :

- au moins 4 jours exploitables, un taux de chauffe moyen d'au moins 0,05 et une moyenne de
  $D$ d'au moins 6 °C ;
- la forme avec apport gratuit exige un écart-type pondéré de $D_d$ d'au moins 1 °C (en
  dessous, les écarts de $D$ d'un jour à l'autre viennent de la régulation elle-même, et la
  pente les lirait comme une perte), une demi-largeur à 95 % $t_{0.975, n-2} \, \sigma_s / s_{EB}
  \le 5$ % (la pente est la référence d'un accord à 5 %), $0 < s_{EB} \le 3$, et un apport qui
  laisse un besoin dans $]0, 1]$ sur chaque jour retenu avec $|g_{EB}| \le s_{EB} \overline{D}$ ;
- avec cette dispersion, une forme avec apport non déterminée est refusée (`free heat gains
  detected; ...` lorsque $g$ est significatif et plausible, sinon `the heating need varies too
  much ...`) : le rapport des moyennes porterait ce que la droite n'explique pas ;
- avec moins de dispersion, la pente seule ($g_{EB} = 0$) avec
  $t_{0.975, n-1} \, \sigma_{s_0} / s_0 \le 5$ % ; un apport que les jours ne peuvent pas montrer
  reste dans $s_0 = s_{EB} - g/\overline{D}$, juste au $D$ habituel seulement ;
- la forme qualifiée ne doit pas dériver : une tendance linéaire de $u_d$ avec le jour, ajustée
  avec le modèle, est refusée lorsqu'elle est significative (95 %) et déplace le besoin de plus
  de 2,5 % de sa moyenne sur l'ensemble des jours (stockage des murs après un changement ; la moitié
  de la tolérance, car le stockage restant après les jours n'est pas dans la tendance).

Un jour refusé garde le modèle qualifié précédent (`room_model.energy_balance_refusal_reason`
indique pourquoi) ; le modèle en vigueur, son jour et son nombre de jours sont sauvegardés avec
le modèle de pièce.

**Recherche de l'émetteur.** L'émetteur en vigueur est le modèle de réponse HEAT (son temps mort $\theta$, puis le reste de son retard de l'émetteur $\tau_e$ en premier ordre, 3.7) ; sans lui, un émetteur du premier ordre dont le retard est le temps mort HEAT après un démarrage ; sans l'un ni l'autre, une fenêtre est refusée (`heating response delay not known yet`). Le retard de l'émetteur (premier moment) des ajustements est recherché sur une grille fixe, indépendante du temps mort en vigueur : 13 valeurs réparties en logarithme entre 60 s (le pas de l'ajustement) et 3600 s (un tiers du plus court temps caractéristique des murs $1/\beta$, soit 3 h, afin que l'émetteur et les murs restent séparables), chaque premier moment essayé (point de grille ou évaluation de Brent) est ajusté sous deux formes : un premier ordre pur, et une répartition en temps mort et premier ordre selon la part de temps mort du modèle de réponse en vigueur, $\theta / (\theta + \tau_e)$ (le temps mort est cette part du premier moment), lorsque cette part est positive ; la forme au coût $J$ le plus bas est retenue, avec sa part pour la suite des calculs ; sans modèle de réponse ou avec une part nulle, seul le premier ordre pur est essayé. Le coût $J$ le plus bas est affiné par une recherche de Brent bornée en $\log \tau$ entre ses deux voisins de grille (à 1 % près, 10 ajustements au plus de plus). Le profil est significatif lorsque $\max (J - J_{min}) / J_{min} \cdot N_{eff} > \chi^2_{1, 0.95} = 3.84$, avec $N_{eff}$ le nombre de résidus du meilleur ajustement sur leur temps d'autocorrélation intégré ($1 + 2\sum \rho_k$ jusqu'au premier $\rho_k$ non positif). Un optimum à l'une des extrémités de la grille, avec un profil significatif, est refusé (`the heating response delay does not match the measured temperature`). Un profil non significatif ne détermine pas l'émetteur : les ajustements utilisent l'optimum de la grille, et l'accord avec le bilan énergétique juge la perte statique.

**Contrôles des résidus.** Le test de série des résidus de l'ajustement (grille de 10 min dans
les périodes ajustées) compte les changements de signe de leurs moyennes horaires, lorsqu'il y en
a au moins 10 ; les autres contrôles (biais, dispersion, autocorrélation à 1 h, corrélation avec
la sortie de l'émetteur, la consigne et la température extérieure) restent les mêmes.

**Fenêtres d'identification.** Le modèle de pièce lit le catalogue des périodes calmes de l'historique de la pièce (§3.8) par `RoomHistoryManager.quiet_periods` ; `room_model/periods.py` en est l'adaptateur. Une fenêtre est formée de trois périodes fermées consécutives du catalogue, chacune ajustée sur son intervalle d'identification (la composante calme, prolongée par la réponse à la hausse pendant 2 h au plus dans l'obscurité), découpée par les intervalles invalides et conservée en morceaux d'au moins 1 h, chaque morceau avec son propre état initial de l'air et des murs. Elle est indexée par sa dernière période et comparée à la fenêtre des trois périodes qui la précèdent, si bien que les deux ne partagent jamais une période ; les premières fenêtres n'en ont pas (`waiting for a second series of quiet periods to confirm`). Une fenêtre est calculée une seule fois, lorsque sa dernière période est établie, de la plus ancienne à la plus récente, au plus une tâche par heure écoulée ; aucune heure locale n'intervient. Une fenêtre dont les données ont quitté l'historique de 7 jours est ignorée.

**Périodes perturbées.** Le suivi conserve la perturbation $d$ de chaque sous-pas suivi de 60 s (36 h au plus) jusqu'à ce que les périodes auxquelles il peut appartenir soient établies, puisque la sélection d'une période n'est définitive qu'alors. Chaque période établie reçoit alors $\int d \, dt$ et la durée suivie sur son intervalle d'identification, un sous-pas franchissant une borne comptant pour sa fraction intérieure ; les pas antérieurs à sa fin sont abandonnés. Une période d'au moins 4 h suivies dont la moyenne s'écarte de plus de 0,08 °C/h de la médiane des 14 dernières périodes est exclue des fenêtres qui la contiennent.

**Information.** Chaque ajustement (modèle simple et modèle avec murs) reçoit la covariance de tous ses paramètres à partir de la jacobienne $J$ de ses sorties pondérées du modèle à l'optimum : les paramètres non linéaires, $a$, les états initiaux de l'air et des murs de chaque morceau et, lorsque la fenêtre a estimé l'émetteur (recherche sur grille, et non l'émetteur en vigueur), le logarithme du premier moment de l'émetteur (différence centrale à ±2 %) :

$$ C = \tau_{int} \, s^2 (J^\top J)^{-1}, \qquad s^2 = \frac{\sum w r^2}{\sum w - p} $$

avec $\tau_{int}$ le nombre de résidus divisé par leur nombre effectif (le temps d'autocorrélation intégré utilisé par la recherche de l'émetteur) : des résidus corrélés portent moins d'information que leur nombre. Les écarts-types des coordonnées qu'un ajustement apporte s'en déduisent par la méthode delta : $\ln a$ et $\ln(b_{eq}/a)$ pour le modèle simple ; $\ln a$, $\ln \alpha$ et $\ln c$ ($c = \gamma / \beta$) pour le modèle avec murs, dont $b_{eq}/a = (\alpha - c)/a$ n'est jamais la perte statique et est vérifié contre $s_{EB}$ à 5 % près avant une publication. Un ajustement est refusé (`the quiet periods do not determine the model precisely enough yet`) lorsque $1.96 \, \sigma$ de l'un d'eux dépasse la tolérance avec laquelle l'accord de deux fenêtres le compare : $\ln 1.15$ pour $a$, $\ln 1.25$ pour $b_{eq}/a$ et $\alpha$, $\ln 1.35$ pour $c$. Un modèle avec murs dont la part des murs $c/\alpha$ est inférieure à 0,1 n'est jamais utilisé, si bien que sa précision n'est pas exigée. La covariance est celle, asymptotique, des moindres carrés ; le niveau de 95 % et la réutilisation des tolérances d'accord sont des choix de la méthode. Il n'y a pas de durée minimale d'ajustement : c'est la précision qui décide si les périodes portent assez d'information. Les autres conditions ne changent pas : au moins 40 événements de température, une heure de chauffage équivalente à pleine puissance et un écart moyen intérieur-extérieur de 3 °C sur les morceaux ajustés.

**Accord avec le bilan énergétique.** Chaque ajustement de l'identification prend l'apport gratuit en vigueur comme une entrée de chaleur connue, $a(u_e + g_{EB})$ ; l'apport n'est pas ajusté fenêtre par fenêtre : sur les périodes calmes, $T_{in} - T_{ext}$ varie trop peu pour séparer une entrée constante de la perte statique. Un candidat (modèle avec murs ou modèle simple) n'est publié que si son propre $b_{eq}/a$ concorde avec $s_{EB}$ à 5 % près ($|\ln(\frac{b_{eq}/a}{s_{EB}})| \le \ln 1.05$) ; sinon la fenêtre ne publie rien (`the model's heat loss disagrees with the measured heat balance`). Le modèle en vigueur est le dernier modèle qualifié au moment de la tâche. C'est le seul contrôle de $b_{eq}/a$ qui ne vient pas des ajustements : sans modèle qualifié en vigueur, rien n'est publié (`waiting for a qualified heat balance to check the model's heat loss`, affiché avec le statut `learning`). La valeur publiée, la médiane des derniers candidats, est contrôlée de nouveau contre le modèle en vigueur lors de sa publication ; en cas de désaccord, la publication en vigueur est conservée.

**Puissance supplémentaire des murs.** Avec des murs identifiés et le suivi `ok`, le modèle de pièce affiche la puissance supplémentaire des murs $\delta_{wall}/a$ du suivi (`room_model.wall_extra_power_percent`, avec ses deux signes, en % de la pleine puissance). C'est un affichage : la commande ne la lit pas.

**Fenêtre ouverte.** Il n'y a aucun maintien après une fenêtre. Pendant qu'elle est ouverte, le suivi cale l'air sur la mesure et y entraîne les murs. À la reprise, l'air est recalé sur la mesure, ses corrélations avec les murs et la perturbation sont abandonnées et les statistiques d'innovation repartent ; le suivi est de nouveau `ok` aussitôt. Une fenêtre ouverte élève l'échange réel air-murs au-dessus de celui du modèle, si bien que les murs suivis tendent à être plus chauds que les murs réels et que la puissance supplémentaire des murs affichée est sous-estimée. Une sonde proche de la fenêtre peut biaiser dans l'autre sens ; la borne sur le terme des murs et les contrôles d'innovation couvrent ce cas.

### 4.3 Gestion de consigne

La régulation travaille sur la consigne brute en HEAT comme en COOL. Les branches I et P lisent la même consigne ; les erreurs P et I lisent une température anticipée (voir **Anticipation** ci-dessous), qui est le seul mécanisme abaissant la commande en avance de la consigne.

`SmartPISetpointManager` conserve l'état du boost. Un changement de consigne significatif (`SETPOINT_BOOST_THRESHOLD = 0.3 °C`) active le boost, qui relève la limite de pente de la sortie (`SETPOINT_BOOST_RATE`) jusqu'à ce que l'erreur passe sous `SETPOINT_BOOST_ERROR_MIN = 0.3 °C`. La détection d'un changement de consigne qui invalide les fenêtres d'apprentissage est faite par l'orchestrateur, à partir de la variation de la consigne brute (supérieure à `0,01 °C`).

#### Anticipation (chauffage et refroidissement)

En HEAT et en COOL, en phase stable, l'erreur proportionnelle et l'erreur intégrale lisent une température anticipée : la température mesurée plus une correction $c$, la distance que la pièce est sur le point de parcourir pendant le temps entre une commande et son effet. La deadband, la near-band, les gardes, le feed-forward et l'apprentissage conservent la température mesurée.

La correction est la pente $s$ des moindres carrés de l'historique de température brute sur les $W = \min(\max(\text{ANTICIPATION\_MIN\_WINDOW\_S},\ H),\ \text{ANTICIPATION\_MAX\_WINDOW\_S})$ dernières secondes ($H$ est l'horizon ci-dessous), multipliée par $H$ et limitée à $\pm$ `ANTICIPATION_MAX_C` (`1.0 °C` ; `ANTICIPATION_MIN_WINDOW_S = 600 s`, `ANTICIPATION_MAX_WINDOW_S = 1800 s`). Une fenêtre plus courte que $H$ transformerait un saut rapide de la sonde en une grande correction. Elle vaut 0 sans horizon, hors phase stable, avec moins de 3 échantillons, ou lorsque les échantillons couvrent moins de la moitié de la fenêtre. Après un arrêt de l'émetteur (arrêt, fenêtre, délestage, chauffage indisponible), seuls les échantillons depuis la reprise sont lus (`DeadbandGate.restart`) : la baisse de la pièce pendant l'arrêt n'est pas une réponse à la commande, si bien que la correction vaut 0 tant qu'une demi-fenêtre n'a pas été mesurée depuis la reprise. Elle s'établit ensuite progressivement avec la distance à la consigne : avec $e = $ cible $-$ température mesurée,

$$c \leftarrow c \cdot \mathrm{clamp}\left(2 - \frac{e}{c},\ 0,\ 1\right)$$

donc la correction vaut 0 lorsque la pièce se rapproche de la consigne et en est plus éloignée que $2c$, elle est pleine à moins de $c$ de celle-ci, au-delà de la consigne, ou lorsque la pièce s'éloigne de la consigne.

Le rapport $e / c$ ne dépend pas du mode : en COOL, la pièce qui approche la consigne depuis le haut a $e < 0$ et $c < 0$, si bien que la règle est la même dans les deux modes.

Dans la deadband du régulateur (état laissé par le tick précédent), la correction est conservée jusqu'à ce qu'elle vaille 0 ou que son signe diffère de celui du tick précédent, puis elle vaut 0 tant que la pièce reste dans la deadband. Une pièce qui arrive à sa consigne garde son freinage, donc la commande ne saute pas à l'entrée ; une pièce installée à sa consigne ne s'en approche pas, et une petite variation rapide de la sonde serait sinon extrapolée sur tout l'horizon. La correction reprend lorsque la pièce quitte la deadband.

Les erreurs sont calculées sur la température anticipée $T + c$ avec le signe du mode (cible $-$ température en HEAT, température $-$ cible en COOL) :

- HEAT : $e_P = \text{cible} - (T + c)$ et $e_I = (\text{cible} - T) - c$,
- COOL : $e_P = (T + c) - \text{cible}$ et $e_I = (T - \text{cible}) + c$.

L'horizon $H$ est le temps entre une commande et son effet sur la pièce. Il se lit selon le mode :

- le retard de l'émetteur $\theta + \tau_e$ du modèle de réponse du mode (3.7, Modèle de réponse) lorsqu'il est publié, source `response model` ; avec `dead time assumed`, c'est le retard de l'émetteur $S$ lui-même, l'extrémité prudente de $\theta \in [0, S]$ ;
- sinon le retard de l'émetteur retenu des lectures des impulsions de mesure du démarrage direct dans le mode, lorsqu'il est positif, source `measurement pulses` ;
- sinon le temps mort après un démarrage du mode (le temps mort de chauffe en HEAT, le temps mort de refroidissement en COOL) lorsqu'il est fiable et positif, source `dead time` ;
- sinon 0 : pas d'anticipation, source `none`.

`analysis.control` publie `anticipation_c` (la correction appliquée au dernier tick), `anticipation_horizon_s` et `anticipation_horizon_source`. `temperature.anticipated` publie la température anticipée (température mesurée plus correction), dans `live` et dans `history`.

Le bloc canonique `live.setpoint` publie `boost_active`.

Aucun plafond de commande n'est appliqué après le calcul PI : la commande PI passe directement par les contraintes douces (limiteur de pente, `max_on_percent`) puis par les contraintes de temporisation.

Après un changement de consigne ou une reprise, l'intégrale suit l'erreur brute
à la consigne sans règle de rattrapage supplémentaire : seuls l'anti-windup
(ci-dessous), les modes de deadband et de near-band, le clamp de dépassement et
la coupure de surchauffe la limitent.

Les reprises suivant détection d'ouverture et power shedding gèlent l'intégrale
pendant le temps mort effectif du mode en chauffage : $\theta + \tau_e/2$ du modèle de
réponse, sinon le temps mort actif fiable (`smartpi/resume_hold.py`) :

- à la reprise, SmartPI arme un `I:HOLD` explicite (`window_resume` ou
  `power_shedding_resume`),
- ce hold reste actif tant que l'épisode de chauffe est plus jeune que ce temps mort effectif,
- à la fin de cette fenêtre, l'intégrale reprend son fonctionnement normal,
- une reprise dont l'erreur résiduelle signée est déjà sous le plancher
  d'erreur résiduelle termine le hold avant le début de la fenêtre de temps mort,
- sans temps mort effectif, aucun hold n'est appliqué.

Cette séquence évite de faire apprendre à l'intégrale une dynamique de reprise encore dominée par le temps mort.

La fin d'une période de chauffage indisponible (l'entité repasse à `off`, en
chauffage ou en refroidissement) arme le même maintien (`heating_unavailable_resume`) ;
l'épisode de chauffe ou de refroidissement en cours repart à cet instant, si bien que
le maintien couvre le temps mort effectif compté depuis lui. Contrairement à une reprise
de fenêtre, elle ne suspend pas l'apprentissage pendant `LEARNING_PAUSE_RESUME_MIN`.

**Blocage de l'apprentissage** (`learning_block.py`). La pause de
`set_smartpi_learning` (enregistrée) et l'entité de perturbation
bloquent chacune tout apprentissage ; leurs états sont lus au
début de chaque calcul, et seul l'état `on` compte (`off`, `unavailable`, `unknown` et
une entité absente comptent comme off). Pendant le blocage : `update_learning`
alimente seulement les enregistrements des événements de mesure (qui restent
continus) et saute les fenêtres et le détecteur
d'événements ; la détection du temps mort est suspendue mais l'historique
de température est alimenté (anticipation, impulsions) ; l'historique de la pièce et le
modèle de pièce reçoivent le blocage comme raison d'exclusion (une fenêtre ouverte
garde la sienne) et le handler ne lance aucun de leurs calculs ; aucune impulsion de
mesure n'avance et aucune valeur retenue n'est transmise. Quand l'apprentissage se bloque,
l'impulsion en cours se termine et les lectures en cours se terminent sans résultat ; la
pause du service refuse une demande de calibration et annule une calibration en cours (aussi
celle qui attend la fin d'un autre blocage, `set_paused`), le blocage par l'entité laisse
une demande la lancer et une calibration en cours attendre ;
le lecteur du modèle de réponse enregistre le blocage comme une exclusion, si bien
qu'un événement de régulation qui le chevauche est refusé. Chaque changement du
blocage relance la fenêtre d'apprentissage et la détection du temps mort, en gardant
l'historique de température et l'épisode de chauffe. La raison publiée est
`learning.block_reason`. L'entité de perturbation laisse l'intégrale libre.

L'entité de chauffage indisponible (lue de la même façon) ne bloque pas l'apprentissage,
bien que sa raison `heating unavailable` soit publiée en premier : l'apprentissage
continue et voit une puissance délivrée nulle. `LearningBlock.delivered` vaut 0 tant que
l'entité est à `on` ; sinon, avec l'entité configurée, le rapport d'eau d'un émetteur à
eau chaude avec sonde (le facteur de la lecture présente non filtrée sur le facteur en
vigueur), sinon 1. Il multiplie la puissance appliquée des échelons de puissance et du
`a` des fenêtres a/b (une fenêtre garde ses classes et ses contrôles de puissance sur la
commande et rapporte `a` à la puissance délivrée moyennée sur elle ; une fenêtre où la
chaleur a été indisponible la plupart du temps est sautée,
`skip: heating unavailable for most of the window`) et des enregistrements des
événements de mesure (les cycles de relais notés sont oubliés à chaque changement de
l'entité). L'estimateur de temps mort ne voit aucune puissance tant que l'entité est à
`on`. Aucune impulsion du démarrage direct ni d'une calibration n'est interrompue par elle, et seule une coupure longue ou dominante attendue reporte les impulsions d'une calibration (ci-dessus) : une impulsion dont l'étape à pleine puissance commence pendant que
la chaleur est indisponible démarre sa mesure du temps mort quand la chaleur revient ; une
impulsion dont la détection s'est armée au début de son étape à pleine puissance et a été
arrêtée par une coupure de chaleur continue comme une impulsion dont la détection a été arrêtée (résultat
`aborted` ; `MeasurePulse._advance_heat`, `_armed_on_start`, `_stopped_by_cut`) jusqu'à la montée de la température
ou l'une de ses limites, même lorsque la chaleur revient avant que l'estimateur puisse repartir
(`min_off_time_seconds`), pour les impulsions de l'étape d'apprentissage comme pour celles d'une calibration,
tandis qu'une détection dont la tendance avant démarrage est rejetée la termine toujours (`not armed`) ;
une impulsion donne un seul événement même lorsqu'une coupure de chaleur tombe dans son
étape à pleine puissance. L'historique de la pièce et le modèle de pièce, qui
enregistrent la commande et non la puissance délivrée, excluent ses relevés (raison
`heating unavailable`). L'entité maintient l'intégrale (ci-dessus), sauf
dans les courtes pauses avec l'option eau chaude et une sonde (ci-dessous).

Avec l'option eau chaude et une sonde (`water_curve.py`), l'entité agit aussi sur le
facteur d'eau : tant qu'elle est à `on`, la température d'eau n'est pas échantillonnée et
le facteur en vigueur est maintenu. Quand la chaleur revient, la sonde est échantillonnée
aussitôt (l'attente de 5 minutes ne compte que depuis l'ouverture de la vanne ou le début
du cycle), le premier échantillon relance le filtre et les échantillons des 5 minutes
suivantes sont pris sans filtre, pour que le facteur suive le départ pendant qu'il
chauffe. Ces échantillons, et ceux pris tant que l'entité est à `on`, ne sont pas des
échantillons de chauffe du premier facteur, et le premier facteur n'en est pas tiré.

Les conversions entre puissance et commande divisent alors par le facteur multiplié par la
part du temps avec chaleur $s$ (`heat_share.py`, `HeatShare`, publiée dans
`water.heat_time_share`). Sur les derniers cycles complets de l'entité (une chaleur vue
depuis son début, puis une pause de moins de `SHORT_PAUSE_MAX_S = 1800` s) qui couvrent au
moins `SPAN_S = 3600` s, $s = \sum chaleur / \sum (chaleur + pause)$, bornée à
[`SHARE_FLOOR = 0.25`, 1] et gardée entre deux retours de la chaleur. Une chaleur plus
longue que la plus longue de ces cycles compte aussitôt, et `SPAN_S` au-delà les efface
($s = 1$). Une pause plus longue est une coupure : elle ne donne pas de cycle et $s$ est
gardée pendant elle. Un trou de `GAP_S = 600` s sans calcul relance l'observation et garde
les cycles, qui sont sauvegardés (`water_state.boiler_cycles`). Un relais adopte $s$ à un
nouveau cycle, une vanne quand elle varie de plus de 2 %. La limite de puissance du PI est
multipliée par $s$, et `learning_ratio` est divisé par elle : l'apprentissage compte
toujours la puissance délivrée pendant qu'il y a de la chaleur. Tant que les conversions
divisent, l'intégrale n'est maintenue que lorsqu'une pause a duré `SHORT_PAUSE_MAX_S`
(`LearningBlock.holds_integral`), et une pause plus courte n'arme aucun maintien de reprise.

Les états transitoires de rattrapage ne sont pas restaurés après reboot :

- tout `integral_hold_mode` temporaire est effacé.

Le redémarrage repart donc d'un état PI persistant utile, mais sans restaurer des états servo transitoires qui ne sont plus physiquement valides hors de leur session d'origine. Le timestamp mural de la dernière régulation active valide est persisté et n'est pas rafraîchi lorsque le mode HVAC est OFF. Si l'inactivité dépasse 96 heures, la mémoire PI du contrôleur est purgée à la reprise tandis que le modèle A/B appris reste disponible. Si le mode HVAC après un redémarrage diffère du mode du modèle persisté (HEAT versus COOL), l'intégrale est effacée. Lorsqu'une itération de régulation est ignorée parce que le capteur de température est absent ou que `guard_cut` est actif, le suivi du temps repart comme après un passage en OFF, afin que l'erreur ne soit pas intégrée sur la période ignorée.


### 4.4 Deadband, near-band et protections

`DeadbandManager` gère :

- une deadband symétrique avec hystérésis absolue (`DEADBAND_HYSTERESIS = 0.025`),
- une near-band asymétrique en chauffage ; en refroidissement, la near-band utilise la valeur configurée `near_band_deg` des deux côtés de la consigne,
- un calcul automatique de near-band en chauffage uniquement, si le modèle de réponse du mode et le modèle a/b sont exploitables : $NB = db + pente \cdot (L + cycle/2)$ avec $L$ le temps mort effectif $\theta + \tau_e/2$ au-dessus de la consigne et le retard de l'émetteur $\theta + \tau_e$ au-dessous ($3S/4$ et $S$ avec `dead time assumed`) ; `near_band_source` vaut `no response model` sans modèle de réponse,
- un repli sur les seuils configurés sinon.

Les protections complémentaires actuellement présentes sont :

- `SmartPIGuards` (chauffage uniquement, hors bootstrap et impulsions d'une calibration) : `guard_cut` force la sortie à 0 lorsque la température mesurée dépasse `setpoint + near_band_above` pendant que le chauffage est actif (en mode vanne, aussi tant que le thermostat commande une ouverture de vanne supérieure à 0, quel que soit l'état publié par le climate piloté), jusqu'à ce qu'elle redescende à ce seuil diminué du plus grand de `NEAR_BAND_HYSTERESIS_C = 0.05°C` et de `GUARD_RESET_STEPS = 1.5` pas de capteur observés (sans quoi une mesure qui oscille entre deux paliers autour du seuil relancerait la coupure, et le cycle, à chaque mesure). Pendant une coupure, la sortie reste à 0 (`I:OVERRIDE(guard_cut)`). Tant que le PI demande encore de la puissance, une intégrale positive suit les 0 % imposés par back-calculation, `d(Ki·I)/dt = −v/Ti` avec `v` la demande du PI et `Ti = Kp/Ki`, au plus un cycle par itération. Sa vitesse suit la demande, pas le dépassement : une intégrale qui porte plus que le besoin de chauffe redescend en quelques coupures, même quand la pièce dépasse à peine le seuil. Elle redescend jusqu'au point où elle seule maintiendrait la pièce au seuil de coupure diminué de `NEAR_BAND_HYSTERESIS_C` (`Ki·I/Kp`) ; en dessous, elle est conservée, de même que le besoin de chauffe qui reste après une baisse de consigne. Sans cela, un biais de l'intégrale restituait le même excès de puissance à chaque fin de coupure, et la pièce cyclait entre coupure et reprise. Le filtre de température, le détecteur de temps mort, la température publiée et l'apprentissage continuent de suivre la pièce. Le PI n'est pas calculé pendant une coupure : l'écart publié (`temperature.error`, `analysis.control.error_p`) est la consigne moins la température du calcul, l'anticipation publiée vaut `0` et `control.mode` vaut `heating cut above the setpoint` ; les termes d'écart internes et l'anticipation gardent leurs valeurs pour la fin de la coupure. La pièce refroidit alors sans chauffage, par exemple pendant toute la descente qui suit une baisse de consigne : c'est une fenêtre passive pour `b`. La gouvernance y voit une commande nulle hors de toute bande, et les fenêtres `a` sont bloquées (`skip: guard cut`). L'apprentissage reste contigu à la fin de la coupure ; `guard_kick` relance le cycle lorsque, dans la near-band, la température descend sous `setpoint - near_band_below` alors que la commande est inférieure à 99 %, et se réarme quand la température revient à ce seuil augmenté de la même marge que la coupure. En refroidissement, aucune des deux gardes n'agit et la near-band n'est pas calculée automatiquement. Pendant le bootstrap, le chauffage fonctionne entre ses propres seuils d'hystérésis et une garde en cours est relâchée,
- anti-windup à chaque tick sur la limite haute applicable (voir ci-dessous),
- `I:HOLD` explicite pendant le temps mort effectif après une reprise pour `window_resume` et `power_shedding_resume` en chauffage,
- `I:HOLD` avec source `vt_safety` pendant que le mode sécurité de Versatile Thermostat applique sa puissance par défaut à la place de la commande SmartPI,
- `I:HOLD` avec source `deadband_hysteresis_shell` tant que l'état de deadband hystérétique est actif et que l'erreur est hors de la deadband centrale, uniquement lorsque la vitesse de l'intégrale dans la bande morte est de 0 %,
- `I:HOLD` avec source `governance_sensor_invalid` tant qu'aucune température extérieure n'a été reçue (régime `DEGRADED`),
- `I:HOLD` avec source `calibration_recovery` après chaque impulsion de calibration jusqu'à ce que la pièce atteigne la consigne,
- `I:HOLD` avec source `heating_unavailable` tant que l'entité de chauffage indisponible est à `on` (`smartpi/learning_block.py`), puis le `I:HOLD` explicite `heating_unavailable_resume` sur le temps mort effectif compté depuis son retour à `off` (l'épisode de chauffe ou de refroidissement repart à cet instant), par le maintien de reprise ci-dessus. Ce maintien ne met pas la gouvernance en `HOLD` : les fenêtres d'apprentissage continuent au retour, de sorte qu'une fenêtre active peut couvrir des cycles marche/arrêt complets de l'entité même quand la chaleur revient chaque fois moins longtemps que le temps mort effectif,
- dans la deadband, l'intégrale avance à la part de sa vitesse donnée par le réglage **Vitesse de l'intégrale dans la bande morte** (25 % par défaut, `I:RUN(deadband)`). Dans la deadband centrale, elle est gelée (`I:FREEZE(deadband)`) à 0 % ou pendant un autre maintien, et P vaut 0 sauf si l'option **Terme proportionnel dans la bande morte** est activée.

L'anti-windup agit à chaque calcul, dans l'espace de demande linéaire, sur la limite haute applicable : `1`, ou l'image linéaire de `max_on_percent` lorsqu'elle est plus basse. Il comporte deux parties :

- intégration conditionnelle : l'intégrale cesse de croître lorsque la demande non contrainte dépasse la limite haute applicable. À moins de `NEAR_SETPOINT_UNWIND_STEPS = 1.5` pas de capteur observés de la consigne, une sortie saturée par rapport à l'erreur laisse tout de même l'intégrale revenir vers zéro, sans le franchir (`I:UNWIND(SAT_HI|SAT_LO)`), à condition que la sortie sans le terme proportionnel (`u_ff + Ki·I`) reste dans ses limites : avec un capteur quantifié, une mesure à un pas de la consigne sature la sortie par le seul terme proportionnel, et une intégrale bloquée combinée au gel de deadband maintiendrait un écart permanent. Une sortie tenue à sa limite par `u_ff + Ki·I` (par exemple à `max_on_percent`) conserve l'intégrale, qui porte alors le biais du modèle ;
- rétro-calculation : à chaque tick dont le mode intégral est `I:RUN`, `I:SKIP` ou `I:CLAMP`, l'excès de la sortie PI (`u_ff + u_pi`, bornée à `[0, 1]`) au-delà de l'image linéaire de `max_on_percent` corrige l'intégrale de `beta * excès / Ki`, avec `beta = dt / max(Kp/Ki, dt)` (constante de temps de poursuite égale à `Ti = Kp/Ki`). La correction ne déplace l'intégrale que vers zéro et s'arrête à zéro : un excès porté par le seul terme proportionnel n'entraîne jamais l'intégrale dans l'autre sens. L'intégrale reste bornée à `±2/Ki`. Seule l'intégrale change : `u_pi` conserve la décomposition qui a produit la commande.

Ne sont pas traités comme une saturation : la quantification de Versatile Thermostat et la rétention de vanne (`dpercent`, période), les durées minimales on/off et le limiteur de pente. Le comportement est symétrique en HEAT et COOL, n'utilise pas les accusés de commande de Versatile Thermostat et est identique avec les anciennes versions de Versatile Thermostat. Le diagnostic `aw_du` est la correction (excès, `<= 0`) appliquée au dernier tick.

Le calcul distingue aussi deux zones autour de la consigne :

- la deadband hystérétique, utilisée pour stabiliser l'état `in_deadband`,
- la deadband centrale réelle, définie par `abs(error_i) < deadband_c` une fois la constante de temps de la pièce fiable, où P vaut 0 (ou est réduit, avec l'option du terme proportionnel) et où l'intégrale est gelée lorsque sa vitesse dans la bande morte est de 0 %.

Cette séparation évite de garder P à 0 uniquement parce que l'hystérésis maintient encore l'état de deadband alors que l'erreur a déjà quitté la deadband configurée. La vitesse réduite de l'intégrale s'applique aux deux zones.

---

## 5. Architecture logicielle

### 5.1 Orchestrateurs

| Fichier                   | Classe           | Rôle                                                                     |
| ------------------------- | ---------------- | ------------------------------------------------------------------------ |
| `algo.py`                 | `SmartPI`        | façade algorithmique, orchestration complète                             |
| `handler.py`              | `SmartPIHandler` | pont Home Assistant : timer périodique, services, attributs              |
| `state_store.py`          | `SmartPIStateStore` | persistance Home Assistant (`Store`) de l'état de l'algorithme        |

### 5.2 Modules `smartpi/` réellement utilisés

| Module                 | Rôle principal                                           |
| ---------------------- | -------------------------------------------------------- |
| `const.py`             | constantes, enums, matrice de gouvernance                |
| `ab_estimator.py`      | estimation de pente et `ABEstimator`                     |
| `deadtime_estimator.py` | `DeadTimeEstimator` et débuts d’épisode actif |
| `ab_aggregator.py`     | agrégation médiane ou médiane pondérée des mesures `a/b` |
| `ab_drift.py`          | détection et recentrage de dérive persistante sur `a/b`, avec une séquence de candidats par canal |
| `learning_window.py`   | gestion des fenêtres d'apprentissage et de leurs gardes  |
| `ab_window_balance.py` | bilan intégral des fenêtres sans pente robuste et pools `a/b` |
| `power_steps.py`       | `PowerSteps` : échelons de puissance de l'apprentissage de a/b (épisodes, phases de chauffe), puissance délivrée et portes de stabilisation issues du modèle de réponse |
| `peak_search.py`       | recherche du pic de température après une coupure |
| `sensor_step.py`       | pas de la sonde, lu sur la dernière heure d'échantillons (plus petit changement qui revient) |
| `measure_event.py`     | détecteur des événements de mesure et enregistrement de la puissance et des températures |
| `event_reading.py`     | lecture des événements du bootstrap et des impulsions, valeurs retenues par mode ; lecteur de chaque événement pour le modèle de réponse |
| `measure_pulse.py`     | impulsions de mesure du démarrage direct                 |
| `event_fit.py`         | ajustement de la réponse de la pièce à un événement de chauffe, et ajustement par profils du modèle de réponse (travaux d'arrière-plan) |
| `response_model.py`    | temps mort et retard de l'émetteur par mode, publiés seulement |
| `temperature_history.py` | historique brut et filtré de la température de la pièce lu par l'apprentissage |
| `starting_values.py`   | valeurs de départ de `a` et `b`, relâchement et crédit de montée en charge |
| `learning_start.py`    | début de l'apprentissage (phase de l'algorithme, source de la commande, transmission des valeurs retenues) |
| `learning_block.py`    | blocage de l'apprentissage : pause du service et de l'entité de perturbation ; entité de chauffage indisponible : puissance délivrée nulle pour l'apprentissage, intégrale maintenue |
| `heat_share.py`        | part du temps avec chaleur sur les courtes pauses d'une chaudière, qui divise la commande d'un émetteur à eau chaude avec sonde |
| `learning_outcomes.py` | compteurs bornés des issues de fenêtres d'apprentissage  |
| `gains.py`             | calcul et gel des gains                                  |
| `controller.py`        | PI discret, anti-windup, maintien, hystérésis, transferts d'intégrale |
| `deadband.py`          | deadband et near-band                                    |
| `setpoint.py`          | consigne de régulation et état du boost |
| `anticipation.py`      | horizon et correction de l'anticipation de la température mesurée (chauffage et refroidissement) |
| `resume_hold.py`       | maintien I:HOLD pendant le temps mort effectif après un démarrage de chauffe (`control.in_deadtime_window`) et après reprise de fenêtre, de délestage ou de chauffage indisponible, plancher d'erreur résiduelle |
| `feedforward.py`       | calcul de `u_ff1`, gain FF signé `b/a`, facteur de montée en charge, transfert d'un saut de calibration dans l'intégrale |
| `ff_ab_confidence.py`  | politique de confiance sur `a/b`                         |
| `governance.py`        | décisions de gel                                         |
| `calibration.py`       | calibration : demandes, limites des impulsions, fin sur le modèle de réponse, règle de correction, résumé publié |
| `guards.py`            | `guard_cut` et `guard_kick`                              |
| `restart_bridge.py`    | décision unique de pontage ou non d'un redémarrage, consultée par chaque composant, et contexte du dernier calcul |
| `quiet_periods/`       | obscurité d'après la position de la maison (`astral`), plateaux, séquences de baisse de consigne, épisodes, clés et début régulé des périodes calmes |
| `room_history/`        | `RoomHistoryManager` : les signaux de 7 jours dont le modèle de pièce a besoin (températures intérieure et extérieure, consigne, fronts du chauffage, intervalles invalides), le catalogue des périodes calmes, son propre stockage et le balayage solaire quotidien |
| `diagnostics.py`       | payload canonique des diagnostics live                  |
| `diagnostic_history.py` | enveloppe versionnée et séries Recorder stables         |
| `tint_filter.py`       | filtrage adaptatif de la température intérieure          |
| `timestamp_utils.py`   | conversion monotonic / wall-clock                        |

### 5.3 Composition interne de `SmartPI`

Les composants instanciés par `SmartPI.__init__()` sont notamment :

```python
self.gov = SmartPIGovernance(name)
self.sp_mgr = SmartPISetpointManager(name)
self.ctl = SmartPIController(name)
self.est = ABEstimator()
self.learn_win = LearningWindowManager(name)
self.deadband_mgr = DeadbandManager(name, near_band_deg)
self.gain_scheduler = GainScheduler(name)
self.tint_filter = AdaptiveTintFilter(name, enabled=ENABLE_ADAPTIVE_TINT_FILTER)
self.resume_hold = ResumeDeadtimeHold()
self.dt_est = DeadTimeEstimator()
self.guards = SmartPIGuards()
self._ab_confidence = ABConfidence()
self._ff_step = LearnedStepTransfer()
```

### 5.4 Persistance actuelle

Le payload actuel de `SmartPI.save_state()` contient notamment :

```python
{
    "version": 2,
    "learning_enabled": ...,
    "last_active_wall_ts": ...,
    "est_state": {...},
    "dt_est_state": {...},
    "gov_state": {...},
    "ctl_state": {...},
    "sp_mgr_state": {...},
    "lw_state": {...},
    "db_state": {...},
    "gs_state": {...},
    "guards_state": {...},
    "tint_filter_state": {...},
    "hysteresis_output": {...},  # bootstrap uniquement
    "measure_events": {...},  # enregistrement de la puissance et des températures (3.7)
    "event_reading": {...},  # lectures en cours et valeurs retenues (3.7)
    "calibration": {...},  # calibration en cours ou dernière (3.7)
    "restart": {...},  # dernier calcul, puissance engagée (pontage du redémarrage)
}
```

La boucle de régulation planifie au plus une écriture différée de ce payload par fenêtre de cinq minutes ; Home Assistant vide une écriture en attente à l'arrêt. Les services et la suppression de l'entité écrivent immédiatement un snapshot.

Les timestamps d'événements passés (historiques de température, début d'une calibration, période passive et épisode des échelons de puissance) sont persistés en temps mural et reconvertis en horloge monotonic au chargement, afin de conserver leur position dans le passé après un redémarrage ; en particulier, la limite de 48 heures d'une calibration continue de s'écouler après un redémarrage.

L'historique de la pièce conserve son propre stockage (version d'état 3) : l'historique, le catalogue des périodes calmes avec leurs clés et la position de la maison avec laquelle le catalogue a été trouvé. Un changement de position de la maison oublie le catalogue. Une version plus récente est ignorée. Il a besoin de numpy et de scipy (sans eux rien n'est enregistré et le modèle de pièce affiche `numerical libraries unavailable`), n'enregistre rien en mode vanne (le modèle de pièce affiche `valve heaters are not supported yet`), et n'a aucune période calme sans position de la maison. Seul le modèle de pièce le lit ; la régulation ne lit ni l'historique ni le catalogue.

Le modèle de pièce conserve son propre stockage (version d'état 2) : paramètres publiés et leurs candidats, fenêtres et enregistrements indexés par leur dernière période calme, état de l'observateur avec la perturbation des périodes et les sous-pas en attente d'une période, bilan thermique en vigueur avec le dernier jour calculé, et heure de la dernière tâche d'identification. Une version plus récente est ignorée.

#### Redémarrages

Versatile Thermostat n'envoie aucune commande au chauffage lorsque l'intégration est déchargée ou que Home Assistant s'arrête, ni au démarrage en chauffe ou en refroidissement avant son premier cycle : sur un arrêt court, le chauffage garde son dernier état commandé. Un tel arrêt n'est qu'un trou de quelques échantillons. `restart_bridge.py` décide une seule fois, au premier calcul d'un thermostat prêt (une consigne et une température intérieure sont disponibles) après un chargement, si le redémarrage est **ponté**. Jusque-là le redémarrage reste en attente : une sonde qui rapporte quelques secondes après le chargement ne l'empêche pas, et la durée d'arrêt est mesurée jusqu'au calcul qui décide. Toutes les conditions suivantes doivent être réunies :

- la durée d'arrêt, sur l'horloge murale, depuis le plus ancien dernier calcul des stockages (l'algorithme et, avec l'option modèle de pièce activée, l'historique de la pièce et le modèle de pièce) jusqu'au premier calcul, est au plus `RESTART_BRIDGE_MAX_GAP_S = 600 s` ; un stockage écrit longtemps avant l'arrêt (une écriture différée perdue lors d'un plantage) rend la durée d'arrêt longue ;
- le mode HVAC est le même au dernier calcul et au premier, HEAT ou COOL, et la configuration du cycle (durée de cycle, délais minimaux de marche et d'arrêt, mode vanne) est la même ;
- l'état de l'actionneur a été sauvegardé : la puissance engagée dans le stockage de l'algorithme et, en HEAT, aussi l'état du cycle de chauffe dans l'historique de la pièce et le dernier calcul du modèle de pièce, pour les stockages qui contiennent des données ;
- SmartPI avait la main au dernier calcul et l'a au premier : ni fenêtre ouverte, ni délestage, ni mode sécurité, ni commande remplacée, ni état inconnu (après le redémarrage, l'état de la fenêtre, du délestage et de la sécurité du thermostat est lu avant toute commande) ;
- la première température intérieure passe la règle de saut de l'historique de la pièce (un saut de plus de `0.5 °C` à plus de `20 °C/h` n'est pas physique) par rapport à la dernière, datée de son dernier changement ;
- l'horloge murale n'a pas sauté (pas de durée d'arrêt négative, pas de dernier calcul d'un stockage dans le futur).

Pendant que le redémarrage attend la température intérieure, un calcul avec une
consigne garde la commande engagée avant l'arrêt au lieu de forcer 0 : le chauffage
a conservé cette commande pendant l'arrêt, et la couper pour une sonde qui rapporte
quelques secondes plus tard interromprait la chauffe. La commande est gardée tant que
chaque règle ci-dessus qui ne lit pas la température intérieure est remplie au
calcul courant : l'arrêt et l'attente ensemble durent `RESTART_BRIDGE_MAX_GAP_S` au plus.
Sinon, la sortie vaut 0 comme pour tout capteur absent, et reste à 0 jusqu'à l'arrivée
de la température. Un redémarrage dont la sortie a été forcée à 0 pendant l'attente
n'est pas ponté (`indoor temperature unknown` lorsqu'aucune autre règle ne le refuse) :
le chauffage n'a pas conservé son état.

Chaque composant consulte cette décision ; aucun ne décide seul. L'état transitoire dont chaque composant a besoin est sauvegardé avec elle (en temps mural) et reste en attente jusqu'à la décision.

| Composant | Redémarrage ponté | Autre redémarrage |
|---|---|---|
| Puissance engagée | restaurée (le chauffage l'a conservée) ; le premier calcul couvre la durée d'arrêt avec elle | 0 jusqu'à la première commande appliquée |
| Suivi du temps | le premier calcul couvre la durée d'arrêt, sans le gel de l'apprentissage d'un cycle ; la mise en forme de la consigne repart encore de la consigne brute pendant ce cycle | premier calcul d'une nouvelle session, apprentissage gelé pendant un cycle |
| Détection du temps mort | la détection en cours reprend (3.6) | abandonnée, durée minimale OFF comptée depuis le chargement |
| Fenêtre d'apprentissage a/b | la fenêtre en cours reprend avec ses accumulateurs ; son segment de bilan intégral recommence | effacée |
| Échelons de puissance (apprentissage a/b) | période passive, épisode et historique des commandes repris (3.7) | période passive abandonnée et marquée comme non observée depuis sa coupure, épisode compté comme terminé, historique des commandes recommencé |
| Lectures de mesure | l'enregistrement, les lectures en cours et le repos ou la phase du détecteur (chauffage) reprennent (3.7) | les lectures en cours se terminent, l'enregistrement est abandonné, les valeurs retenues restent |
| Lectures du modèle de réponse | l'enregistrement et les lectures en cours reprennent (3.7) | les lectures en cours se terminent, l'enregistrement est abandonné, le modèle reste |
| Coupure de surchauffe (chauffage seulement) | une coupure en cours à l'arrêt continue jusqu'au seuil de relâche habituel | relâchée |
| Sortie tout-ou-rien du bootstrap | reprise dans la bande (3.1) | repart à 0 |
| Historique de la pièce (HEAT uniquement ; en COOL comme un autre redémarrage) | la durée d'arrêt est un échantillon manquant (pas d'intervalle invalide) ; l'état du chauffage à l'arrêt est tenu jusqu'à la première commande qui suit, sans aucun front | la période de chauffe est close au dernier calcul, et seule la durée d'arrêt est invalide |
| Modèle de pièce (HEAT uniquement ; en COOL comme un autre redémarrage) | la commande appliquée à l'arrêt est tenue pendant la durée d'arrêt ; l'état est propagé à travers elle et les prévisions en cours se poursuivent | le chauffage est considéré comme éteint d'après l'état sauvegardé, l'incertitude est rouverte et les prévisions en cours sont abandonnées |

L'état du chauffage à l'arrêt est celui de l'écriture du stockage : un rechargement écrit les stockages au déchargement, et Home Assistant écrit les stockages en attente à son arrêt. Une période de chauffe prévue pour se terminer avant l'arrêt est terminée ; un chauffage allumé à l'arrêt reste allumé jusqu'à la première commande après le redémarrage.

Un redémarrage non ponté n'exclut de l'historique de la pièce que sa durée d'arrêt (du dernier calcul au premier), et non une marge autour : l'état de l'actionneur pendant la durée d'arrêt est inconnu, mais les observations avant et après sont valides.

L'historique de la pièce garde un repère de chaque redémarrage (dernier calcul, premier calcul, ponté) dans `restarts`, afin que les règles ultérieures voient encore un redémarrage qui n'a laissé aucun intervalle invalide. Le modèle de pièce a sa limite de reprise de 3 heures.

`control.last_restart` publie la décision de la session courante (5.5).

Les pools de bilan intégral et les compteurs d'issues de fenêtres ne sont pas
persistés : ils repartent vides à chaque démarrage. Les observations des mesures de
`a` et de `b` sont persistées avec l'état de l'estimateur.

La puissance appliquée qui alimente le temps mort, l'historique de la pièce et le modèle de pièce vient des reçus de commande appliquée du scheduler de cycles de Versatile Thermostat (`AppliedCommandReceipt` de `vtherm_api`) : un reçu pour chaque commande qu'il applique réellement, un reçu `cycle_start` à chaque début de cycle maître et un reçu `update` pour chaque position de vanne appliquée en cours de cycle. Le reçu donne la puissance actionneur appliquée, convertie dans l'espace linéaire du modèle. SmartPI ne tague pas ses requêtes : il lit seulement les reçus.

Sans prise en charge des reçus par Versatile Thermostat, SmartPI engage la puissance indiquée par le callback de début de cycle, ou l'ouverture de vanne publiée en mode vanne (relue après une mise à jour en cours de cycle). Une mise à jour de vanne sans ouverture publiée n'engage rien.

### 5.5 Diagnostics publiés

`diagnostics.py` expose les vues algorithmiques et live canoniques :

- `SmartPI.get_published_diagnostics()` : renvoie le payload `live` canonique du capteur de diagnostic dédié,
- `build_published_diagnostics()` : la fonction qui construit ce payload.

`diagnostic_history.py` enveloppe ce payload dans `schema_version`, `live` et le
bloc stable de trente-quatre séries `history`. Les entités normales excluent `live` du
Recorder ; la sous-classe debug l'enregistre directement. Le mode debug ne fait que sélectionner la classe de capteur enregistrée ; il n'ajoute pas de second bloc de diagnostic.

`control.last_restart` donne la décision sur le redémarrage de la session courante : `bridged`, la durée d'arrêt `downtime_s` (en secondes, `null` lorsque l'horloge a sauté ou que rien n'a été sauvegardé) et, pour un redémarrage non ponté, la `reason` en mots simples. Il vaut `null` avant le premier calcul d'un thermostat restauré depuis un stockage, et pour un thermostat sans état sauvegardé.

`learning.start` est un résumé simple du démarrage de l'apprentissage (`mode`,
`pulses_done`, `pulse`, `values_kept`, `values_kept_at`, `kept_a`, `kept_b`,
`kept_lag_s`), construit par `LearningStart.public()` pour le mode dans lequel se
trouve le modèle. Les états d'impulsion y sont traduits (`none`, `rest`,
`full power`, `stop`).

`analysis.learning.learn_ok_count` et `learn_skip_count` sont des compteurs
d'exécution relatifs au processus Home Assistant courant. Les compteurs
persistés du modèle restent internes et servent aux décisions de qualité du
modèle et de warm-up. `analysis.learning.window_outcomes_24h` liste, pour `a` et
pour `b`, les huit motifs de fermeture de fenêtre les plus fréquents des
dernières 24 heures sous forme de paires `[motif, nombre]` (valeurs numériques
retirées des motifs ; les événements des pools sont préfixés par `pool:`).
`analysis.learning.balance_pool` donne le nombre de segments en attente de
chaque pool et le pas de capteur utilisé pour leur incertitude ; ces valeurs
sont propres à la session Home Assistant courante.

---

## 6. Constantes importantes

### 6.1 Apprentissage

| Constante                      | Valeur |
| ------------------------------ | ------ |
| `AB_HISTORY_SIZE`              | `31`   |
| `AB_MIN_SAMPLES_B`             | `5`    |
| `AB_MIN_SAMPLES_A`             | `5`    |
| `AB_MIN_SAMPLES_A_CONSISTENT`  | `4`    |
| `AB_A_CONSISTENT_MAX_REL_MAD`  | `0.10` |
| `AB_A_SOFT_GATE_MIN_B`         | `5`    |
| `AB_CONFIDENCE_MIN_SAMPLES_A`  | `11`   |
| `AB_CONFIDENCE_MIN_SAMPLES_B`  | `11`   |
| `AB_B_CONVERGENCE_MIN_SAMPLES` | `11`   |
| `AB_B_CONVERGENCE_MIN_BHIST`   | `5`    |
| `AB_B_CONVERGENCE_MAD_RATIO`   | `0.30` |
| `AB_B_CONVERGENCE_RANGE_RATIO` | `0.10` |
| `DT_DERIVATIVE_MIN_ABS`        | `0.05` |
| `OLS_MIN_JUMPS`                | `3`    |
| `OLS_MIN_SPAN_STEPS`           | `1.5`  |
| `OLS_SPAN_MIN_STEP_C`          | `0.05` |
| `OLS_T_MIN`                    | `2.5`  |
| `DT_MAX_MIN`                   | `240`  |
| `U_OFF_MAX`                    | `0.05` |
| `U_ON_MIN`                     | `0.20` |
| `AB_BALANCE_MAX_REL_UNC`       | `0.25` |
| `AB_BALANCE_MIN_SEGMENT_MIN`   | `15`   |
| `AB_BALANCE_MIN_RESOLUTION_C`  | `0.05` |
| `AB_BALANCE_DEFAULT_RESOLUTION_C` | `0.1` |
| `AB_BALANCE_POOL_MAX_SEGMENTS` | `12`   |
| `RESPONSE_LAG_HISTORY`         | `7`    |
| `RESPONSE_LAG_MIN_ESTIMATES`   | `3`    |
| `RESPONSE_LAG_RESOLVE_EPISODES` | `4`   |
| `RESPONSE_LAG_PHASE_MIN_OFF_S` | `600` |
| `RESPONSE_LAG_MODEL_CHANGE_REL` | `0.5` |
| `RESPONSE_LAG_U_TOL`           | `0.05` |
| `RESTART_BRIDGE_MAX_GAP_S` (`RESPONSE_LAG_RESTART_MAX_GAP_S`) | `600` |
| `AB_SETTLE_ACTIVE_CAP_FRAC`    | `0.5`  |

### 6.2 Régulation

| Constante                     | Valeur  |
| ----------------------------- | ------- |
| `KP_SAFE`                     | `0.55`  |
| `KI_SAFE`                     | `0.010` |
| `GAIN_TI_LAMBDA_FACTOR`       | `4.0`   |
| `NEAR_SETPOINT_UNWIND_STEPS`  | `1.5`   |
| `RECOVERY_ERROR_FLOOR_DEADBAND_RATIO` | `2.0` |
| `ANTICIPATION_MAX_C` | `1.0` |
| `ANTICIPATION_MIN_WINDOW_S` | `600` |
| `ANTICIPATION_MAX_WINDOW_S` | `1800` |
| `GUARD_RESET_STEPS`           | `1.5`   |
| `MAX_STEP_PER_MINUTE`         | `0.25`  |
| `SETPOINT_BOOST_RATE`         | `0.50`  |
| `SMARTPI_RECALC_INTERVAL_SEC` | `60`    |
| `LEARNING_PAUSE_RESUME_MIN`   | `20`    |

### 6.3 Bandes et consigne

| Constante                  | Valeur  |
| -------------------------- | ------- |
| `DEFAULT_DEADBAND_C`       | `0.05`  |
| `DEADBAND_HYSTERESIS`      | `0.025` |
| `DEFAULT_NEAR_BAND_DEG`    | `0.40`  |
| `NEAR_BAND_TAPER_KP_MIN`   | `0.75`  |
| `NEAR_BAND_TAPER_KI_MIN`   | `0.45`  |
| `SETPOINT_BOOST_THRESHOLD` | `0.3`   |
| `SETPOINT_BOOST_ERROR_MIN` | `0.3`   |

### 6.4 Calibration

| Constante                         | Valeur    |
| --------------------------------- | --------- |
| `CALIBRATION_MAX_S`               | `172800`  |
| `CALIBRATION_MIN_INTERVAL_S`      | `86400`   |
| `CALIBRATION_CORRECT_REL`         | `0.30`    |
| `CALIBRATION_CORRECT_B`           | `False`   |
| `CALIBRATION_OWN_RECENT`          | `3`       |
| `CALIBRATION_START_OVER_C`        | `0.2`     |
| `CALIBRATION_GAP_MIN_S`           | `3600`    |
| `CALIBRATION_GAP_MAX_S`           | `21600`   |
| `CALIBRATION_REST_EXTRA_S`        | `1200`    |
| `CALIBRATION_HEAT_MIN_S`          | `7200`    |
| `CALIBRATION_STEP_MAX_S`          | `14400`   |
| `CALIBRATION_DEPTH_CAP_C`         | `0.8`     |
| `CALIBRATION_FALL_WINDOW_S`       | `900`     |

`CALIBRATION_MAX_S` est dans `const.py`, les autres dans `calibration.py`. Pour le reste, les impulsions d'une calibration utilisent les constantes des impulsions de mesure (`measure_pulse.py`). `CALIBRATION_MIN_INTERVAL_S` ne conditionne que la calibration automatique (il compte depuis la fin de la dernière calibration non annulée).

### 6.5 Moment des impulsions et calibration automatique

| Constante                     | Valeur   | Module                |
| ----------------------------- | -------- | --------------------- |
| `QUIET_STABLE_S`              | `3600`   | `pulse_timing.py`     |
| `QUIET_DAYS`                  | `2`      | `pulse_timing.py`     |
| `WINDOW_MIN_S`                | `10800`  | `pulse_timing.py`     |
| `WINDOW_MAX_S`                | `21600`  | `pulse_timing.py`     |
| `WINDOW_LAG_FACTOR`           | `6`      | `pulse_timing.py`     |
| `LOG_KEEP_S`                  | `259200` | `pulse_timing.py`     |
| `LOG_MAX`                     | `256`    | `pulse_timing.py`     |
| `LOG_GAP_S`                   | `3600`   | `pulse_timing.py`     |
| `AUTO_CALIBRATION_WAIT_S`     | `259200` | `auto_calibration.py` |
| `AUTO_CALIBRATION_ATTEMPTS`   | `3`      | `auto_calibration.py` |
| `AUTO_CALIBRATION_RETRY_S`    | `72000`  | `auto_calibration.py` |

---

## 7. Gouvernance Safety-First

La matrice réellement utilisée dans `const.py` est :

| Régime           | Thermique (`a/b`) | Gains              |
| ---------------- | ----------------- | ------------------ |
| `WARMUP`         | `ADAPT_ON`        | `FREEZE`           |
| `EXCITED_STABLE` | `ADAPT_ON`        | `ADAPT_ON`         |
| `NEAR_BAND`      | `ADAPT_ON`        | `ADAPT_ON`         |
| `DEAD_BAND`      | `HARD_FREEZE`     | `HARD_FREEZE`      |
| `SATURATED`      | `ADAPT_ON`        | `FREEZE`           |
| `HOLD`           | `HARD_FREEZE`     | `SOFT_FREEZE_DOWN` |
| `PERTURBED`      | `HARD_FREEZE`     | `HARD_FREEZE`      |
| `DEGRADED`       | `HARD_FREEZE`     | `HARD_FREEZE`      |

Cette gouvernance est centrale :

- elle empêche d'apprendre sur des données jugées polluées,
- elle évite de faire bouger les gains dans des régimes peu informatifs,
- elle laisse malgré tout l'apprentissage thermique actif dans certains régimes contraints comme `SATURATED`.

La matrice pilote uniquement la mise à jour des gains et l'apprentissage thermique. Une transition de régime (`REGIME_TRANSITION`) gèle les gains et l'apprentissage mais ne maintient pas l'intégrale. L'intégrale n'est maintenue que par les sources listées dans les protections de la section 4 (deadtime, phases de reprise, `vt_safety`, `calibration_recovery`) et par deux sources liées à la gouvernance : `deadband_hysteresis_shell` (état de deadband hystérétique actif, erreur hors de la deadband centrale, vitesse de l'intégrale dans la bande morte à 0 %) et `governance_sensor_invalid` (régime `DEGRADED` avant la réception d'une première température extérieure). Lorsque la sonde extérieure cesse de fournir des valeurs après une première valeur, le régime est `DEGRADED` : les gains et l'apprentissage thermique restent gelés, l'intégrale continue d'intégrer, et la chaîne de commande utilise la dernière température extérieure valide.

---

## 8. Références

1. **Astrom K.J. et Hagglund T.**, travaux sur la régulation PID et l'usage de modèles FOPDT.
2. **Sundaresan K.R. et Krishnaswamy P.R.**, estimation des paramètres de délai et de constante de temps.
3. Régression **OLS** avec test t de Student pour la validation de pente.
