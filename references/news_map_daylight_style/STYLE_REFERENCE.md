# Daylight Aerial Map Explainer — Visual Reference

**Source video:** `d:\telemetry-video\input\ZkVe9pum9ca75BuG.mp4` (`720×1280` vertical 9:16, `30 fps`, `82.6s`, AAC audio)
**Saved frames:** `r_4.png`, `r_16.png`, `r_30.png`, `r_46.png`, `r_62.png`, `r_76.png` (inside this same folder)

---

## Visual Style Checklist (what makes this look so clean & viral)

1. **Map Palette — True-Color Daylight Satellite**
   - Natural Google Earth / Sentinel-2 colors (no heavy dark blue filter).
   - Deep teal open ocean, bright emerald-turquoise shallow reefs around the Florida Keys, natural olive/green inland terrain, warm tan urban rooftops in Havana.

2. **Aircraft & Munitions — Photorealistic Top-Down Cutouts + Soft Shadows**
   - Gunmetal-gray **F-35 fighter jets** flying in tight 4-ship echelon formation (not flat vector triangles).
   - Support aircraft (**HC-130J**) and converging **Small Diameter Bombs** over the harbor target.
   - Real **offset ground shadows** underneath every plane so the jets float visibly above the terrain.

3. **Minimal Map Labels & Markers**
   - Tiny plain **`ILLUSTRATION`** text tucked in the top-left corner (tasteful, trustworthy, zero clutter).
   - Clean rounded **white speech-bubble location tags** with a small downward triangle pointer (`Havana`, `Guantánamo Bay`).
   - Simple crisp **red dot + thin ring** for focal points—no heavy HUD boxes or noisy borders.

4. **Captions — Punchy 2–4 Word Centered Dark Pills**
   - Short phrase-by-phrase captions centered near the lower third inside a soft charcoal translucent pill:
     - `took off`
     - `while an HC-130J`
     - `They closed in`
     - `the bombs slammed into`
     - `extra US forces`
     - `and flew back to bases`
   - Bold clean sans-serif white text—effortless to read even on mute while scrolling X/Reels/Shorts.

5. **6-Beat Story Flow**
   1. **Airfield takeoff** (`r_4.png`) — 4 F-35s lifting off in echelon over the runway with cast shadows.
   2. **Support aircraft over Florida Keys** (`r_16.png`) — HC-130J passing emerald coastal shallows.
   3. **Southbound 4-ship approach** (`r_30.png`) — 4 F-35s heading south toward the `Havana` pointer tag.
   4. **Havana Harbor strike** (`r_46.png`) — close zoom into daylight Havana Harbor with Small Diameter Bombs converging on the port.
   5. **Regional posture note** (`r_62.png`) — crisp red pin + white pointer tag on `Guantánamo Bay`.
   6. **Northbound return flight** (`r_76.png`) — 4 F-35s banking back across the Keys toward base.

---

## How to Build This Version Later

When ready to create **`us_cuba_strike_map_v2.mp4`** in this exact style:
- Choose format: **9:16 vertical (`1080×1920`)** or **16:9 landscape (`1280×720`)**.
- Generate daylight top-down satellite plates (airfield, Florida Keys → Cuba, Havana Harbor, Guantánamo Bay) + clean top-down photorealistic F-35 / HC-130J cutouts into `public/assets/`.
- Optional audio: add a phone voiceover or local synthesized SFX bed (subtle jet whoosh + muted impact thump).
- Keep all earlier presets (`gaze`, `sports`, `card-grid`, `predictions`, and current `NewsMapHUD`) untouched by adding a new `NewsMapDaylight` composition if desired.

