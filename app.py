from __future__ import annotations

import json
import re
from pathlib import Path

import librosa
import numpy as np
import streamlit as st
from streamlit_advanced_audio import CustomizedRegion, WaveSurferOptions, audix

APP_ROOT = Path(__file__).resolve().parent
MANIFEST_PATH = APP_ROOT / "audio" / "manifest.json"
SEGMENT_PATTERN = re.compile(
    r"^\s*((?:\d+\.\d+)|(?:\d+)|(?:\.\d+))\s*-\s*((?:\d+\.\d+)|(?:\d+)|(?:\.\d+))\s*$"
)


def query_value(name: str) -> str:
    value = st.query_params.get(name, "")
    return str(value[0] if isinstance(value, list) else value or "")


@st.cache_data(show_spinner=False)
def load_manifest() -> list[dict[str, str]]:
    data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    tracks = data.get("audios", [])
    return [
        track
        for track in tracks
        if isinstance(track, dict)
        and all(isinstance(track.get(field), str) for field in ("id", "src"))
    ]


def resolve_track() -> Path:
    tracks = load_manifest()
    if not tracks:
        raise ValueError("The audio manifest is empty.")

    audio_id = query_value("audioId").strip()
    track = next((item for item in tracks if item["id"] == audio_id), tracks[0])
    return (APP_ROOT / track["src"]).resolve()


def parse_segments(duration: float) -> list[CustomizedRegion]:
    regions: list[CustomizedRegion] = []

    for token in query_value("segments").split(","):
        candidate = token.strip()
        if not candidate:
            continue

        match = SEGMENT_PATTERN.fullmatch(candidate)
        if not match:
            continue

        start = float(match.group(1))
        end = min(float(match.group(2)), duration)

        if 0 <= start < end:
            regions.append(
                CustomizedRegion(start=start, end=end, color="rgba(205, 150, 126, 0.52)")
            )

    return regions


@st.cache_data(show_spinner=False)
def load_audio(track_path: str) -> tuple[np.ndarray, int, float]:
    audio, sample_rate = librosa.load(track_path, sr=None, mono=False)
    audio = np.asarray(audio, dtype=np.float32)
    duration = float(librosa.get_duration(y=audio, sr=sample_rate))

    if audio.ndim == 2:
        audio = np.ascontiguousarray(audio.T)
    else:
        audio = np.ascontiguousarray(audio)

    return audio, sample_rate, duration


st.set_page_config(page_title="audix", layout="wide", initial_sidebar_state="collapsed")
st.markdown(
    """
    <style>
    [data-testid="stHeader"],
    [data-testid="stToolbar"],
    [data-testid="stDecoration"],
    #MainMenu {
      display: none;
    }

    .main .block-container {
      max-width: none;
      padding: 0.75rem 1rem 0;
    }
    </style>
    """,
    unsafe_allow_html=True,
)

try:
    track_path = resolve_track()
    with st.spinner("Loading audio..."):
        audio, sample_rate, duration = load_audio(str(track_path))
except Exception as error:
    st.error(str(error))
    st.stop()

audix(
    data=audio,
    sample_rate=sample_rate,
    wavesurfer_options=WaveSurferOptions(
        wave_color="#8e837b",
        progress_color="#241d19",
        height=220,
        bar_width=4,
        bar_gap=2,
        bar_radius=2,
        cursor_color="#8b3a16",
        cursor_width=2,
        hide_scrollbar=True,
        normalize=True,
    ),
    customized_regions=parse_segments(duration),
    key=f"{track_path.name}:{query_value('segments')}",
)
