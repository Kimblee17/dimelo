# Dímelo — consignes de développement

App PWA (React + TypeScript) d'entraînement à la production orale et écrite en espagnol.

- `CONTEXTE.md` est **figé** : ne jamais le modifier.
- À **chaque commit**, mettre à jour `JOURNAL.md` (nouvelle entrée datée en tête) et `A_FAIRE.md` (cocher ou retirer ce qui est fait, ajouter ce qui est découvert).
- Design de référence : `docs/superpowers/specs/2026-11-29-app-espagnol-design.md`.
- Langue du projet : français (commits, docs, interface). Contenu pédagogique : espagnol d'Espagne.
- `sources/` contient les fichiers personnels de l'utilisateur (decks Anki, PDF) : jamais commité. Ne jamais copier de phrases des livres telles quelles dans le contenu.
- Les modules de logique (`checker`, `srs`, `ladder`, `session`, `challenges`, `journey`, `placement`, `progression`) restent purs : ils ne dépendent ni de React, ni de Dexie, ni du navigateur.
