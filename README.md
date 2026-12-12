# Libaku AI

Veille des **appels d'offres**, **subventions** et **appels à l'innovation** pour les entreprises,
ONG et startups de RDC. *Libaku* signifie « chance, opportunité » en lingala.

Un produit de **CO ITECH SOLUTIONS**. Plan détaillé : document « Plan MVP Libaku AI ».

## Architecture

| Brique | Où | Rôle |
| --- | --- | --- |
| Application web Next.js (`src/`) | Hostinger Business (site Node.js) | Connexion, profil, registre légal, tableau de bord |
| Collecteur + pipeline IA (`worker/`) | Tâche planifiée (cron) Hostinger, toutes les 2 h | Collecte → extraction IA → score |
| Base de données | Supabase (projet `nmjtnhjnlsmkgiphrhie`, Europe) | 10 tables, sécurité RLS par entreprise |

Aucun document des clients n'est stocké : le registre légal garde seulement des numéros et des dates.

## Variables d'environnement

Copier `.env.example` en `.env` en local, ou les saisir dans hPanel (site Node.js > Variables
d'environnement). **Ne jamais envoyer `.env` sur GitHub.**

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` : Supabase > Project Settings > API
- `SUPABASE_SERVICE_ROLE_KEY` : clé serveur, réservée au collecteur
- `NEXT_PUBLIC_SITE_URL` : adresse publique (ex. `https://libaku.com`)
- `ANTHROPIC_API_KEY`, `LLM_MODEL` : modèle utilisé pour l'extraction

## Lancer en local

```bash
npm install
npm run dev        # application sur http://localhost:3000
npm run worker     # un cycle complet : collecte, extraction, score
```

## Déploiement sur Hostinger Business

1. hPanel > Sites web > Ajouter un site **Node.js**, connecté au dépôt GitHub `coitechs2025/libaku-ai`.
2. Commande de build : `npm run build` ; démarrage : `npm start` (Next.js est détecté automatiquement).
3. Saisir les variables d'environnement ci-dessus, puis redéployer.
4. Supabase > Authentication > URL Configuration : ajouter `https://<domaine>/auth/callback`.
5. Tâche planifiée : hPanel > site > Avancé > Cron Jobs, toutes les 2 heures (`0 */2 * * *`, heure UTC) :

```
/opt/alt/alt-nodejs22/root/bin/node --env-file=<chemin du site>/.env <chemin du site>/worker/run.mjs
```

Limites de l'offre Business : un cron s'arrête après 30 minutes, pas de processus permanent,
pas de Python. D'où un collecteur en JavaScript qui traite des lots limités.

## Ajouter une source

1. Créer `worker/sources/<nom>.mjs` qui exporte `collecter({ max })` et renvoie `[{ url, contenu }]`.
2. L'ajouter dans l'objet `CONNECTEURS` de `worker/collect.mjs`, avec **exactement** le nom de la
   ligne correspondante dans la table `sources`.
3. Vérifier d'abord les conditions d'utilisation du site. Pas de LinkedIn ni de contenu payant :
   les offres LinkedIn arrivent par les alertes email que chaque client transfère.

Sources branchées : **Mediacongo**. Les 29 autres sont enregistrées dans la table `sources`
et seront branchées une par une (voir le plan).

## État du MVP

- [x] Base Supabase : tables, sécurité RLS testée, 30 sources enregistrées
- [x] Application : connexion par lien email, création d'entreprise, profil, registre légal, tableau de bord
- [x] Collecteur Mediacongo, extraction IA, score par règles
- [ ] Alertes email et WhatsApp du matin
- [ ] Sources de la vague 1 restantes (ARMP, DGCMP, ReliefWeb, Banque mondiale, ONU, BAD)
- [ ] Recherche sémantique (embeddings) dans le score
- [ ] Résumé des dossiers d'appel d'offres (TDR), traduction, export Excel
