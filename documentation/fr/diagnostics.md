# Diagnostics SmartPI

SmartPI expose un capteur de diagnostic Home Assistant dédié. Son état indique
la phase de régulation courante et ses attributs suivent le schéma version 2.

Tant que le premier modèle n'est pas publié, l'état, `live.control.phase`,
`live.learning.stage` et `live.model.confidence` nomment le démarrage de l'apprentissage :

| Démarrage | État | `control.phase` | `learning.stage` | `model.confidence` |
|---|---|---|---|---|
| Amorçage | `bootstrap_hysteresis` | `Hysteresis` | `bootstrap` | `ab_bootstrap` |
| Démarrage direct | `learning_pulses` | `Learning` | `measurement pulses` | `ab_learning` |

Ensuite les deux démarrages publient les mêmes valeurs (`stable` ou `calibration`,
`Stable` ou `Calibration`, `learning`, `monitoring` ou `degraded`, `ab_ok`,
`ab_degraded` ou `ab_bad`).

## Enveloppe des attributs

```yaml
schema_version: 2
live:     # Diagnostics live complets
history:  # Contrat stable des séries temporelles
```

`live` est la source des dashboards, des cartes Markdown et de l'analyse
interactive. Son contenu est identique en mode normal et en mode debug.
`history` contient uniquement les valeurs destinées aux graphiques historiques.

Il n'existe pas de bloc d'attribut `debug` séparé.

## Profils Recorder

Le mode normal exclut l'attribut `live` complet du Recorder Home Assistant.
Seuls `schema_version`, l'état du capteur et `history` sont conservés.

Le mode debug enregistre `live` et `history`. Le contenu n'est pas dupliqué
dans `history` : le contrat historique reste identique dans les deux modes. Le
mode debug change donc la conservation, pas la publication.

Le bloc `history` contient ces trente-quatre séries :

