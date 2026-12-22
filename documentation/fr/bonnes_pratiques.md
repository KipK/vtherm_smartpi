# SmartPI : bonnes pratiques pour bien apprendre

SmartPI apprend votre pièce tout seul : sa vitesse de chauffe, ses pertes et le temps que met le radiateur à agir (son temps mort et son retard de l'émetteur, voir le [glossaire](vtherm_smartpi.md#glossaire)). Plus ses mesures sont propres, plus la régulation est juste. Ce guide résume ce qui l'aide, à chaque étape. Le détail se trouve dans la [documentation utilisateur](vtherm_smartpi.md).

## Avant tout

- **Une bonne sonde.** L'idéal est une sonde au 0,01 °C qui publie au moins toutes les 5 minutes. Une sonde au 0,1 °C qui publie à chaque changement convient aussi. Placez-la vers le milieu de la pièce, loin du radiateur, du soleil direct et des courants d'air.
- **La mesure brute de la sonde.** Donnez à Versatile Thermostat la valeur que publie la sonde, et non une valeur lissée ou moyennée dans le temps (entité « Filtre » ou « Statistiques » de Home Assistant, modèle, automatisation). Le lissage ajoute des décimales qui font paraître la sonde plus précise qu'elle ne l'est : SmartPI peut alors prendre du bruit pour un vrai refroidissement et mal estimer les pertes de la pièce.
- **La température extérieure** doit être disponible dans Versatile Thermostat.
- **La position de la maison** doit être renseignée dans Home Assistant (Paramètres > Système > Général). SmartPI s'en sert pour savoir s'il fait jour ou nuit et écarter les mesures faussées par le soleil.
- **La détection des fenêtres** de Versatile Thermostat doit être activée (capteur ou détection automatique).
- **Un cycle adapté à l'émetteur** : voir le tableau [Cycle PWM selon l'installation](vtherm_smartpi.md#cycle-pwm-selon-linstallation).
- **Ne changez pas les réglages** pendant que SmartPI apprend. Un réglage modifié à mi-parcours brouille les mesures.

## Choisir le démarrage

| | Amorçage (par défaut) | Démarrage direct |
| --- | --- | --- |
| Comment | Chauffe tout ou rien autour de la consigne jusqu'à ce que le modèle soit appris | Régulation normale dès la première minute, avec des impulsions de mesure légères (trois au début, davantage jusqu'à ce que des valeurs soient conservées et que le modèle de réponse soit publié) |
| Durée | De quelques heures à deux jours | Premier modèle en 8 à 24 heures environ |
| Confort pendant l'apprentissage | La température oscille entre les deux seuils | La pièce reste proche de la consigne |
| Sonde | Toutes, avec des seuils adaptés | Sonde précise au 0,01 °C de préférence |
| Programme | Indifférent | Au moins un changement de consigne programmé chaque jour |

En cas de doute, gardez l'amorçage.

## Pendant l'amorçage

- **Laissez-le tourner sans interruption** pendant un ou deux jours : pas d'arrêt du thermostat, pas de réinitialisation.
- **Gardez une consigne stable**, nettement au-dessus de la température extérieure. Évitez les gros changements de programme tant qu'il n'est pas terminé.
- **Adaptez les seuils d'hystérésis à votre sonde** : voir [Hystérésis du bootstrap selon le capteur](vtherm_smartpi.md#hystérésis-du-bootstrap-selon-le-capteur). Avec une sonde grossière ou lente, des seuils trop serrés font durer l'amorçage, voire l'empêchent d'aboutir.
- **Les oscillations sont normales** : c'est ainsi que SmartPI mesure la pièce. Suivez la progression dans la carte de diagnostic.
- **Signalez les perturbations** (voir plus bas) : invités nombreux, cheminée, chaudière à l'arrêt.

## Pendant le démarrage direct

