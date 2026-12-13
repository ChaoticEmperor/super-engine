# Game assets

Put assets in a folder per category, for example `assets/characters/`, `assets/props/`, `assets/environment/`.
The first folder is the category and deeper folder names become tags. Add an optional `<file>.meta.json`
next to a file to give it a title, description and extra tags:

```json
{"title": "Hero", "description": "Player character", "tags": ["wip", "rigged"]}
```

The asset viewer (`/assets/`) is built from this folder on every deploy. Supported: `.glb`/`.gltf` (3D viewer),
images, audio and anything else as a download.

## URLs

- Asset viewer: https://chaoticemperor.github.io/super-engine/assets/
- A single asset opens directly: `https://chaoticemperor.github.io/super-engine/assets/#files%2Fprops%2Fsample-crate.glb`
- Raw files (after the next deploy): `https://chaoticemperor.github.io/super-engine/files/<category>/<file>`, for example `.../files/props/sample-crate.glb`
- Animation viewer: https://chaoticemperor.github.io/super-engine/animations/
- Game: https://chaoticemperor.github.io/super-engine/game/
