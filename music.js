(() => {
  "use strict";

  const audio = document.getElementById("background-music");
  const buttons = [...document.querySelectorAll(".music-button")];
  const notes = [...document.querySelectorAll(".music-note")];
  const localSongFiles = ["song.mp3"];
  let objectUrls = [];
  let tracks = [];
  let trackIndex = 0;
  let loading = false;
  let starting = false;
  let choosingLocalFile = false;
  let usingKnownFiles = false;
  audio.volume = .35;

  function showNotice(message) {
    notes.forEach((note) => {
      note.textContent = message;
      note.hidden = !message;
    });
  }

  function updateButtons() {
    const playing = !audio.paused && !audio.ended;
    const busy = loading || starting;
    const label = busy ? "Loading music" : playing ? "Pause music"
      : choosingLocalFile ? "Choose music" : "Play music";
    buttons.forEach((button) => {
      button.disabled = busy;
      button.setAttribute("aria-busy", String(busy));
      button.setAttribute("aria-pressed", String(playing));
      button.setAttribute("aria-label", label);
      button.title = tracks.length ? `${label}: ${tracks[trackIndex].name}` : label;
      button.querySelector(".music-label").textContent = playing ? "Pause" : choosingLocalFile ? "Choose" : "Music";
      button.querySelector("[aria-hidden]").textContent = playing ? "Ⅱ" : "♫";
    });
  }

  function selectTrack(index) {
    trackIndex = index;
    audio.loop = tracks.length === 1;
    audio.src = tracks[index].url;
    audio.load();
  }

  function useKnownFiles() {
    usingKnownFiles = true;
    tracks = localSongFiles.map((name) => ({ name, url: `song/${encodeURIComponent(name)}` }));
    trackIndex = 0;
  }

  async function discoverMusic() {
    usingKnownFiles = false;
    // The optional local dev server (scripts/serve.py) exposes live folder
    // discovery at this URL. On a plain static host (GitHub Pages, a CDN, or
    // a double-clicked file:// page) this endpoint simply doesn't exist, so
    // any failure here is expected and falls back to the committed playlist
    // below rather than treating it as an error.
    if (location.protocol !== "file:") {
      loading = true;
      updateButtons();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      try {
        const response = await fetch("api/songs", { cache: "no-store", signal: controller.signal });
        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data.tracks) && data.tracks.every((track) =>
            track && typeof track.name === "string" && typeof track.url === "string"
            && track.url.startsWith("song/"))) {
            tracks = data.tracks;
            trackIndex = 0;
            if (tracks.length) selectTrack(0);
            else {
              audio.removeAttribute("src");
              audio.load();
            }
            loading = false;
            updateButtons();
            return;
          }
        }
      } catch (error) {
        console.info("Live song discovery is unavailable; using the committed playlist instead.", error);
      } finally {
        clearTimeout(timeout);
      }
    }
    useKnownFiles();
    loading = false;
    updateButtons();
  }

  function reportPlaybackError(error) {
    audio.pause();
    console.error("Could not play invitation music.", error);
    choosingLocalFile = error.name !== "NotAllowedError";
    showNotice(error.name === "NotAllowedError"
      ? "Your browser needs another tap to allow sound. Tap Music again."
      : `Could not play ${tracks[trackIndex]?.name || "this song"}. Tap Choose to select a local audio file instead. Nothing is uploaded.`);
    updateButtons();
  }

  async function playCurrentTrack() {
    starting = true;
    showNotice("");
    updateButtons();
    try {
      await audio.play();
    } catch (error) {
      reportPlaybackError(error);
    } finally {
      starting = false;
      updateButtons();
    }
  }

  async function toggleMusic() {
    if (loading || starting) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    if (!tracks.length || audio.error) {
      await discoverMusic();
    }
    if (!tracks.length) {
      showNotice(usingKnownFiles
        ? "Add your audio filenames to localSongFiles in music.js, then refresh."
        : "Add an MP3 or another supported audio file to the song folder, then tap Music again.");
      return;
    }
    if (!audio.getAttribute("src")) selectTrack(trackIndex);
    await playCurrentTrack();
  }

  buttons.forEach((button) => {
    const input = button.parentElement.querySelector(".music-file-input");
    button.addEventListener("click", () => {
      if (choosingLocalFile) input.click();
      else toggleMusic();
    });
    input.addEventListener("change", () => {
      const files = [...input.files];
      if (!files.length) return;
      audio.pause();
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
      objectUrls = files.map((file) => URL.createObjectURL(file));
      tracks = files.map((file, index) => ({ name: file.name, url: objectUrls[index] }));
      choosingLocalFile = false;
      input.value = "";
      selectTrack(0);
      playCurrentTrack();
    });
  });
  ["play", "pause", "ended"].forEach((event) => audio.addEventListener(event, updateButtons));
  audio.addEventListener("ended", () => {
    if (tracks.length > 1) {
      selectTrack((trackIndex + 1) % tracks.length);
      playCurrentTrack();
    }
  });
  audio.addEventListener("error", () => {
    if (audio.error) reportPlaybackError(audio.error);
  });
  updateButtons();
  discoverMusic();
})();
