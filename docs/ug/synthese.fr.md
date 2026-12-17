# Synthèse · Démarrage rapide pour les membres

> Sources : 09 §9.2 (Guide utilisateur : sa « Synthèse » est le démarrage rapide des membres), §9.4 (le français sans attendre AT-4) ; `docs/concept/APP-CONCEPT.md` (§2) ; 05 (l'application mobile telle que dessinée). Rédigé à : B109 ; première version rédigée d'après les conceptions seules, sans exécution sur un appareil.

CoUSJ est l'application de covoiturage de la communauté USJ : étudiants, enseignants et personnel PSG, tous âgés de 18 ans ou plus. Elle ressemble à une application de taxi mais fonctionne comme un covoiturage : un passager rejoint un trajet que le conducteur fait déjà. Les trajets relient votre quartier à un campus de l'USJ, à l'aller ou au retour, y compris chaque semaine. L'application est en anglais ; les boutons ci-dessous sont cités tels qu'ils s'affichent.

## 1. Se connecter (une seule fois)

1. Touchez **Sign in with your USJ account** : la page de connexion s'ouvre dans votre navigateur. Seuls les membres de l'USJ peuvent voir ou proposer des trajets.
2. À la première ouverture, cochez **I'm 18 or older** et **I accept the terms and conditions** (la charte de la communauté), puis, si l'USJ ne l'a pas déjà fourni, indiquez votre campus (page **About you**). Vous pouvez ajouter votre faculté dans votre profil : elle n'est montrée que sur la fiche de la personne, aux membres avec qui vous voyagez.
3. Pour **conduire**, confirmez en plus (**Before you drive**) que vous avez un permis valide et que la voiture est assurée. Aucun document n'est demandé ; une fausse déclaration peut mener à une suspension.

## 2. Trouver un trajet (passager)

1. Sur **Home**, touchez **Where to?** et choisissez un campus.
2. Placez votre point de prise en charge sur la carte, de préférence un coin de rue ou un repère proche plutôt que votre porte.
3. Les conducteurs qui font déjà ce trajet s'affichent, classés par détour le plus court puis par heure la plus proche. Ouvrez un trajet pour voir l'itinéraire, l'heure promise (**Arrives by**) et votre prise en charge, donnée en plage de quatre minutes.
4. Touchez **Request a seat**, avec une note facultative (200 caractères au plus). Vous pouvez en envoyer plusieurs : dès qu'une est acceptée, les autres sont retirées. Une demande expire après 12 heures ou 15 minutes avant le départ, au premier des deux termes.
5. Suivez la réponse dans **Requests**. À l'acceptation, une discussion s'ouvre avec le conducteur et le trajet apparaît dans **Trips**.

Vous pouvez annuler gratuitement jusqu'à 2 heures avant le départ (**Cancel my seat**) ; plus tard, l'annulation est dite tardive et le conducteur en est informé (si le portefeuille est activé, 50 % du prix revient au conducteur, en MODE TEST).

## 3. Proposer un trajet (conducteur)

1. Touchez **Offer a ride** sur **Home**. Choisissez le campus, le sens (vers le campus ou depuis le campus) et votre point de départ.
2. Fixez l'heure de départ et, pour un trajet vers le campus, l'heure d'arrivée au plus tard : c'est votre promesse aux passagers. Choisissez de 1 à 4 places et, si le trajet se répète, le jour de la semaine concerné (« Every Monday », par exemple ; les jours fériés sont sautés). Un trajet se publie au moins 30 minutes à l'avance et jusqu'à 7 jours à l'avance.
3. Quand une demande arrive, vous voyez le détour et la nouvelle heure d'arrivée : **Accept** ou **Decline**. Si un arrêt risque de vous faire dépasser votre promesse, l'application vous avertit et vous décidez.
4. Si vous modifiez le trajet (**Edit trip**), les passagers acceptés sont prévenus et peuvent annuler gratuitement. Pour annuler, **Cancel trip** : les passagers sont toujours remboursés.

## 4. Le jour du trajet

- Un rappel vous arrive une heure puis quinze minutes avant le départ.
- Le conducteur touche **Start trip** : ses passagers confirmés voient alors sa position sur la carte jusqu'à la fin du trajet. Cette position n'est jamais enregistrée, et seul le conducteur partage la sienne. **Navigate** ouvre Waze ou Google Maps avec tous les arrêts.
- Dans la discussion, des réponses rapides (« On my way », « I'm at the pickup », « 5 min late ») évitent de taper. Les numéros de téléphone ne sont jamais montrés.
- Si le passager ne vient pas, le conducteur touche **Absent** cinq minutes après l'heure de prise en charge. Si le conducteur ne vient pas, le passager peut le signaler.
- L'arrivée au campus est détectée grâce à la position du conducteur, ou signalée d'un toucher (**Arrived**, **I've arrived**) ; un retard de plus de 5 minutes sur la promesse laisse une marque de retard au conducteur, qu'il peut contester.

## 5. Sécurité et vie privée

- Votre nom complet n'apparaît que dans le contexte d'un trajet (résultats, demandes, discussion) ; sur les cartes et les arrêts, il est abrégé (« Maya K. »). La marque **✓ Verified** apparaît après un premier trajet terminé, ou une conduite avec au moins un passager, et reste acquise.
- Pour **signaler** (**Report**) ou **bloquer** (**Block**) quelqu'un, ouvrez le menu ⋯ de la discussion ou la fiche de la personne. Un modérateur examine chaque signalement ; la personne n'est pas informée de son auteur. **Profile** liste vos signalements et les membres bloqués.
- Le **Privacy centre** (dans **Profile**) permet de gérer vos consentements, de télécharger vos données et de supprimer votre compte ; il liste d'abord ce qu'il faut régler (réservations à venir).
- En cas de danger, composez le 112 (police), le 140 (Croix-Rouge) ou le 125 (Défense civile) ; l'écran **Emergency**, s'il est activé, les regroupe.
- Le portefeuille de l'application, s'il est activé, reste en **MODE TEST** : aucune somme réelle n'y circule.

Questions fréquentes : l'aide de l'application (**Help & contact**) et le [guide utilisateur](README.md) (en anglais).

TODO(docs): vérifier ce démarrage rapide contre le guide utilisateur terminé et contre l'application livrée, et le faire signer (B109) ; les écrans et les libellés cités viennent des conceptions (05, `docs/design/copy/en.draft.json`), pas d'une exécution sur appareil.
