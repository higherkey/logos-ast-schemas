# Project Logos — Open AST Schema Registry

[![Deploy to GitHub Pages](https://github.com/higherkey/logos-ast-schemas/actions/workflows/deploy.yml/badge.svg)](https://github.com/higherkey/logos-ast-schemas/actions/workflows/deploy.yml)

This repository serves as the official, standalone public registry for **Project Logos Abstract Syntax Tree (AST) schemas**. 

It contains open-source, mathematically deterministic rules schemas for tabletop RPG systems (such as *Powered by the Apocalypse*, *Forged in the Dark*, and generic d20 SRDs).

## 🌐 Public Dashboard
View the live interactive catalog and inspect schemas directly at:
👉 **[https://higherkey.github.io/logos-ast-schemas](https://higherkey.github.io/logos-ast-schemas)**

## 📦 Directory Structure
- `index.html`, `styles.css`, `app.js` — Zero-dependency web dashboard for inspecting schemas and copying raw endpoint URLs.
- `schemas/index.json` — Central catalog manifest listing all published AST schemas, versions, and licenses.
- `schemas/*.json` — Individual AST schema definitions and node execution trees.
- `campaigns/index.json` and `campaigns/*/` — Starter campaign packs, locations, NPCs, encounters, and per-pack license/attribution files.
- `scripts/validate-content.mjs` — Zero-dependency validator checking schemas, formulas, move tiers, and campaign pack integrity.

## ✅ Validation
Run the content validator locally before opening a pull request:
```bash
node scripts/validate-content.mjs
```

## 🤝 Contributing
Have an open-source SRD or custom ruleset schema to share?
Submit a proposal using our [AST Schema Issue Template](https://github.com/higherkey/logos-ast-schemas/issues/new?template=submit_schema.md).

## 📄 Licensing
The web catalog application (`index.html`, `styles.css`, `app.js`) is licensed under AGPLv3. Each AST schema and campaign pack carries its own open license (such as CC-BY 4.0, CC-BY 3.0, or ORC), specified inside each file's `license` field and campaign `LICENSE`/`ATTRIBUTION.md`.