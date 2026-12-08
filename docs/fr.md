# Foobot

Ramène vos capteurs de qualité d’air [Foobot](https://foobot.io) dans Gladys : particules fines PM2,5, CO2, composés organiques volatils (COV), température, humidité et indice global de pollution, avec historique, scènes et widget de tableau de bord.

Foobot n’a pas d’API locale : le capteur envoie une mesure toutes les 5 minutes au cloud Foobot, et l’intégration la relit depuis ce cloud. Une connexion Internet est nécessaire, et le service fonctionne dans tous les pays.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Foobot** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l’intégration apparaît dans la liste.

## Configuration

1. Demandez une clé d’API gratuite sur le [site développeur Foobot](https://api.foobot.io/apidoc/index.html), avec l’e-mail de votre compte Foobot. Foobot vous envoie la clé par e-mail (un long jeton).
2. Dans l’onglet **Configuration** de l’intégration, renseignez :
   - **E-mail du compte Foobot** : l’e-mail avec lequel vous vous connectez à l’application Foobot ;
   - **Clé d’API** : la clé reçue ;
   - **Intervalle de rafraîchissement** : secondes entre deux lectures de chaque capteur (600 par défaut, soit 10 minutes).
3. Enregistrez, puis cliquez sur **Tester la connexion** : l’intégration liste les capteurs trouvés et les appels d’API restants aujourd’hui.

**Quota d’API.** Une clé Foobot a droit à **200 appels par jour**. Un capteur lu toutes les 10 minutes en consomme 144. Avec deux capteurs ou plus, augmentez l’intervalle (900 s pour deux, 1 800 s pour quatre). Quand le quota est atteint, l’intégration se met en pause une heure au lieu de réessayer, et l’état de connexion l’indique. Une clé refusée arrête les lectures jusqu’à la correction de la configuration.

## Utilisation

Ouvrez l’onglet **Découverte** de l’intégration et ajoutez vos capteurs. Chaque Foobot devient un appareil Gladys avec six capteurs :

| Capteur             | Unité | Remarques                                                       |
| ------------------- | ----- | --------------------------------------------------------------- |
| Indice de pollution | %     | Global Pollution Index de Foobot : plus il est bas, mieux c’est |
| PM2,5               | µg/m³ | Particules fines                                                |
| CO2                 | ppm   | CO2 estimé (eCO2)                                               |
| COV                 | ppb   | Composés organiques volatils                                    |
| Température         | °C    | Convertie en Celsius si le compte est réglé en °F               |
| Humidité            | %     | Humidité relative                                               |

L’intégration déduit de l’indice un **niveau de qualité de l’air** : **bonne** sous 50 %, **moyenne** de 50 à 99 %, **mauvaise** à partir de 100 %.

## Scènes et tableaux de bord

**Déclencheurs de scène** (lus au rafraîchissement périodique) :

- **Qualité de l’air modifiée** : le niveau d’un Foobot change (bonne, moyenne, mauvaise). Filtrez sur un capteur et sur le nouveau niveau ; la scène reçoit le nouveau et l’ancien niveau, l’indice, les PM2,5, le CO2 et les COV.
- **Foobot hors ligne** : un capteur n’a envoyé aucune mesure depuis 30 minutes (débranché, Wi-Fi perdu). La scène reçoit la date de la dernière mesure.
- **Foobot de retour en ligne** : un capteur hors ligne envoie de nouveau des mesures.

Pour réagir à un seuil (CO2 au-dessus de 1 000 ppm, humidité sous 30 %…), utilisez le déclencheur standard de Gladys « valeur d’un appareil » sur le capteur.

**Action de scène** : **Lire un Foobot maintenant** récupère la dernière mesure d’un capteur (un appel d’API) et passe ses valeurs aux actions suivantes : en ligne, niveau, indice, PM2,5, CO2, COV, température et humidité.

**Widget de tableau de bord** : **Qualité de l’air Foobot** affiche l’indice de pollution en jauge, les cinq capteurs, le niveau de qualité de l’air, l’âge de la dernière mesure, les appels d’API restants et un bouton **Actualiser**. Choisissez le capteur dans les réglages du widget (vide : le premier du compte).

## Aide

Une question, un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-foobot/issues).
