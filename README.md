# Segment Audio Player

Minimal Streamlit wrapper around `audix`: resolve a local fixture by `audioId`, decode it with `librosa`, and overlay the `segments` ranges as highlighted regions.

## Run locally

```bash
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -m streamlit run app.py
```

Open `http://127.0.0.1:8501/`.

## Run with Docker

```bash
docker build -t segment-audio-player .
docker run --rm -p 8501:8501 segment-audio-player
```

Open `http://127.0.0.1:8501/`.

## URL parameters

- `audioId`: resolves through [`audio/manifest.json`](./audio/manifest.json)
- `segments`: comma-separated ranges like `0.5-1.4,2.2-4.0`

Example:

`http://127.0.0.1:8501/?audioId=session-12s&segments=0.5-1.4,2.2-4.0,10.4-15.0`

The app intentionally renders only the player component.
