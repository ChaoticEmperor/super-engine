# Game assets

Put assets in a folder per category, for example `assets/characters/`, `assets/props/`, `assets/environment/`.
The first folder is the category and deeper folder names become tags. Add an optional `<file>.meta.json`
next to a file to give it a title, description and extra tags:

```json
{"title": "Hero", "description": "Player character", "tags": ["wip", "rigged"]}
```

The asset viewer (`/assets/`) is built from this folder on every deploy. Supported: `.glb`/`.gltf` (3D viewer),
images, audio and anything else as a download.
