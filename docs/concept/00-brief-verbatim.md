# Concours étudiant – Création d'une application de covoiturage pour la communauté de l'USJ

Source: https://usj.edu.lb/fr/a_venir/concours-etudiant-creation-dune-application-de-covoiturage-pour-la-communaute-de-lusj
Published on the page: Mercredi 23 septembre 2026. Captured: 2026-09-25 (verbatim page text below, navigation chrome removed).

---

Chers étudiants,

Dans le cadre de son engagement en faveur de l'innovation, du développement durable et de la solidarité, l'Université Saint-Joseph de Beyrouth (USJ) lance un concours invitant ses étudiants à concevoir une application de covoiturage destinée à l'ensemble de la communauté de l'USJ : étudiants, enseignants et membres du personnel des services généraux (PSG).

Cette initiative répond à plusieurs enjeux qui nous concernent tous. En favorisant le partage des trajets, le covoiturage contribue à réduire le nombre de véhicules en circulation, la consommation de carburant et les émissions polluantes. Il constitue ainsi un geste concret de responsabilité sociale et écologique et participe à la préservation de notre environnement. Dans un contexte où les frais de carburant pèsent lourdement sur les budgets, cette application offre également une solution pratique, économique et solidaire. Elle permettra aux membres de la communauté de mutualiser leurs déplacements, de s'entraider au quotidien et de tisser de nouveaux liens d'amitié entre personnes partageant des itinéraires communs.

Le concours est ouvert aux candidatures individuelles ou en équipe, selon les critères suivants :

## Niveau de livrable

Le concours vise un prototype fonctionnel et démontrable (MVP), avec une architecture pensant déjà au passage à l'échelle et à un déploiement réel si le projet est retenu.

## Fonctionnalités

L'application devra notamment permettre :

- l'authentification des utilisateurs via leur compte institutionnel ;
- la publication, la modification et l'annulation de trajets ;
- la recherche et la consultation de trajets disponibles ;
- la gestion des demandes de participation à un trajet ;
- la communication entre conducteurs et passagers ;
- l'envoi de notifications relatives aux trajets et aux demandes.

Les participants sont libres de proposer toute fonctionnalité complémentaire susceptible d'améliorer l'expérience utilisateur, la sécurité, la fiabilité ou l'efficacité du service. À titre d'exemples, les pistes suivantes pourront être envisagées:

- un système de profils/vérification (photo, informations sur le véhicule) et d'évaluation (notation conducteur/passager) ;
- un mécanisme de signalement/modération en cas d'abus ou de comportement inapproprié ;
- une attention particulière à la protection des données personnelles des utilisateurs ;
- une estimation/affichage de l'impact environnemental (par exemple, calcul du nombre de kilomètres mutualisés et une estimation des émissions de CO₂ évitées, etc.);
- la gestion des trajets récurrents et le support du multi-campus.

## Contraintes

- L'application devra être utilisable sur les principales plateformes mobiles, au minimum Android et iOS.
- L'accès doit être aux membres de la communauté USJ uniquement.
- Les solutions proposées devront privilégier des technologies, bibliothèques et services gratuits et/ou open source.
- Les dépendances à des services commerciaux payants devront être évitées ou clairement justifiées.
- Le code source complet devra être fourni à l'USJ afin de garantir la maintenance et l'évolution de la solution.

## Exigences de Sécurité et de Protection des Données

Les solutions proposées devront intégrer les mesures minimales suivantes :

- Authentification obligatoire via le compte institutionnel USJ (SSO).
- Accès réservé à la communauté USJ et contrôle des droits d'accès selon les rôles.
- Chiffrement des communications entre l'application et les serveurs (HTTPS/TLS).
- Protection des données personnelles et limitation de la collecte aux informations strictement nécessaires.
- Les informations sensibles (adresses, identifiants, données de trajet, historique des échanges) doivent être protégées contre tout accès non autorisé.
- Les numéros de téléphone personnels ne doivent pas être exposés directement lorsqu'une alternative sécurisée est possible.
- La géolocalisation ne doit être activée qu'avec le consentement explicite de l'utilisateur.
- Utilisation de données fictives pour le développement, les tests et les démonstrations.
- Respect des bonnes pratiques de développement sécurisé (OWASP Top 10).
- Protection contre les vulnérabilités courantes (injections, XSS, contrôle d'accès défaillant, exposition de données sensibles, etc.).
- Fourniture d'une description des mesures de sécurité mises en œuvre dans la documentation du projet.

Les projets informatiques sont soumis à une validation de sécurité par l'USJ avant toute mise en production. L'USJ se réserve le droit de demander des corrections de sécurité avant le déploiement de la solution.

## Livrables

Chaque projet devra inclure :

- le code source complet ;
- la documentation technique ;
- un guide d'installation et de déploiement ;
- un guide utilisateur ;
- une présentation et une démonstration de la solution.

## Modalités

La participation est ouverte aux étudiants de l'USJ, individuellement ou en équipe.

La date limite pour soumettre le projet finalisé avec tous les livrables est le lundi 18 janvier 2027 à 13h00 à M. Ibrahim El Bitar : ibrahim.bitar2@usj.edu.lb

Pour toute information ou demande d'explication, prière de contacter M. Ibrahim El Bitar : ibrahim.bitar2@usj.edu.lb

## Transfert de compétences (handover)

Le lauréat s'engage à accompagner le transfert de la solution vers les équipes techniques de l'USJ pendant une période d'environ 4 à 6 semaines après l'annonce des résultats, incluant une séance de passation, la documentation complète et la disponibilité pour répondre aux questions techniques.

## Prix pour le gagnant ou l'équipe gagnante

- 2000$
- Adoption officielle de l'application par l'USJ avec mention des auteurs
- Collaboration avec le STI pour finaliser et déployer la solution
- Attestation officielle

L'USJ recherchera en particulier des solutions fiables, ergonomiques, innovantes, facilement maintenables et susceptibles d'être déployées à l'échelle de l'Université. En participant au concours, les auteurs acceptent que l'USJ puisse utiliser, adapter et faire évoluer la solution proposée dans le cadre de ses activités, tout en mentionnant les auteurs du projet.

Nous comptons sur votre créativité, vos compétences et votre esprit d'initiative pour imaginer une solution utile, responsable et fédératrice. Ensemble, faisons de nos déplacements une occasion de protéger l'environnement, de soutenir les membres de notre communauté et de renforcer les liens qui nous unissent.

Nous attendons avec enthousiasme vos propositions.

---

## Participant context (from the student, 2026-09-25)

- Solo entrant (the student + Claude Code as the AI pair). USJ student, also a Product-team intern at a crypto company.
- 20+ hours/week available. Today is 2026-09-25 → ~16 weeks to the 2027-01-18 13:00 deadline.
- Machine: Windows 11 PC. **No Mac** → iOS must be built/tested via cloud (e.g., EAS Build) or borrowed hardware.
- Prior experience: Supabase, Lovable (React/TS web apps), Expo/React Native mobile QA (iOS simulator, Maestro), security/QA bug hunting, C++ course work.
- Stack is NOT pre-decided — research must choose.
- The student will email M. Ibrahim El Bitar with every open question; research should produce that question list.
