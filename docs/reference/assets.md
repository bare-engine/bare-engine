# Assets

`bare.asset` loads and holds textures, atlases and animations. Usually you don't need it: GameObjects load their images by name, and animations load their frames when they first play. See the [Assets guide](../guide/assets) for where to put files.

```ts
await bare.asset.LoadTexture('backgrounds/sky');   // public/images/backgrounds/sky.png
const sky = bare.asset.GetTexture('backgrounds/sky');
```

## Textures

Texture names are paths relative to `public/images/`, without the extension. Images from the texture atlas and `public/initial/` are already loaded when the game starts.

| Method | Description |
| --- | --- |
| `LoadTexture(name)` | Load a `.png` from `public/images/`, served as `.webp`. Resolves with the texture; already loaded or loading textures aren't fetched twice. A failed request is tried once more, 0.5 s later; if that fails too, it resolves with a red placeholder pixel, which isn't kept, so a later call tries again. |
| `LoadTextureBatch(names, onProgress?)` | Load several textures in parallel. `onProgress(loaded, total)` is called each time one is in, for a loading bar: already loaded ones count right away, and a failed one counts too (as the red pixel), so it always reaches `total`. |
| `GetTexture(name)` / `HasTexture(name)` | A loaded texture, or whether it's loaded. For a name that isn't loaded, `GetTexture` returns a red placeholder pixel and warns in development. |
| `AddTexture(name, texture)` | Register a texture you made, for example a `RenderTexture`, so it can be used by name. |
| `RemoveTexture(name)` | Forget a texture. |
| `whiteTexture` | Property: a 1x1 white pixel, also registered as `PIXEL`. |
| `missingTexture` | Property: the 1x1 red pixel a failed load resolves with. |

## Atlases

| Method | Description |
| --- | --- |
| `LoadAtlas(path)` | Load `<path>.json` and `<path>.png` (served as `.webp`) from `public/images/` and add every image in it by name. |

The atlas built from `texturePackImages/` is loaded automatically.

`src/generated/assets.ts` lists the atlas (`Asset.Image.ALIEN_FIELD` for `public/images/alienField.json`) and every image in it (`Asset.Image.COW_BODY`). An image from an atlas you load yourself only shows after `LoadAtlas` is done. Used before that, it draws a red pixel, and in development the console says which atlas to load:

```ts
await bare.asset.LoadAtlas(Asset.Image.ALIEN_FIELD);
this.AddGameObject(Asset.Image.COW_BODY);
```

## Animations

| Method | Description |
| --- | --- |
| `AddAnimation(name, frames, framesPerSecond = 8, loop = true, removeOnComplete = false)` | Define an animation in code, like an entry in `settingsData.json`'s `animations`. |
| `GetAnimation(name)` | The animation's data, or `undefined`. |

See [Animations](../guide/animations) for defining and playing them.
