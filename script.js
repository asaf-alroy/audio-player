import WaveSurfer from "./node_modules/wavesurfer.js/dist/wavesurfer.esm.js";
import RegionsPlugin from "./node_modules/wavesurfer.js/dist/plugins/regions.esm.js";

const MANIFEST_URL = "./audio/manifest.json";
const SEEK_STEP_SECONDS = 0.5;

const playToggle = document.querySelector("#play-toggle");
const trackName = document.querySelector("#track-name");
const trackId = document.querySelector("#track-id");
const timeReadout = document.querySelector("#time-readout");
const waveformShell = document.querySelector("#waveform-shell");
const waveformOverlay = document.querySelector("#waveform-overlay");
const statusLine = document.querySelector("#player-status");
const waveform = document.querySelector("#waveform");

let wavesurfer;
let regionsPlugin;
let currentTrack = null;
let pendingSegments = [];
let waveformReady = false;

playToggle.addEventListener("click", async () => {
  if (!wavesurfer || !waveformReady) {
    return;
  }

  await wavesurfer.playPause();
});

waveformShell.addEventListener("keydown", async (event) => {
  if (event.key === " " || event.key === "Enter") {
    event.preventDefault();

    if (!playToggle.disabled) {
      await wavesurfer.playPause();
    }

    return;
  }

  if (!wavesurfer || !waveformReady) {
    return;
  }

  if (event.key === "ArrowRight") {
    event.preventDefault();
    wavesurfer.setTime(
      Math.min(wavesurfer.getCurrentTime() + SEEK_STEP_SECONDS, wavesurfer.getDuration())
    );
  }

  if (event.key === "ArrowLeft") {
    event.preventDefault();
    wavesurfer.setTime(Math.max(wavesurfer.getCurrentTime() - SEEK_STEP_SECONDS, 0));
  }
});

function readAudioId(params) {
  return params.get("audioId")?.trim() || "";
}

function readSegments(params) {
  const rawSegments = params.get("segments");

  if (!rawSegments || !rawSegments.trim()) {
    return [];
  }

  return rawSegments
    .split(",")
    .map((range) => {
      const match = range.match(
        /^\s*((?:\d+\.\d+)|(?:\d+)|(?:\.\d+))\s*-\s*((?:\d+\.\d+)|(?:\d+)|(?:\.\d+))\s*$/
      );

      if (!match) {
        return null;
      }

      const start = Number.parseFloat(match[1]);
      const end = Number.parseFloat(match[2]);

      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= end) {
        return null;
      }

      return { start, end };
    })
    .filter(Boolean)
    .sort((left, right) => left.start - right.start);
}

function setPlayToggleState(state, label) {
  playToggle.dataset.state = state;
  playToggle.setAttribute("aria-label", label);
}

function setWaveformState(state, message = "") {
  waveformShell.dataset.state = state;

  if (message) {
    waveformOverlay.textContent = message;
  }
}

function setStatus(message, isError = false) {
  statusLine.textContent = message;
  statusLine.classList.toggle("is-error", isError);
}

function formatTime(value) {
  const safeValue = Number.isFinite(value) ? Math.max(value, 0) : 0;
  const minutes = Math.floor(safeValue / 60);
  const seconds = safeValue - minutes * 60;

  return `${minutes}:${seconds.toFixed(1).padStart(4, "0")}`;
}

function syncTimeReadout(currentTime = 0, duration = 0) {
  timeReadout.textContent = `${formatTime(currentTime)} / ${formatTime(duration)}`;
}

async function bootstrap() {
  const params = new URLSearchParams(window.location.search);
  const requestedAudioId = readAudioId(params);

  pendingSegments = readSegments(params);
  syncTimeReadout();
  setWaveformState("loading", "Loading waveform...");
  setStatus("Loading audio library...");
  setPlayToggleState("play", "Play audio");

  try {
    const manifest = await fetchManifest();
    const track = resolveTrack(manifest, requestedAudioId);

    if (!track) {
      showError(buildUnknownAudioMessage(manifest, requestedAudioId));
      return;
    }

    currentTrack = track;
    trackName.textContent = track.label;
    trackName.title = track.label;
    trackId.textContent = `audioId=${track.id}`;

    initWaveSurfer();
    setStatus("Loading audio file...");

    const loadResult = wavesurfer.load(track.src);

    if (loadResult && typeof loadResult.then === "function") {
      await loadResult;
    }
  } catch (error) {
    showError(error instanceof Error ? error.message : "Unable to load the audio player.");
  }
}

