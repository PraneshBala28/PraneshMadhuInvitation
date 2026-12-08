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

  async function discoverMusic() {
    if (location.protocol === "file:") {
      tracks = localSongFiles.map((name) => ({ name, url: `song/${encodeURIComponent(name)}` }));
      trackIndex = 0;
      updateButtons();
      return;
    }
    loading = true;
    updateButtons();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch("api/songs", { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error(`Song discovery returned HTTP ${response.status}.`);
      const data = await response.json();
      if (!Array.isArray(data.tracks) || !data.tracks.every((track) =>
        track && typeof track.name === "string" && typeof track.url === "string"
        && track.url.startsWith("song/"))) {
        throw new Error("The song list is not in the expected format.");
      }
      tracks = data.tracks;
      trackIndex = 0;
      if (tracks.length) selectTrack(0);
      else {
        audio.removeAttribute("src");
        audio.load();
      }
    } finally {
      clearTimeout(timeout);
      loading = false;
      updateButtons();
    }
  }

  function reportDiscoveryError(error) {
    console.error("Could not discover invitation music.", error);
    showNotice(location.protocol === "file:"
      ? "Could not load local music. Keep the song folder beside index.html and check the filenames in music.js."
      : "Could not read the song folder. Run python3 scripts/serve.py and tap Music to try again.");
  }

  function reportPlaybackError(error) {
    audio.pause();
    console.error("Could not play invitation music.", error);
    choosingLocalFile = location.protocol === "file:" && error.name !== "NotAllowedError";
    showNotice(error.name === "NotAllowedError"
      ? "Your browser needs another tap to allow sound. Tap Music again."
      : choosingLocalFile
        ? `Could not load ${tracks[trackIndex]?.name || "this song"} directly. Tap Choose to select a local audio file. Nothing is uploaded.`
        : `Could not play ${tracks[trackIndex]?.name || "this song"}. Check that it is in the song folder and is a valid, browser-supported audio file, then refresh.`);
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
      try {
        await discoverMusic();
      } catch (error) {
        reportDiscoveryError(error);
        return;
      }
    }
    if (!tracks.length) {
      showNotice(location.protocol === "file:"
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
  discoverMusic().catch(reportDiscoveryError);
})();
