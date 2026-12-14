# PD Measure

Pupillary distance (PD) and spectacle-fitting measurements from a phone or tablet camera.
Runs fully in the browser — nothing is uploaded. Face model: MediaPipe Face Landmarker (Apache-2.0), bundled locally.

## What it measures
| Value | How |
|---|---|
| Distance PD (binocular) | Iris-centre landmarks (478-point 3D mesh), median of a 12-frame burst, scaled by an ID-1 card (85.60 mm) on the forehead, corrected for card-to-pupil depth and for the eyes converging on the camera (centre-of-rotation model) |
| Mono PD R / L | Split at the nasal-bridge midline, compensated for head yaw using landmark depth |
| Near PD, near monos | Spectacle-plane centration for the near working distance (default 40 cm) |
| Fitting height R / L | Pupil to lens-box bottom in the lens plane, corrected for camera-height parallax and vertical eye rotation |
| A, B, DBL, frame PD | Boxing system, measured in the lens plane |
| Iris diameter, canthal widths, face width, camera distance | From the same scale |
| Error estimate (1σ) | Card edges, card depth, landmark scatter, eye model, head turn |

Accuracy depends on the photo: with the card, good light and the phone at eye level, ±0.5–1 mm is typical; iris-only mode is about ±2 mm.

## Run it
Live camera needs HTTPS (or `localhost`):

```bash
cd pd-measure
npx http-server -p 8080        # then open http://localhost:8080 on this computer
```

To use it on a phone, put the `pd-measure` folder on any HTTPS host (GitHub Pages, Netlify Drop, Firebase Hosting) and open the link; "Add to Home screen" installs it as an app that works offline.

## Files
- `index.html` – screens and styles · `app.js` – camera, auto-capture, marking, results · `pd-math.js` – measurement science (pure functions)
- `vendor/` – MediaPipe tasks-vision 0.10.35 · `models/` – face model (`.task`, plus a `.model.js` copy for hosts that cannot serve `.task`)