- **Programmez au moins un abaissement par jour**, par exemple 1 °C de moins la nuit. Une consigne fixe jour et nuit ne donne pas à SmartPI les mesures dont il a besoin.
- **Laissez les impulsions se faire.** Une impulsion dure en général deux à trois heures : un court repos, une chauffe à pleine puissance, puis un arrêt. Un changement de consigne, un arrêt du thermostat ou une pause de l'apprentissage pendant ce temps la fait perdre. Évitez de toucher à la consigne à la main pendant la première journée.
- Deux impulsions sont espacées d'au moins 6 heures. Il en faut deux qui concordent.

## En régulation, au quotidien

- **Gardez un programme régulier.** Chaque remontée de consigne après une période sans chauffe (le matin, par exemple) est une occasion de mesure qui affine le modèle.
- **Signalez ce que SmartPI ne peut pas voir :**
  - l'**entité de perturbation**, à « on » pendant un apport ou une perte de chaleur inhabituel (invités, cheminée, fort soleil, chauffage d'appoint) ;
  - l'**entité de chauffage indisponible**, à « on » seulement tant qu'aucune chaleur n'atteint le radiateur (chaudière arrêtée, priorité eau chaude, dégivrage, délestage) ; un verrouillage de la chaudière pendant lequel la pompe continue de faire circuler l'eau chaude n'en est pas un pour cette partie, la chaleur encore délivrée étant comptée comme nulle ;
  - pour suspendre l'apprentissage à la main (travaux, absence inhabituelle), passez aussi l'**entité de perturbation** à « on » : un `input_boolean` convient. Le service `set_smartpi_learning` est obsolète et sera supprimé.

  Voir [Suspendre l'apprentissage](vtherm_smartpi.md#suspendre-lapprentissage).
- **De petits dépassements sont normaux** : un ou deux dixièmes de degré après une montée, surtout avec un radiateur lent. Le modèle continue de s'affiner pendant les jours qui suivent.

## Quand demander une calibration

La calibration (service `force_smartpi_calibration`) refait une mesure de la pièce avec au plus trois impulsions près de la consigne. Elle mesure d'abord la réponse de la pièce (temps mort et retard de l'émetteur) et s'arrête dès que deux impulsions se confirment là ; elle corrige aussi la vitesse de chauffe lorsque ses lectures concordent et que la valeur en usage est nettement fausse. Elle est utile :

- **après une mise à jour depuis une version antérieure** de SmartPI, tant que le diagnostic affiche « previous version » comme source du modèle de réponse. SmartPI en lance une lui-même au bout de 3 jours, une nuit où la consigne reste fixe d'après les deux nuits précédentes (la position de la maison doit être renseignée) ; il fait de même, sans attendre les 3 jours, pour tout mode dont le modèle de réponse n'est toujours pas confirmé après son étape d'apprentissage, au plus 3 tentatives, espacées de 20 heures. `calibration.automatic_status` dit ce qu'il attend. Vous pouvez aussi la lancer vous-même sans attendre ;
- après un changement de radiateur, de sonde ou de gros travaux ;
- si la pièce dépasse ou traîne de façon répétée.

Pour qu'elle réussisse :

- choisissez un moment où **la consigne ne changera pas pendant plusieurs heures** ; la nuit, à la consigne de nuit, convient bien ;
- **réglez la consigne près de la température de la pièce** : une impulsion ne démarre que si la pièce est entre 0,3 °C sous la consigne et 0,2 °C au-dessus (l'inverse en refroidissement) ;
- **n'éteignez pas le thermostat** et ne suspendez pas l'apprentissage pendant ce temps ;
- le résultat apparaît dans la carte de diagnostic (`calibration.result`) : `response confirmed` signifie que la calibration a réussi. Lorsque la réponse n'est pas confirmée, une notification Home Assistant en donne la raison (pour une calibration que vous avez demandée, ou une calibration automatique que SmartPI ne relancera pas) ; vous pouvez relancer une calibration aussitôt.

## Quand réinitialiser l'apprentissage

Réinitialisez (service `reset_smartpi_learning`) seulement si la pièce a vraiment changé : nouveau radiateur, sonde déplacée, thermostat affecté à une autre pièce. Une mauvaise journée ne justifie pas de tout réapprendre : le modèle se corrige de lui-même, et une calibration suffit le plus souvent.