| Chemin sous `history` | Signification |
|---|---|
| `temperature.indoor` | Température intérieure |
| `temperature.anticipated` | Température intérieure plus la correction d'anticipation : la température lue par les erreurs proportionnelle et intégrale |
| `temperature.integral_error` | État de l'intégrale (°C·min) ; `ki × integral_error` est sa part de la commande (0 à 1) |
| `temperature.setpoint` | Consigne utilisée par la régulation ; `null` avant le premier calcul |
| `temperature.outdoor` | Température extérieure lue par la régulation |
| `temperature.integral_mode` | État de l'intégrale au dernier calcul, comme dans `live.temperature.integral_mode` |
| `control.kp` | Gain proportionnel |
| `control.ki` | Gain intégral |
| `control.phase` | Phase de régulation, comme dans `live.control.phase` |
| `control.anticipation_horizon_s` | Horizon d'anticipation en secondes (le retard de l'émetteur lu par l'anticipation) |
| `power.applied_percent` | Commande appliquée après les contraintes de sortie |
| `power.command_percent` | Commande demandée avant les effets de l'actionneur |
| `power.pi_percent` | Contribution PI |
| `power.p_percent` | Terme proportionnel du régulateur (pourcentage de la commande totale) |
| `power.i_percent` | Terme intégral du régulateur (pourcentage de la commande totale) |
| `power.ff_percent` | Contribution feed-forward |
| `model.a` | Gain de chauffe appris |
| `model.b` | Coefficient de déperdition appris |
| `model.effective_dead_time_s` | Temps mort effectif du modèle de réponse, en secondes (le temps mort plus la moitié du reste du retard de l'émetteur, voir le [glossaire](./vtherm_smartpi.md#glossaire)) ; les maintiens de l'intégrale, la bande proche au-dessus de la consigne et les impulsions de calibration le lisent |
| `model.dead_time_s` | Temps mort du modèle de réponse, en secondes ; `null` sans modèle de réponse |
| `model.response_time_constant_s` | Constante de temps de réponse du modèle de réponse, en secondes : le reste du retard de l'émetteur après le temps mort ; `null` sans modèle de réponse |
| `governance.regime` | Régime thermique, comme dans `live.governance.regime` |
| `learning.stage` | Étape d'apprentissage, comme dans `live.learning.stage` |
| `learning.block_reason` | Raison pour laquelle l'apprentissage est bloqué, `null` s'il ne l'est pas |
| `learning.last_reason` | Raison de la dernière décision d'apprentissage, comme dans `live.learning.last_reason` |
| `calibration.state` | État de la calibration, comme dans `live.calibration.state` |
| `water.water_temperature` | Température d'eau filtrée du chauffage à eau chaude ; `null` sans lui |
| `water.heat_output_factor` | Part de la puissance de référence que l'émetteur délivre à la température d'eau (1 quand la puissance n'est pas divisée) |
| `water.heat_time_share` | Part du temps avec chaleur sur les courtes pauses de la chaudière (1 sans pause) |
| `feedforward.source` | Source de la puissance de maintien, comme dans `live.feedforward.source` (toujours `learned model`) |
| `room_model.a` | Réponse de chauffe du modèle de pièce, dans les unités de `model.a` ; `null` avant une publication |
| `room_model.b_eq` | Déperdition statique du modèle de pièce, dans les unités de `model.b` ; `null` avant une publication |
| `room_model.forecast_error_1h_c` | Racine de l'erreur quadratique moyenne des prévisions à 1 h sur les 7 derniers jours (°C) |
| `room_model.forecast_error_12h_c` | Idem pour les prévisions à 12 h (°C) |

Les séries sont toujours présentes et valent `null` lorsque le bloc correspondant n'est pas calculé.
La commande appliquée ne mesure pas la chaleur délivrée.

## Diagnostics live

Le bloc `live` est organisé par responsabilité :

| Bloc | Contenu |
|---|---|
| `control` | Phase, mode, gains (`kp`, `ki`), temps intégral effectif `ti_min` (minutes), saturation, bandes de régulation et dernier redémarrage (`last_restart`) |
| `power` | Puissances du cycle courant et suivant, PI/FF, limites et puissance appliquée |
| `temperature` | Températures intérieure/extérieure, température anticipée (`anticipated` : température intérieure plus la correction d'anticipation), erreurs et état de l'intégrale |
| `model` | Modèle A/B, confiance, constante de temps de la pièce, temps mort après un démarrage et modèle de réponse |
| `learning` | Étape d'apprentissage, bootstrap, mises à jour acceptées, dérive et démarrage de l'apprentissage (`start`) |
| `governance` | Régime thermique et décision de mise à jour du modèle |
| `feedforward` | Source de la puissance de maintien et source de bande morte |
| `setpoint` | État du boost de consigne |
| `calibration` | La calibration en cours ou la dernière : état, impulsions, résultat, réponse confirmée, réponses lues, lecture de la vitesse de chauffe, dernière demande, temps mort mesuré, lecture, valeurs en usage et corrections |
| `analysis` | Champs avancés utilisés par les cartes de diagnostic fournies |
| `valve` | Réglages de vanne Versatile Thermostat vus par SmartPI, `null` hors mode vanne |
| `room_model` | Modèle de pièce (option expérimentale, absent tant qu'elle est désactivée) |
| `water` | Chauffage à eau chaude : mode, type d'émetteur, température d'eau, facteur de puissance de l'émetteur et état « eau trop froide » |
| `summary` | Synthèse en clair pour les tableaux de bord : étape de l'apprentissage, progression, activité en cours et ce que l'apprentissage attend |

Les champs les plus utiles en un coup d'œil :

| Chemin sous `live` | Signification |
|---|---|
| `model.deadtime_heat_s`, `model.deadtime_heat_reliable` | Temps mort après un démarrage en secondes (médiane des dernières détections) et s'il est fiable ; `deadtime_cool_*` les remplacent en COOL |
| `model.tau_min`, `model.tau_reliable` | Constante de temps de la pièce, `1/b`, en minutes (`9999` tant qu'elle n'est pas fiable), et si elle est fiable |
| `power.p_percent`, `power.i_percent` | Termes proportionnel et intégral de `pi_percent`, en % de la commande totale : `pi_percent` est leur somme (à l'arrondi près) ; les trois gardent leur dernière valeur tant que le PI ne régule pas (amorçage, impulsions de mesure) et valent 0 quand la sortie est forcée à l'arrêt |
| `temperature.setpoint` | Consigne utilisée par la régulation ; `null` avant le premier calcul |
| `power.current_cycle_percent`, `power.next_cycle_percent` | Puissance engagée pour le cycle en cours et puissance demandée pour le cycle suivant, en % |
| `power.fine_valve_modulation_active` | `true` tant que la modulation fine de la vanne choisit l'ouverture envoyée à la vanne ; `power.next_cycle_percent` est alors l'ouverture choisie (l'une des deux ouvertures autour de la demande), tandis que `power.linear_next_cycle_percent` reste la demande de la régulation |
| `control.in_deadband`, `control.in_near_band` | `true` tant que la pièce est dans la bande morte, dans la near-band |
| `control.in_deadtime_window` | `true` tant que l'intégrale est figée pendant le temps mort effectif qui suit un démarrage du chauffage |
| `control.saturation_state` | `NO_SAT`, `SAT_HI` (limite haute atteinte) ou `SAT_LO` (limite basse atteinte) |
| `temperature.integral_mode` | État de l'intégrale au dernier calcul (par exemple `I:RUN`, `I:RUN(deadband)`, `I:HOLD`, `I:FREEZE(deadband)`) |
| `temperature.integral_hold_mode` | `none`, ou le maintien qui suit une reprise : `window_resume`, `power_shedding_resume`, `heating_unavailable_resume` |
| `analysis.control.deadband_integral_percent` | Vitesse de l'intégrale dans la bande morte, en % de sa vitesse normale (réglage **Vitesse de l'intégrale dans la bande morte** ; 0 = figée) |
| `analysis.control.deadband_proportional` | `true` quand la branche proportionnelle agit dans la bande morte sur sa part de l'erreur (réglage **Terme proportionnel dans la bande morte**) |
| `analysis.control.near_band_source` | Comment la near-band est dimensionnée : `auto_model_aware` (d'après le modèle de réponse et le modèle A/B) ou les seuils configurés (`no response model`, `fallback_no_ext`, `fallback_slope_low`, `fallback_model`) |

Les autres champs sont des diagnostics avancés, décrits dans la documentation technique et affichés par les cartes fournies.

`control.mode` vaut `smartpi` lorsque le PI régule, `hysteresis` pendant le
bootstrap, et `heating cut above the setpoint` pendant une coupure de la garde
(la pièce a dépassé la consigne de la near-band au-dessus : le chauffage est
forcé à l'arrêt). Le PI n'est pas calculé pendant une coupure :
`temperature.setpoint` est alors la consigne du dernier calcul,
`temperature.error` et `analysis.control.error_p` cette consigne moins la
température du dernier calcul, `analysis.control.anticipation_c` vaut `0` et
`temperature.anticipated` est la température intérieure.

`temperature.integral_hold_source` vaut `calibration_recovery` tant que
l'intégrale est figée après une impulsion de calibration, jusqu'à ce que la
pièce atteigne la consigne. Il vaut `heating_unavailable` tant que l'entité de
chauffage indisponible est à `on` (à partir de 30 minutes quand `water.mode` vaut
`with sensor` et qu'un facteur est connu), puis `heating_unavailable_resume` tant que
l'intégrale reste figée pendant le temps mort effectif du modèle de réponse après son
retour à `off`.

`learning.enabled` est le réglage du service obsolète `set_smartpi_learning`.
`learning.block_reason` vaut `null` quand SmartPI apprend, sinon la raison pour
laquelle l'apprentissage est suspendu ou ne compte aucune puissance :
`heating unavailable` (entité de chauffage indisponible à `on` : l'apprentissage
continue et compte une puissance délivrée nulle pendant ce temps, ce n'est donc pas
une pause ;
`learning.last_reason` vaut `skip: heating unavailable for most of the window` pour
une fenêtre où la chaleur a été indisponible la plupart du temps), `disturbance`
(entité de perturbation à `on`), `paused` (service) ou `water temperature missing` (chauffage à eau chaude avec une sonde qui ne donne pas de valeur), dans cet ordre quand plusieurs s'appliquent. Sinon il vaut `waiting for water sample` (chauffage à eau chaude avec une sonde qui donne une valeur, avant le premier facteur de puissance de l'émetteur) pendant que seul l'apprentissage de `a` attend.

`control.last_restart` décrit le dernier redémarrage de Home Assistant ou de
l'intégration. Il vaut `null` avant le premier calcul de la régulation après le
redémarrage, et pour un thermostat qui démarre sans données sauvegardées.

| Champ | Signification |
|---|---|
| `bridged` | `true` lorsque le redémarrage a été ponté : les mesures en cours ont repris et rien n'a été exclu des données d'apprentissage. `false` lorsque SmartPI a repris avec prudence |
| `downtime_s` | Durée de l'arrêt, en secondes ; `null` lorsqu'elle ne peut pas être mesurée (saut d'horloge, pas de données sauvegardées) |
| `reason` | Raison pour laquelle le redémarrage n'a pas été ponté, `null` lorsqu'il l'a été : `stop too long`, `heater state not saved`, `not heating or cooling before the stop`, `not heating or cooling after the restart`, `HVAC mode changed across the stop`, `cycle settings changed`, `indoor temperature unknown` (aussi lorsque la commande est passée à 0 pendant que la température était attendue), `temperature jump across the stop`, `clock jump`, `no saved state of the last tick`, ou une exclusion avant l'arrêt ou après le redémarrage (par exemple `window open before the stop`, `safety mode after the restart`) |

`learning.start` résume comment l'apprentissage a démarré et ce que les
impulsions de mesure du démarrage direct ont donné (voir l'option **Démarrage de
l'apprentissage** dans la [documentation SmartPI](vtherm_smartpi.md)). Les valeurs
sont celles du mode HVAC dans lequel se trouve le modèle ; le démarrage par
amorçage affiche `0` impulsion et aucune impulsion en cours.

| Champ | Signification |
|---|---|
| `mode` | Démarrage de l'apprentissage en cours : `bootstrap` ou `direct`. Un thermostat qui a déjà appris garde le démarrage avec lequel son apprentissage a commencé, quelle que soit l'option |
| `pulses_done` | Impulsions de mesure qui ont chauffé depuis le début de l'apprentissage, dans le mode courant (une impulsion terminée avant son étape de chauffe n'est pas comptée) (davantage que trois tant que l'étape d'apprentissage dure, jusqu'à ce que des valeurs soient conservées et que le modèle de réponse soit publié) ; les impulsions d'une calibration ne sont pas comptées |
| `pulse` | L'impulsion en cours : `none`, `rest` (sans chauffage, en attendant que la pièce descende), `full power` ou `stop` (attente du pic de température) ; une impulsion de calibration affiche `none` ici |
| `values_kept` | `true` lorsque deux lectures concordantes ont donné des valeurs pour le mode courant |
| `values_kept_at` | Heure locale à laquelle les valeurs ont été conservées (ISO 8601), `null` si aucune n'est conservée ou si l'heure est inconnue |
| `kept_a` | Vitesse de chauffe conservée en °C/min à pleine puissance (5 décimales), `null` si aucune n'est conservée |
| `kept_b` | Coefficient de pertes conservé en 1/min (6 décimales), `null` si aucun n'est conservé |
| `kept_lag_s` | Retard de l'émetteur conservé en secondes, `null` si aucun n'est conservé |
| `stage_limit` | `no values kept in 3 days` tant que l'étape d'apprentissage du mode dure depuis 3 jours sans valeurs conservées : ses impulsions s'arrêtent et les fenêtres d'apprentissage s'ouvrent sans modèle de réponse ; `no response model in 3 days` tant qu'elle dure depuis 3 jours avec des valeurs conservées mais sans modèle de réponse ajusté (tous les ajustements de ses événements rejetés) : le modèle de réponse du mode part du retard de l'émetteur conservé par les lectures (source `start readings`) et les fenêtres d'apprentissage s'ouvrent sur lui ; `null` sinon |

`calibration` résume la calibration demandée avec le service
`force_smartpi_calibration` ou lancée par SmartPI lui-même (voir **Calibration** dans la
[documentation SmartPI](vtherm_smartpi.md)) : la calibration en cours, ou la
dernière jusqu'à la demande suivante.

| Champ | Signification |
|---|---|
| `state` | `idle` (aucune calibration en cours), `waiting` (entre deux impulsions, la régulation fonctionne), ou l'étape de son impulsion en cours : `rest`, `full power`, `stop` |
| `pulses_done` | Impulsions démarrées par la calibration (trois au plus ; une impulsion interrompue compte) |
| `result` | `null` avant toute calibration, `in progress`, `response confirmed` (deux impulsions se confirment dans le modèle de réponse : temps mort et retard de l'émetteur mesurés ; aucune impulsion de plus ne démarre), `pulses done` (trois impulsions lues sans cette confirmation), `time limit` (48 heures) ou `cancelled` (passage entre chauffage et refroidissement, retour de la phase d'apprentissage, réinitialisation de l'apprentissage, apprentissage suspendu par le service) ; `readings agree` (deux impulsions concordent sur la vitesse de chauffe) est le résultat d'une calibration sauvegardée par une version antérieure |
| `response_confirmed` | `true` lorsque deux impulsions de la calibration se confirment dans le modèle de réponse (leurs retards de l'émetteur concordent à 20 % près), `false` tant qu'elles ne se confirment pas, `null` lorsqu'aucune calibration ne l'a mesuré |
| `responses_read` | Réponses de chauffe de la calibration que le modèle de réponse a prises, `null` lorsqu'aucune calibration ne l'a mesuré |
| `heating_rate_reading` | Si les lectures de vitesse de chauffe de la calibration concordent : `agree` (deux lectures concordent ; la correction de la vitesse de chauffe s'applique), `disagree` (deux lectures complètes ou plus, reprises incluses, qui ne concordent pas), `not read` (moins de deux lectures complètes), `null` lorsqu'aucune calibration ne l'a mesuré |
| `last_request` | Réponse à la dernière demande, `null` avant toute demande : `started`, `refused: learning stage` (premier modèle en apprentissage avec le démarrage bootstrap, ou, avec le démarrage direct, des valeurs conservées et le modèle de réponse publié), `refused: learning paused` (apprentissage suspendu par le service), `refused: thermostat off` (thermostat éteint), `ignored: in progress` (calibration ou impulsion de mesure en cours), `started: automatic one taken over` (demande pendant une calibration automatique, qui est reprise), `started: measurement pulse` (demande pendant l'étape d'apprentissage du démarrage direct : une impulsion de mesure de l'apprentissage, pas une calibration) |
| `last_time` | Heure locale de fin de la dernière calibration non annulée (ISO 8601), `null` avant |
| `deadtime_start_s` | Dernier temps mort après un démarrage mesuré pendant une impulsion de la calibration, en secondes, `null` sans mesure |
| `reading_a` | Vitesse de chauffe des deux impulsions concordantes en °C/min à pleine puissance (5 décimales), `null` tant que deux impulsions ne concordent pas |
| `reading_b` | Coefficient de pertes des deux impulsions concordantes en 1/min (6 décimales), `null` tant que deux impulsions ne concordent pas ; publié seulement, jamais corrigé |
| `reading_lag_s` | Retard de l'émetteur des deux impulsions concordantes en secondes, `null` tant que deux impulsions ne concordent pas |
| `in_force_a` | Vitesse de chauffe en usage lorsque les impulsions ont concordé, en °C/min à pleine puissance (5 décimales), comparée à `reading_a` ; `null` tant que deux impulsions ne concordent pas |
| `in_force_b` | Coefficient de pertes en usage lorsque les impulsions ont concordé, en 1/min (6 décimales) ; `null` tant que deux impulsions ne concordent pas |
| `in_force_lag_s` | Horizon de l'anticipation en usage lorsque les impulsions ont concordé, en secondes, affiché à côté de `reading_lag_s` ; `null` tant que deux impulsions ne concordent pas |
| `corrected` | Ce que la calibration a corrigé : une liste parmi `heating rate` (vitesse de chauffe), `loss coefficient` (coefficient de pertes) ; vide si rien n'a été corrigé |
| `heating_rate_decision` | Ce que la dernière lecture concordante a fait de la vitesse de chauffe : `kept: close to the reading` (à moins de 30 %), `corrected: no learned value yet` (la lecture tient lieu de valeur jusqu'à ce que l'apprentissage publie la sienne), `moving: confirmed by the learning` (au moins 3 mesures récentes propres de l'apprentissage confirment la lecture : rien n'est remplacé, l'apprentissage rejoint le nouveau niveau à mesure que ses mesures arrivent), `kept: not confirmed by the learning` (la lecture est seulement publiée) ; `null` tant que deux impulsions ne concordent pas |
| `automatic` | `true` lorsque la calibration en cours, ou la dernière, a été lancée par SmartPI lui-même (son modèle de réponse n'était pas confirmé), `false` lorsqu'elle a été demandée |
| `interruptions` | Impulsions de la calibration en cours, ou de la dernière, qui ont été interrompues : une liste de `{reason, at}`, `reason` valant `setpoint change`, `thermostat stopped`, `mode change`, `learning paused`, `disturbance` ou `water temperature missing`, `at` l'heure locale (ISO 8601) ; vide s'il n'y en a pas |
| `automatic_status` | Où en est la calibration automatique du mode courant : `not needed` (le modèle de réponse du mode est confirmé, ou son étape d'apprentissage n'est pas terminée et il ne tient aucune valeur reprise d'une mise à jour), `waiting: 3 days after the update` (le mode ne tient que les valeurs reprises d'une mise à jour et ne les tient pas encore depuis 3 jours), `waiting: quiet night` (le mode ne tient que ces valeurs depuis 3 jours ; toute autre condition, dont la fenêtre calme, est attendue), `waiting: quiet night (response not confirmed)` (l'étape d'apprentissage est terminée et le modèle de réponse du mode n'est pas confirmé ; la fenêtre calme avec deux jours d'observation, sans coupure du chauffage attendue, est attendue), `in progress`, `attempts used` (trois calibrations automatiques ont été lancées), `home position unknown` |
| `waiting_reason` | Pourquoi la calibration en cours attend sa prochaine impulsion, en mots simples ; `null` lorsqu'aucune calibration n'est en cours, pendant qu'une impulsion se déroule et lorsqu'il ne reste aucune impulsion à lancer. La première condition qui se vérifie, `learning blocked` avant les autres : `learning blocked` (l'apprentissage est bloqué, par l'entité de perturbation ou une température d'eau absente, par exemple), `quiet night` (pas de nuit sur les heures dont une impulsion a besoin, ou position du domicile inconnue ; calibration automatique), `steady setpoint` (la consigne ou le mode a changé il y a moins d'1 heure ; calibration automatique), `setpoint history` (les mêmes heures de l'un des deux jours précédents contiennent un changement de consigne, ou moins de deux jours sont observés ; calibration automatique), `heating cut expected` (le chauffage a été indisponible aux mêmes heures de l'un des deux jours précédents pendant une seule période de plus de 30 minutes, ou pendant plus du quart de ces heures ; toute calibration), `pulse start conditions` (les règles de départ de l'impulsion elle-même : la pièce assez proche de la consigne, une commande inférieure à 80 % de la pleine puissance). Non sauvegardé : recalculé à chaque calcul |

Lorsqu'une calibration automatique ne peut pas démarrer parce qu'une coupure du chauffage est attendue pendant les heures dont une impulsion a besoin, la notification de calibration du thermostat le dit au bout de 3 jours (`waiting_reason` vaut alors `null`, aucune calibration n'étant en cours), et précise qu'une calibration demandée par l'utilisateur attend aussi tant qu'une coupure du chauffage est attendue dans les heures qui suivent la demande, et démarre à d'autres heures. Une calibration terminée sans aucune impulsion pour cette raison le dit dans sa notification de fin.

Les temps morts après un démarrage mesurés par les impulsions rejoignent les
temps morts appris comme toute autre mesure. Une grandeur de la lecture n'est corrigée que si elle
s'écarte de plus de 30 % de la valeur en usage ; la vitesse de chauffe demande aussi la confirmation des mesures
propres de l'apprentissage lorsqu'il en a (voir **Calibration** dans la
[documentation SmartPI](vtherm_smartpi.md)). Le retard de l'émetteur est corrigé
par le modèle de réponse lui-même : les impulsions de calibration sont des
événements du modèle, et deux d'entre elles qui concordent remplacent son
historique lorsque leur retard de l'émetteur s'écarte de plus de 30 % de celui
qu'il publiait avant elles.

`analysis` regroupe les valeurs live avancées dans `control`, `learning`,
`deadtime`, `governance` et `feedforward`.

`analysis.control` publie, parmi les termes d'erreur et la géométrie de bande,
l'anticipation de la température, en chauffage et en refroidissement :

| Champ | Signification |
|---|---|
| `anticipation_c` | Correction en °C ajoutée à la température mesurée pour les erreurs proportionnelle et intégrale au dernier tick, `0` lorsqu'elle est inactive (hors phase stable, sans horizon, sans pente montante ou descendante, ou pendant une coupure de la garde) |
| `anticipation_horizon_s` | Horizon de l'anticipation en secondes (le temps entre une commande et son effet), `0` lorsqu'il n'y en a pas |
| `anticipation_horizon_source` | Origine de l'horizon : `response model` (retard de l'émetteur du modèle de réponse du mode), et sans modèle `measurement pulses` (retard de l'émetteur conservé des impulsions de mesure du démarrage direct), `dead time` (le temps mort fiable de chauffe (HEAT) ou de refroidissement (COOL) après un démarrage) ou `none` |
| `effective_dead_time_s` | Temps mort effectif du modèle de réponse, en secondes (le temps mort plus la moitié du reste du retard de l'émetteur), `null` sans modèle ; les maintiens de l'intégrale, la bande proche au-dessus de la consigne et les impulsions de calibration le lisent |
| `gain_delay_s` | Temps mort lu par la règle des gains, en secondes : le temps mort fiable de chauffe (HEAT) ou de refroidissement (COOL) après un démarrage, tel quel ; `null` sans lui (gains de sécurité) |
| `gain_delay_source` | Origine de `gain_delay_s` : `dead time` ; `null` sans lui |
| `gain_closed_loop_time_s` | Temps en boucle fermée de la règle des gains, en secondes : le plus grand entre 3 fois `gain_delay_s` (4 fois pour une vanne), 2 cycles et 5 minutes ; `null` sans temps mort |

`analysis.deadtime` suit la détection du temps mort :

| Champ | Signification |
|---|---|
| `state` | État du détecteur : `WAITING_HEAT_RESPONSE` (HEAT) ou `WAITING_COOL_RESPONSE` (COOL) tant que la réponse à un démarrage est attendue, `HEATING` / `COOLING` pendant que la puissance est active, `OFF` |
| `last_power` | Dernière puissance vue par le détecteur |
| `waiting_elapsed_s` | Âge de la réponse attendue en secondes, `null` quand aucune détection n'est armée |
| `heat_last_outcome` (HEAT) / `cool_last_outcome` (COOL) | Issue de la dernière attente de la réponse à un démarrage, montante en HEAT, descendante en COOL : `detected`, `timeout`, `aborted` (transition de puissance avant détection), `rejected` (la température évoluait déjà dans le sens de la réponse avant le démarrage de la puissance, trop fortement ou trop irrégulièrement pour la mesurer), `ignored` (une mesure plus courte que le temps mort publié, écartée parce que la température évoluait déjà dans le sens de la réponse avant le démarrage ou que la fenêtre avant le démarrage était trop courte pour juger), `null` avant la première |

Pendant le bootstrap, `learning.bootstrap_status` décrit l'étape en cours :

| Valeur | Signification |
|---|---|
| `step1 - waiting response model` | Aucune fenêtre d'apprentissage avant la publication du modèle de réponse du mode (la première phase de chauffe ou impulsion lue en entier le donne) |
| `step2 - collecting emeas: A:n/5 B:n/5` | Collecte des mesures de `a` et `b` |

`valve` vaut `null` si le thermostat ne pilote pas de vanne, et tant que la plage d'une vanne qui a des réglages d'ouverture n'est pas connue. En mode vanne, il contient :

| Champ | Signification |
|---|---|
| `vt_dpercent` | Seuil de régulation de Versatile Thermostat en `%` (`null` si indisponible) |
| `vt_period_min` | Période minimale de régulation de Versatile Thermostat en minutes (`null` si indisponible) |
| `opening_remap_active` | `true` lorsque les réglages d'ouverture de Versatile Thermostat modifient l'ouverture envoyée à la vanne |
| `opening_remap_compensated` | `true` lorsque la linéarisation de vanne compense cette transformation, pour que la courbe de vanne reste exprimée en ouvertures physiques |
| `quantization_step_linear_percent` | Demande linéaire, en pourcentage, déplacée par un pas de vanne de `1%` à la position de vanne engagée ; `1.0` sans linéarisation, `null` lorsque la vanne est fermée |
| `issues` | Codes de filtrage, de retard de commande ou de transformation d'ouverture que la linéarisation SmartPI ne peut pas compenser : `dpercent_filter`, `period_filter`, `opening_remap`. Seul `opening_remap` apparaît aussi dans les Réparations de Home Assistant ; un filtrage ou un retard ne prouve pas, à lui seul, un échec de l'apprentissage |

### Synthèse

`live.summary` résume l'état pour un utilisateur non spécialiste. Il se déduit des autres blocs publiés et n'agit pas sur la régulation. Les valeurs sont des codes en anglais qu'une interface traduit.

| Champ | Valeurs |
|---|---|
| `step` | `discovery` (étape `bootstrap` ou `measurement pulses`), `learning`, `ready` (`monitoring`), `to confirm` (`degraded`) |
| `step_progress_percent` | Progression de l'étape en % : celle du bootstrap pendant la découverte, `null` pendant les impulsions de mesure (elles se répètent jusqu'à deux lectures concordantes), mises à jour acceptées de `a` et `b` rapportées à deux fois `history_target` pendant `learning`, `null` ensuite |
| `activity` | `off`, `waiting for the room temperature`, `calibration pulse`, `measurement pulse`, `discovery cycle` (chauffe tout-ou-rien du bootstrap), `power cut` (coupure au-dessus de la consigne), `full power`, `at setpoint` (bande morte ou bande proche), `approaching setpoint` |
| `waiting_for` | `null` quand l'apprentissage avance ou n'attend rien ; sinon, dans cet ordre : la raison de `learning.block_reason` (`paused`, `disturbance`, `heating unavailable`, `water temperature missing`, `waiting for water sample`) ; puis `null` tant que `activity` vaut `off` ou `waiting for the room temperature` (rien n'est calculé, les températures publiées sont vides) ; puis `outdoor temperature` (pas de température extérieure), pendant la découverte sans modèle de réponse la famille de `analysis.learning.response_model.last_reason`, enfin, pour un paramètre `a` ou `b` encore incomplet sans aucune mesure retenue sur 24 h, la famille la plus fréquente de ses refus dans `window_outcomes_24h` |

Familles de `waiting_for` : `larger temperature changes` (température qui varie trop peu), `clearer heating response` (impulsion sans mesure exploitable), `night or cloudy period` (mesure écartée en plein jour), `room settling` (transitoire après un changement), `confirming measurement` (mesure loin du modèle en attente de confirmation), `larger indoor-outdoor difference` (écart intérieur-extérieur trop faible pour `b`), `steady setpoint` (consigne changée pendant la mesure), `steady heating` (puissance trop variable), `setpoint changes` (pièce à la consigne : l'apprentissage attend les changements de consigne programmés), `consistent measurements` (mesures aberrantes écartées), `hotter water` (eau de chauffage trop froide), `waiting for water sample` (pas encore de facteur d'eau chaude, `a` seulement), `next heating stop` (pertes mesurées au prochain arrêt de chauffe).

### Modèle de réponse

Le modèle de réponse décrit, pour le mode HVAC dans lequel se trouve le modèle, la façon
dont la pièce répond à la puissance : un temps mort (sonde, transport, actionneur) suivi
du reste du retard de l'émetteur (l'émetteur, l'air et la masse proche ensemble). Il est ajusté sur des événements de mesure
entiers : les impulsions, les phases du bootstrap, les impulsions de calibration et les
montées de confort de la régulation après un repos (celles-ci seulement la nuit, la position
du domicile étant connue). L'apprentissage de `a` et `b` le lit (aucune fenêtre d'apprentissage de la phase
d'apprentissage avant lui, puissance délivrée, attente d'une fenêtre d'apprentissage après un
démarrage ou un arrêt), de même que l'horizon de l'anticipation (le retard de l'émetteur), la bande proche en chauffage (le temps mort effectif
au-dessus de la consigne, le retard de l'émetteur au-dessous), les limites des impulsions de
calibration et les impulsions de mesure du démarrage direct (elles continuent tant que le modèle
du mode n'est pas publié). Avec `dead time assumed` ces valeurs sont les bornes prudentes :
l'horizon est le retard de l'émetteur entier et le temps mort effectif ses trois quarts. Les maintiens
de l'intégrale après un démarrage ou une reprise durent le temps mort effectif ; les gains lisent le
temps mort après un démarrage, pas ce modèle.

| Chemin | Signification |
|---|---|
| `model.dead_time_s` | Temps mort en secondes, `null` sans modèle |
| `model.response_time_constant_s` | Reste du retard de l'émetteur en secondes (la part après le temps mort), `null` sans modèle |
| `model.response_source` | Origine du dernier événement accepté : `measurement pulses`, `bootstrap`, `calibration`, `regulation`, `previous version` (valeurs reprises d'un état sauvegardé sans modèle de réponse, jusqu'à ce que deux événements acceptés concordent ; un événement seul ne les remplace pas), ou `start readings` (le retard de l'émetteur conservé par les lectures du démarrage, lorsque l'étape d'apprentissage n'a obtenu aucun modèle ajusté en 3 jours ; remplacé de la même façon) ; `null` sans modèle |
| `model.response_confidence` | `measured` (deux événements concordent sur le retard de l'émetteur à 20 % près), `provisional` (un événement, ou valeurs reprises d'un état sauvegardé), `dead time assumed` (aucun événement ne distingue le temps mort, un temps mort ajusté à 0 compris, ou retard de l'émetteur des lectures du démarrage : la moitié du retard de l'émetteur est supposée comme temps mort) ; `null` sans modèle |

`analysis.learning.response_model` :

| Champ | Signification |
|---|---|
| `events` | Nombre d'événements acceptés conservés pour le mode (au plus 7) |
| `pending_outliers` | Nombre d'événements du mode mis de côté parce que leur retard de l'émetteur dépasse le double, ou est sous la moitié, de celui du modèle en vigueur (au plus 3) ; deux d'entre eux qui concordent du même côté remplacent l'historique du mode |
| `last` | Dernier événement ajusté, `null` avant le premier : `source`, `dead_time_s`, `response_time_constant_s`, `rms_c` (racine de la moyenne des carrés des résidus aux changements de température, °C), `outcome` (`accepted`, `accepted, response time constant at its lower limit` (le reste du retard de l'émetteur vaut 60 s, un émetteur rapide), `accepted, faster than the sensor can tell: confirms no other event` (temps mort et constante de temps de réponse tous deux sur les bornes basses de l'ajustement : conservé, mais il ne rend jamais le modèle `measured` et ne remplace pas les valeurs reprises), `accepted, not clearer than the values in force: does not replace them` (un événement de calibration qui ne divise pas par deux le résidu des valeurs reprises sur sa fenêtre : conservé, ne confirme aucun autre événement), `used in daylight until an event in darkness`, `not used in daylight`, `not used: far from the model in force, waiting for a confirming event`, `accepted with an earlier event far from the model, both replace it`, ou la raison du rejet : `too few temperature changes`, `temperature rise too small`, `no heating seen`, `dead time at its limit`, `response time constant at its limit`, `fit too far from the room temperature`), `daytime` (`true` pour un événement de jour : sa chauffe démarre hors de la nuit, ou la nuit couvre moins de trois retards d'émetteur après elle ; utilisé seulement tant que le mode n'a pas d'autre événement ; toujours `false` pour l'événement d'une impulsion demandée par l'utilisateur : calibration demandée ou impulsion du service pendant la phase d'apprentissage), `prediction_rms_c` (pour un événement donné au modèle : racine de la moyenne des carrés des résidus, °C, du modèle en vigueur avant lui sur sa fenêtre, son temps mort et son retard de l'émetteur fixés ; `null` sans modèle en vigueur) |
| `last_reason` | Issue du dernier événement examiné : l'issue de son ajustement, ou la raison pour laquelle il n'a pas été lu (par exemple `rest before heating too short`, `heating too short`, `temperature rise too small`, `SmartPI not in control`, `thermostat stopped`, `home position unknown`, `no record`, `24 hours`, `eight fits`) ; `null` avant le premier |
| `prediction_rms_c` | Médiane des 7 dernières valeurs `last.prediction_rms_c` du mode (°C) : la qualité de prédiction des nouveaux événements par le modèle ; montrée seulement, `null` avant la première |
| `peak_samples` | Restes du retard de l'émetteur en secondes (la part après le temps mort) lus aux derniers pics de température confirmés après une coupure (au plus 7), à partir du temps mort, de la pente de la pièce avant la coupure et de ses pertes ; montrées seulement |

### Modèle de pièce

`room_model` décrit le modèle de pièce (voir [Modèle de pièce](./vtherm_smartpi.md#modèle-de-pièce)). Le bloc n'existe que lorsque l'option expérimentale **Modèle de pièce** est activée (désactivée par défaut) ; il est absent sinon. Il ne sert qu'à l'observation : il ne modifie jamais la commande (`used_by_regulation` vaut `false`), et la puissance de maintien provient toujours du modèle appris.

| Champ | Signification |
|---|---|
| `used_by_regulation` | Toujours `false` : le modèle de pièce identifie, suit et prévoit, et la régulation ne le lit pas |
| `status` | `learning`, `identified` (modèle avec murs), `simple model` (modèle sans murs), ou `not identified: ` suivi de la raison, en anglais (par exemple `not identified: too little heating during the quiet periods`) |
| `tracking` | État du suivi de la pièce : `ok`, `waiting for an identified model`, `waiting for measurements`, `paused (SmartPI not heating or not in control)`, `settling after a restart`, `measurements drift away from the model`, `measurements inconsistent with the model`, `temperature estimate uncertain`, `large unexplained heat gains or losses` ou `wall state implausible` |
| `walls` | `identified`, ou la raison pour laquelle les murs ne sont pas dans le modèle : `not identified: temperature sensor too coarse`, `not identified: no thermal mass detected`, `not identified: not confirmed yet`, `not identified: no better than the simple model` ; `null` avant tout résultat |
| `a` | Réponse de chauffe à pleine puissance, dans les unités de `model.a` (°C par minute) |
| `b_eq` | Déperdition statique du modèle, dans les unités de `model.b` (par minute). La régulation ne l'utilise pas. `b_eq / a` doit correspondre à `energy_balance_loss_per_c` à 5 % près pour qu'il y ait une publication (rien n'est publié avant un premier bilan thermique) |
| `b_air` | Taux de perte totale de l'air, vers l'extérieur et vers les murs (par minute) ; `null` pour le modèle simple |
| `b_wall` | Part en régime établi de cette perte qui passe par les murs (par minute), avec `b_eq` = `b_air` − `b_wall` ; `null` pour le modèle simple |
| `forecast_c` | Température prévue de la pièce à `1h`, `2h`, `6h` et `12h` si la puissance de chauffe actuelle était maintenue (°C) ; `null` tant que le suivi ne tourne pas |
| `forecast_error_c` | Racine de l'erreur quadratique moyenne des prévisions passées, par horizon, sur les 7 derniers jours, par rapport à la température mesurée (°C) ; les prévisions sont rejouées avec la puissance réellement appliquée et la température extérieure mesurée |
| `forecast_checks` | Nombre de prévisions passées vérifiées par horizon |
| `unchanged_temperature_error_c` | Même erreur pour une prévision qui garde la température inchangée, comme référence |
| `wall_extra_power_percent` | Puissance supplémentaire que les murs absorbent actuellement au-delà de leur part en régime établi, en % de la pleine puissance (négative lorsqu'ils restituent de la chaleur) ; `null` sans murs identifiés, sans sonde précise ou tant que le suivi n'est pas `ok` |
| `identified_day` | Jour des valeurs en usage (le jour où leur dernière période calme s'est terminée), `null` avant une publication |
| `last_identification_day` | Jour de la dernière identification (le jour où sa dernière période calme s'est terminée) |
| `last_refusal_reason` | Raison pour laquelle la dernière identification n'a rien publié (par exemple `waiting for a second series of quiet periods to confirm`, `the quiet periods do not determine the model precisely enough yet`, `heating response delay not known yet`, `the heating response delay does not match the measured temperature`, `the heating response differs too much from the one measured by the regulation`, `the model's heat loss disagrees with the measured heat balance` ou `waiting for a qualified heat balance to check the model's heat loss`), `null` lorsqu'elle a publié |
| `energy_balance_loss_per_c` | Déperdition du bilan thermique en vigueur : la puissance nécessaire par °C d'écart intérieur-extérieur, dans les unités de `model.b / model.a`. C'est la pente d'une droite passant par les bilans thermiques quotidiens des journées entières conservées (jusqu'à 7), calculée une fois par jour. La régulation ne l'utilise pas : c'est la référence à laquelle le `b_eq / a` du modèle est comparé. Un jour dont le bilan thermique est refusé garde les valeurs précédentes ; `null` avant une première valeur acceptée |
| `energy_balance_free_gain_percent` | Apport gratuit constant du bilan thermique en vigueur, en % de la pleine puissance : chaleur d'une pièce plus chaude voisine ou d'occupants présents de façon stable, négatif pour une perte vers une pièce plus froide. `0` tant que l'écart intérieur-extérieur n'a pas assez varié entre les jours pour distinguer un apport des pertes (et que les jours n'en montrent aucun) ; `null` avant une première valeur acceptée |
| `energy_balance_days` | Nombre de jours utilisés par le bilan thermique en vigueur, `null` avant une première valeur acceptée |
| `energy_balance_day` | Jour où les valeurs en vigueur ont été calculées, `null` avant une première valeur acceptée |
| `energy_balance_refusal_reason` | Raison pour laquelle le dernier bilan thermique quotidien n'a donné aucune nouvelle valeur (`not enough recorded days yet`, `heating response not known yet`, `too few usable days (missing data or no heating)`, `indoor-outdoor temperature difference too small`, `too little heating`, `free heat gains detected; the outdoor temperature has not varied enough yet to separate them from the losses`, `the heating need varies too much from one day to the next`, `the heating need is still drifting from day to day (walls storing or releasing heat)`, `value out of the plausible range` ou `computation failed`), `null` lorsqu'il en a donné une |
| `sensor_resolution_c` | Plus petit pas de la sonde de température observé dans l'historique enregistré (°C) |
| `quiet_periods` | `reason` : raison pour laquelle aucune période calme ne peut être trouvée (`home position unknown: the absence of sun cannot be checked`), `null` sinon ; `count` : nombre de périodes calmes du catalogue ; `last` : `start`, `end` et `regulated_from` (heures locales) de la dernière période calme fermée, `regulated_from` étant le début de sa partie régulée, `null` lorsque la pièce n'a jamais régulé à sa consigne basse ; `last` vaut `null` sans période |
| `data_invalid_reason` | Raison pour laquelle les données actuellement enregistrées sont exclues (par exemple `window open`), `null` lorsqu'elles sont valides |
| `history_h` | Heures d'historique enregistré |
| `last_error` | Raison de l'échec du dernier calcul (`the calculation failed, see the log` ; le détail est dans le journal), `null` lorsqu'il n'y en a pas |

### Feed-forward

`feedforward` commence par la source de la puissance de maintien (le
feed-forward structurel) :

| Champ | Signification |
|---|---|
| `source` | Toujours `learned model` : le modèle A/B, `model.b / model.a`. Le modèle de pièce n'entre jamais dans la puissance de maintien (`room_model.used_by_regulation` vaut `false`) |

`analysis.feedforward` publie `u_ff1`, la puissance de maintien injectée dans la commande, et sa `reason` (`no water sensor` en chauffage à eau chaude sans sonde d'eau, où `u_ff1` vaut `0`) ; `u_ff_final` et `u_ff_effective` portent la même valeur.

### Chauffage à eau chaude

`water` décrit l'option [Chauffage à eau chaude](vtherm_smartpi.md#chauffage-à-eau-chaude). Il est toujours présent.

| Champ | Signification |
|---|---|
| `mode` | `off` (option décochée), `with sensor` ou `without sensor` |
| `emitter` | `radiator` ou `floor` ; `null` quand `mode` vaut `off` |
| `water_temperature` | Température filtrée de l'eau de départ en °C, une décimale ; `null` sans sonde et avant la première valeur |
| `heat_output_factor` | Part de la puissance de référence que l'émetteur fournit à la température d'eau, entre 0,05 et 1 ; la commande est divisée par lui. `1` tant que la commande n'est pas divisée : option décochée, `without sensor`, refroidissement, ou pas encore de premier facteur |
| `heat_time_share` | Part du temps avec chaleur sur les courtes pauses de la chaudière (entité de chauffage indisponible à `on` moins de 30 minutes), entre 0,25 et 1 ; la commande est aussi divisée par elle. `1` sans l'entité, sans pause de ce type, et tant que la commande n'est pas divisée |
| `water_too_cold` | `true` tant que l'eau moyenne de l'émetteur est à moins de 4 K au-dessus de la pièce (jusqu'à ce qu'elle dépasse 5 K) ; `false` quand la commande n'est pas divisée |

Les raisons qui accompagnent l'option :

- `learning.last_reason` et `analysis.learning.window_outcomes_24h.a` : `skip: water too cold` tant que `water_too_cold` vaut `true`, `skip: water output limited` tant que le facteur est à son plancher ou que l'eau est au-dessus de la température de référence, `skip: waiting for water sample` avant le premier facteur. L'apprentissage de `b` n'est pas concerné ;
- `learning.block_reason` : `water temperature missing` tant que la sonde ne donne pas de valeur (tout apprentissage est suspendu, l'intégrale reste libre) ; `waiting for water sample` tant qu'elle en donne une mais que le premier facteur n'est pas encore connu : il attend trois échantillons de chauffe pris à au moins une heure d'intervalle (chacun une fois l'émetteur commandé en marche depuis 5 minutes d'affilée) et seul l'apprentissage de `a` attend ;
- `analysis.feedforward.reason` : `no water sensor` sans sonde.

Avec une sonde, `model.a` et la puissance de maintien sont exprimées en puissance à la température d'eau de référence.

## Fréquence de publication

Le capteur de diagnostic est rafraîchi lors des entrées de contrôle
significatives, des limites de cycle, des calculs explicitement forcés et des
services de diagnostic. Le timer interne de recalcul de 60 secondes ne publie
pas lorsque ses entrées et la puissance engagée sont inchangées. Le capteur
supprime également une écriture lorsque son état et l'enveloppe complète de ses
attributs sont identiques à la publication précédente.

Cela limite les écritures dans la machine d'état et le Recorder sans modifier
la temporisation de contrôle de SmartPI.

## Chemins pour les consommateurs

Les consommateurs live doivent lire `attributes.live`. Les graphiques
historiques doivent lire `attributes.history`. Les consommateurs doivent
vérifier `attributes.schema_version == 2` avant d'interpréter la structure.
