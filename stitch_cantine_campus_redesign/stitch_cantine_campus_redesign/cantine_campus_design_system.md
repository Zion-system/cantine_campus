---
name: "Cantine Campus — Brazzaville"
description: "Système de design chaleureux, contrasté et accessible pour la cantine scolaire et universitaire Cantine Campus à Brazzaville."
---

## Overview

**Cantine Campus** adopte une identité éditoriale et fonctionnelle inspirée de l'hospitalité contemporaine de Brazzaville : un fond lin chaud (`#FBF9F5`) qui repose l'œil, un vert forêt du Congo profond (`#003B28` / `#14533C`) qui ancre la confiance et la lisibilité, et une touche mangue-latérite (`#9E4300` / `#D96B27`) réservée aux appels à l'action et repères clés.

L'interface s'adresse à trois publics distincts sur un même langage visuel :
- **Étudiants** : parcours rapide sur mobile et ordinateur pour consulter le menu du jour, commander et payer au comptoir.
- **Personnel (STAFF)** : traitement fluide des commandes au comptoir, optimisé pour le tactile sur mobile et la lecture tabulaire sur grand écran.
- **Gérant (MANAGER)** : gestion claire du catalogue de plats et des disponibilités sans surcharge analytique.

## Colors

Les couleurs suivent un contraste WCAG AA strict (≥ 4,5:1 pour le texte courant, ≥ 3:1 pour les grands titres et composants). Les statuts ne reposent jamais uniquement sur la couleur : chaque badge associe une teinte sémantique, une icône et un libellé explicite.

```yaml
colors:
  primary: "#003B28"
  on-primary: "#FFFFFF"
  primary-container: "#14533C"
  on-primary-container: "#E2F7EC"
  secondary: "#9E4300"
  on-secondary: "#FFFFFF"
  secondary-container: "#FFEDE6"
  on-secondary-container: "#552100"
  tertiary: "#552221"
  on-tertiary: "#FFFFFF"
  tertiary-container: "#FFEDEB"
  on-tertiary-container: "#380C0C"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#690005"
  success: "#14533C"
  on-success: "#FFFFFF"
  success-container: "#D7F3E4"
  on-success-container: "#002115"
  warning: "#854D0E"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#422006"
  info: "#0F5257"
  on-info: "#FFFFFF"
  info-container: "#D7F0F2"
  on-info-container: "#062A2D"
  background: "#FBF9F5"
  on-background: "#1B1C1A"
  surface: "#FBF9F5"
  surface-dim: "#EAE8E4"
  surface-bright: "#FFFFFF"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#F5F3EF"
  surface-container: "#EFEEEA"
  surface-container-high: "#E4E2DE"
  on-surface: "#1B1C1A"
  on-surface-variant: "#404943"
  outline: "#57605B"
  outline-variant: "#C8C6C3"
  inverse-surface: "#30312E"
  inverse-on-surface: "#F2F0ED"
```

## Typography

La hiérarchie associe **Radio Canada Big** pour les titres expressifs et immédiatement lisibles, **Plus Jakarta Sans** pour le corps de texte et les formulaires, et **Red Hat Mono** pour les numéros de commande et montants en FCFA (avec `tabular-nums`).

```yaml
typography:
  display-lg:
    fontFamily: "Radio Canada Big"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Radio Canada Big"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Radio Canada Big"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Radio Canada Big"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.15px
  headline-sm:
    fontFamily: "Radio Canada Big"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.15px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-lg:
    fontFamily: "Red Hat Mono"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

L'espacement repose sur une grille stricte de **4px / 8px**.
- **Mobile (`390px`)** : grille fluide à 1 colonne (ou 2 colonnes compactes uniquement si pertinent), marges latérales de `16px`, navigation par barre inférieure fixe pour les espaces à onglets et zones tactiles d'au moins `44px`.
- **Ordinateur / Tablette (`1280px`)** : conteneur centré `max-w-7xl` avec navigation latérale ou barre supérieure dédiée au rôle, grilles multi-colonnes (catalogue 3 colonnes + panier latéral persistant côté étudiant ; tableau ou colonnes de statuts côté STAFF ; vue liste/formulaire côte à côte côté MANAGER).

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  page-mobile: 16px
  page-desktop: 32px
```

## Elevation & Depth

La hiérarchie s'appuie d'abord sur les **couches tonales** (`surface` `#FBF9F5` → `surface-container-low` `#F5F3EF` → `surface-container-lowest` `#FFFFFF`) accompagnées de bordures nettes `1px` (`outline-variant` `#C8C6C3`). Les cartes interactives et panneaux flottants utilisent une ombre ambiante très diffuse (`0 4px 16px rgba(27, 28, 26, 0.06)`), sans jamais empiler d'ombres lourdes.

## Shapes

Les cartes de plats, commandes et formulaires adoptent des coins généreux (`16px` / `lg`) pour une sensation accueillante. Les boutons principaux, filtres de catégories et badges de statut utilisent la forme pilule (`9999px` / `full`), tandis que les champs de saisie et vignettes d'images internes restent sur un rayon `12px` (`md`).

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Les transitions sont rapides, précises et respectent `prefers-reduced-motion`. Seules les propriétés `transform`, `opacity` et `color` sont animées. Aucune animation décorative en boucle.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Ton** : Français simple, direct, chaleureux, avec un **tutoiement cohérent** (« Tu n'as pas encore de commande », « Vérifie ton mot de passe »).
- **Règle financière** : Tous les prix s'affichent sans décimales avec un espace insécable avant `FCFA` (ex. `1 000 FCFA`, `500 FCFA`). Mention systématique « À régler au comptoir » sur les récapitulatifs et confirmations.
- **Libellés d'action** : Verbes d'action précis (`Ajouter au panier`, `Passer la commande`, `Marquer comme prête`, `Enregistrer le plat`). Jamais `OK` ou `Soumettre`.
- **États vides et erreurs** : Toujours expliquer ce qui se passe et proposer l'action suivante (`Réessayer`, `Effacer les filtres`, `Voir le menu du jour`), sans jamais inventer de fausses données ou statistiques.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Alert** → `@components/alert.html` — `alert-info`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
