# Segment Audio Player

Static demo for loading local audio fixtures by `audioId`, rendering the real waveform, and overlaying diarization-style segments from the URL.

## Run locally

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:4173/`.

## Run with Docker

```bash
docker build -t segment-audio-player .
docker run --rm -p 4173:80 segment-audio-player
```

Open `http://127.0.0.1:4173/`.

## URL parameters

- `audioId`: resolves through [`audio/manifest.json`](./audio/manifest.json)
- `segments`: comma-separated ranges like `0.5-1.4,2.2-4.0`

Example:

`http://127.0.0.1:4173/?audioId=session-12s&segments=0.5-1.4,2.2-4.0,10.4-15.0`

## Project layout

- `index.html`, `styles.css`, `script.js`: app shell and player logic
- `audio/`: local demo files plus the manifest
- `docs/reference-images/`: saved visual references from earlier iterations

## Notes

- Audio files are local fixtures, not database-backed assets.
- Waveforms are rendered from the real loaded audio via `wavesurfer.js`.