async function fetchManifest() {
  const response = await fetch(MANIFEST_URL);

  if (!response.ok) {
    throw new Error("Unable to load the local audio manifest.");
  }

  const data = await response.json();
  const audios = Array.isArray(data.audios) ? data.audios : [];

  return audios.filter(
    (entry) =>
      entry &&
      typeof entry.id === "string" &&
      typeof entry.label === "string" &&
      typeof entry.src === "string"
  );
}

function resolveTrack(manifest, audioId) {
  if (!manifest.length) {
    throw new Error("The local audio manifest is empty.");
  }

  if (!audioId) {
    return manifest[0];
  }

  return manifest.find((entry) => entry.id === audioId) || null;
}

function buildUnknownAudioMessage(manifest, audioId) {
  const availableIds = manifest.map((entry) => entry.id).join(", ");

  return `Unknown audioId "${audioId}". Available ids: ${availableIds}.`;
}

function initWaveSurfer() {
  if (wavesurfer) {
    wavesurfer.destroy();
  }

  waveform.innerHTML = "";
  waveformReady = false;
  playToggle.disabled = true;
  setWaveformState("loading", "Loading waveform...");

  regionsPlugin = RegionsPlugin.create();
  wavesurfer = WaveSurfer.create({
    container: waveform,
    height: 206,
    waveColor: "#8e837b",
    progressColor: "#241d19",
    cursorColor: "#8b3a16",
    barWidth: 5,
    barGap: 2,
    barRadius: 2,
    normalize: true,
    dragToSeek: true,
    plugins: [regionsPlugin]
  });

  wavesurfer.on("ready", handleReady);
  wavesurfer.on("timeupdate", () => {
    syncTimeReadout(wavesurfer.getCurrentTime(), wavesurfer.getDuration());
  });
  wavesurfer.on("interaction", () => {
    syncTimeReadout(wavesurfer.getCurrentTime(), wavesurfer.getDuration());
  });
  wavesurfer.on("play", () => {
    setPlayToggleState("pause", "Pause audio");
  });
  wavesurfer.on("pause", () => {
    if (waveformReady && wavesurfer.getCurrentTime() >= wavesurfer.getDuration() - 0.05) {
      setPlayToggleState("play", "Replay audio");
      return;
    }

    setPlayToggleState("play", "Play audio");
  });
  wavesurfer.on("finish", () => {
    syncTimeReadout(wavesurfer.getDuration(), wavesurfer.getDuration());
    setPlayToggleState("play", "Replay audio");
  });
  wavesurfer.on("error", () => {
    showError(`Unable to decode ${currentTrack?.label || "the selected audio file"}.`);
  });
}

function handleReady() {
  waveformReady = true;
  playToggle.disabled = false;
  setWaveformState("ready");
  syncTimeReadout(0, wavesurfer.getDuration());
  setPlayToggleState("play", "Play audio");
  applyRegions();
}

function applyRegions() {
  if (typeof regionsPlugin.clearRegions === "function") {
    regionsPlugin.clearRegions();
  }

  const duration = wavesurfer.getDuration();
  let appliedCount = 0;

  for (const segment of pendingSegments) {
    if (segment.start >= duration) {
      continue;
    }

    const clampedEnd = Math.min(segment.end, duration);

    if (clampedEnd <= segment.start) {
      continue;
    }

    regionsPlugin.addRegion({
      start: segment.start,
      end: clampedEnd,
      drag: false,
      resize: false,
      color: "rgba(205, 150, 126, 0.48)"
    });
    appliedCount += 1;
  }

  if (appliedCount > 0) {
    setStatus(
      `Loaded ${currentTrack.label}. Showing ${appliedCount} segment${appliedCount === 1 ? "" : "s"}.`
    );
    return;
  }

  setStatus(`Loaded ${currentTrack.label}.`);
}

function showError(message) {
  waveformReady = false;
  playToggle.disabled = true;
  setPlayToggleState("play", "Play audio");
  setWaveformState("error", message);
  setStatus(message, true);
  syncTimeReadout();
}

bootstrap();
