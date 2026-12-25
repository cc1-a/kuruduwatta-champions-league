# KCL 3D Bust Models (`public/models/`)

This directory holds optional custom `.glb` sculptures for the four Kuruduwatta Champions League houses. Until custom files are added, `<BustStage />` displays museum-grade studio marble and antique-gold bust imagery from `public/images/` (seamless edge cutout + interactive drag/hover 3D parallax) with **zero console 404 requests**, and automatically upgrades to a full 360° Three.js WebGL `OrbitControls` stage once a `.glb` is uploaded or loaded.

## Expected Filenames

Place exported binary glTF 2.0 files here using these exact lowercase names:

| House | File path | Inspiration |
| --- | --- | --- |
| Invictus | `public/models/invictus.glb` | Ares / Nike — bold bronze-gold crest, crimson rim |
| Virtus | `public/models/virtus.glb` | Athena / Apollo — olive-leaf diadem, sapphire rim |
| Gloria | `public/models/gloria.glb` | Helios / Zeus — radiant corona rays, antique-gold rim |
| Fortuna | `public/models/fortuna.glb` | Tyche / Hermes — braided oak-and-laurel crown, emerald rim |

> Optional: You can also keep a neutral sculpture for the hero stage or swap models at runtime using the `modelUrlOverride` prop.

## Modeling & Export Guidelines

- **Format**: Binary glTF 2.0 (`.glb`), Y-up, facing **`+Z`**.
- **Triangle budget**: **25,000 – 60,000 tris** recommended for smooth 60 fps drag-to-rotate on desktop and mobile. Keep compressed file sizes ideally under **5 MB** per bust.
- **Textures & compression**:
  - Embedded `1024×1024` or `2048×2048` PBR maps (`metallic-roughness` workflow).
  - Albedo / Base Color in **sRGB**; Roughness, Metallic, and Normal maps in **Linear**.
  - Optional: KTX2 / WebP textures or meshopt compression if your loader setup adds decoders. *(Default `<BustStage />` uses stock `GLTFLoader` with standard embedded `.glb` textures and no external WASM decoder dependency.)*
- **PBR Tuning**:
  - White Carrara marble: `roughness` **0.28–0.46**, `metalness` **0.0–0.04**.
  - Antique gold inlays / crowns: `roughness` **0.22–0.32**, `metalness` **0.85–0.94**.
  - Keep slight normal-map micro-relief along carved curls and toga folds so the museum key spotlight and back-rim light catch crisp edges.
- **Pivot & Scale**:
  - Center the bust horizontally on **`X = 0, Z = 0`**.
  - Place the bottom flat face of the chest truncation / socle near **`Y = 0`**.
  - `<BustStage />` automatically normalizes scale and seats the bounding-box bottom cleanly onto the turned marble pedestal disc.

## Previewing Models in the Browser (No Rebuild Needed)

1. Open the **Organizer Drawer** inside the app.
2. Select a local `.glb` file in the 3D Bust Preview control.
3. The app creates a temporary object URL (`URL.createObjectURL(file)`) and passes it into `<BustStage modelUrlOverride={previewUrl} />` so you can inspect lighting, silhouette, molten rim color, and 360° orbit immediately before committing the file to `public/models/`.

## Enabling Static Auto-Loading for Committed `.glb` Files

By default, `<BustStage />` keeps `probeStaticModel={false}` so the starter app produces zero `404` network warnings before you supply `.glb` files.

Once you place one or more files in `public/models/`:

1. Pass `probeStaticModel={true}` on the `<BustStage house={house} probeStaticModel />` instances you want to load from disk.
2. `<BustStage />` issues a quiet `HEAD` check (verifying `res.ok` and a non-HTML content type so Vite's SPA fallback is ignored) before invoking `GLTFLoader`.
3. If a file is missing or fails to decode, `<BustStage />` gracefully keeps the procedural marble sculpture and notifies `onModelStatusChange?.('error' | 'procedural')`.
