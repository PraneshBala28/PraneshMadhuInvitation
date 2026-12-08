"use strict";

const byId = (id) => document.getElementById(id);
const stage = byId("stage");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const entrance = byId("entrance-dialog");
const CARD_WIDTH = 402.104;
const CARD_HEIGHT = CARD_WIDTH * 1134 / 1468;
const PULL_Y = -356;
const frames = {
  cover: { x: 0, y: 0, width: 420, height: 328.696 },
  flap: { x: 0, y: -61.174, width: 420, height: 451.044 },
  extraction: { x: 0, y: -178, width: 448, height: 720 },
  card: { x: 0, y: 0, width: CARD_WIDTH, height: CARD_HEIGHT },
  tamil: { x: 0, y: 0, width: CARD_WIDTH, height: CARD_HEIGHT },
  spread: { x: 0, y: -CARD_HEIGHT / 2, width: CARD_WIDTH, height: CARD_HEIGHT * 2 },
  english: { x: 0, y: -CARD_HEIGHT, width: CARD_WIDTH, height: CARD_HEIGHT },
};
const steps = [
  { next: "Turn the cover", announcement: "The temple cover. The invitation is inside.", frame: "cover", dwell: 1800 },
  { next: "Lift the flap", announcement: "The back of the folded cover.", frame: "cover", dwell: 2000 },
  { next: "Pull out the invitation", announcement: "The top flap is open. The pocket stays folded.", frame: "flap", dwell: 2000 },
  { next: "Open the invitation", announcement: "The invitation has been pulled out through the top of the pocket.", frame: "card", dwell: 3500 },
  { next: "Read the Tamil invitation", announcement: "The upper half: the English invitation. Use Zoom for larger text and drag to pan.", frame: "english", dwell: 12000 },
  { next: "See the family details", announcement: "The lower half: the Tamil invitation. Use Zoom for larger text and drag to pan.", frame: "tamil", dwell: 15000 },
  { next: "Keep it inside", announcement: "The family details on the back of the invitation.", frame: "card", dwell: 8000 },
];

let currentStep = 0;
let busy = false;
let assetsReady = false;
let returning = false;
let entering = false;
let playback = null;
let zoom = 1;
let scale = 1;
let frame = frames.cover;
let pan = { x: 0, y: 0 };
let drag = null;
let pinch = null;
const pointers = new Map();
let ignoreNextClick = false;
let parked = false;
let pose = { wrapperY: 0, cardY: 0, cardZ: "var(--card-depth)", cardRotation: 0, leaf: 0, flapOpen: false, front: true };

async function settle(root = stage) {
  if (reducedMotion.matches) return;
  await Promise.all(root.getAnimations({ subtree: true }).map((animation) =>
    animation.finished.catch((error) => {
      if (error.name !== "AbortError") throw error;
    })));
}

function setPerspective(enabled) {
  returning = enabled;
  stage.dataset.returning = String(enabled);
  byId("scene-orbit").style.transform = enabled
    ? "rotateX(20deg) rotateY(-16deg) rotateZ(-7deg)"
    : "rotateX(0deg) rotateY(0deg) rotateZ(0deg)";
  fitScene();
}

function parkingPosition() {
  const widthFit = Math.max(.2, (stage.clientWidth - 48) / 420);
  return 700 + stage.clientHeight / (widthFit * .75);
}

function renderPaper() {
  byId("assembly").style.transform = `rotateY(${pose.front ? 180 : 0}deg)`;
  byId("wrapper").style.transform = `translate3d(0, ${pose.wrapperY}px, 0)`;
  byId("wrapper-top").style.transform = pose.flapOpen
    ? "translateZ(var(--open-flap-depth)) rotateX(0deg)"
    : "translateZ(var(--flap-depth)) rotateX(-180deg)";
  byId("booklet").style.transform = `translate3d(0, ${pose.cardY}px, ${pose.cardZ}) rotateX(${pose.cardRotation}deg)`;
  byId("booklet-leaf").style.transform = `translateZ(var(--leaf-depth)) rotateX(${pose.leaf}deg)`;
  stage.dataset.lifted = String(parked || pose.cardY < 0);
}

function fitScene() {
  if (!stage.clientWidth || !stage.clientHeight) return;
  const padding = stage.clientWidth < 600 ? 14 : 24;
  const width = Math.max(1, stage.clientWidth - padding * 2);
  const height = Math.max(1, stage.clientHeight - padding * 2);
  scale = Math.min(width / frame.width, height / frame.height) * zoom * (returning ? .78 : 1);
  byId("scene-fit").style.transform = `scale(${scale}) translate(${-frame.x}px, ${-frame.y}px)`;
  constrainPan();
  stage.dataset.zoomed = String(zoom > 1 && !busy);
  byId("pan-hint").hidden = zoom <= 1 || busy;
}

function constrainPan() {
  const limitX = Math.max(0, (frame.width * scale - stage.clientWidth) / 2 + 24);
  const limitY = Math.max(0, (frame.height * scale - stage.clientHeight) / 2 + 24);
  pan.x = Math.max(-limitX, Math.min(limitX, pan.x));
  pan.y = Math.max(-limitY, Math.min(limitY, pan.y));
  byId("scene-pan").style.transform = `translate(${pan.x}px, ${pan.y}px)`;
}

function syncZoomControls() {
  const slider = byId("zoom");
  slider.value = String(Math.round(zoom * 100));
  byId("zoom-value").textContent = `${slider.value}%`;
  byId("zoom-out").disabled = busy || zoom * 100 <= Number(slider.min);
  byId("zoom-in").disabled = busy || zoom * 100 >= Number(slider.max);
}

function setZoom(percent, resetPan = false) {
  const slider = byId("zoom");
  const increment = Number(slider.step);
  zoom = Math.max(Number(slider.min), Math.min(Number(slider.max),
    Math.round(percent / increment) * increment)) / 100;
  if (resetPan) pan = { x: 0, y: 0 };
  syncZoomControls();
  fitScene();
}

function focusFrame(name, preserveZoom = false) {
  frame = frames[name];
  if (preserveZoom) pan.y = 0;
  else setZoom(100, true);
  stage.dataset.frame = name;
  fitScene();
}

function updateControls() {
  byId("next-label").textContent = returning ? "Keeping it inside…" : steps[currentStep].next;
  byId("previous-button").disabled = currentStep === 0 || busy || !assetsReady;
  byId("next-button").disabled = busy || !assetsReady;
  byId("play-button").disabled = !assetsReady || (busy && !playback);
  byId("entrance-button").disabled = busy;
  byId("zoom").disabled = busy;
  syncZoomControls();
  byId("reset-view").disabled = busy;
  byId("play-icon").textContent = playback ? "Ⅱ" : "▷";
  byId("play-label").textContent = playback ? "Pause the sequence" : "Play the whole sequence";
  byId("play-button").title = byId("play-label").textContent;
  byId("play-button").setAttribute("aria-pressed", String(Boolean(playback)));
  stage.setAttribute("aria-busy", String(busy));
  stage.setAttribute("aria-disabled", String(busy || !assetsReady));
  stage.setAttribute("aria-label", `Invitation. ${steps[currentStep].next}. Tap or press Enter to continue; pinch with two fingers to zoom, and drag when zoomed to pan.`);
  stage.dataset.step = String(currentStep);
  fitScene();
}

async function extractCard() {
  focusFrame("extraction");
  await settle();
  pose.cardY = PULL_Y;
  renderPaper();
  await settle();
  // Clear the pocket at its own depth before moving it away and centering the card.
  parked = true;
  pose.wrapperY = parkingPosition();
  pose.cardY = 0;
  pose.cardZ = "var(--card-lift)";
  renderPaper();
  focusFrame("card");
  await settle();
}

async function insertCard() {
  focusFrame("extraction");
  parked = false;
  pose.wrapperY = 0;
  pose.cardY = PULL_Y;
  pose.cardZ = "var(--card-lift)";
  renderPaper();
  await settle();
  pose.cardZ = "var(--card-depth)";
  renderPaper();
  await settle();
  pose.cardY = 0;
  renderPaper();
  await settle();
  focusFrame("flap");
  await settle();
}

async function openCard(readingFrame) {
  focusFrame("spread");
  await settle();
  pose.leaf = 180;
  renderPaper();
  await settle();
  focusFrame(readingFrame);
  await settle();
}

async function closeCard() {
  focusFrame("spread");
  await settle();
  pose.leaf = 0;
  renderPaper();
  await settle();
  focusFrame("card");
  await settle();
}

async function transitionTo(target) {
  const from = currentStep;
  const readingPan = (from === 4 && target === 5) || (from === 5 && target === 4);
  if (from === 2 && target === 3) {
    await extractCard();
  } else if (from === 3 && target === 2) {
    await insertCard();
  } else if (from === 3 && target === 4) {
    await openCard("english");
  } else if (from === 4 && target === 3) {
    await closeCard();
  } else if (from === 5 && target === 6) {
    await closeCard();
    pose.cardRotation = 180;
    renderPaper();
    await settle();
  } else if (from === 6 && target === 5) {
    pose.cardRotation = 0;
    renderPaper();
    await settle();
    await openCard("tamil");
  } else {
    pose.front = target === 0;
    pose.flapOpen = target >= 2;
    renderPaper();
    focusFrame(steps[target].frame, readingPan);
    await settle();
  }
  currentStep = target;
}

async function putAway() {
  setPerspective(true);
  focusFrame("card");
  updateControls();
  await settle();
  pose.cardRotation = 0;
  renderPaper();
  await settle();
  await insertCard();
  pose.flapOpen = false;
  renderPaper();
  await settle();
  pose.front = true;
  renderPaper();
  focusFrame("cover");
  await settle();
  currentStep = 0;
  setPerspective(false);
  focusFrame("cover");
  await settle();
}

async function performAction(direction) {
  if (busy || !assetsReady || entrance.open) return;
  if (direction < 0 && currentStep === 0) return;
  cancelGesture();
  busy = true;
  updateControls();
  try {
    if (direction > 0 && currentStep === steps.length - 1) await putAway();
    else await transitionTo(currentStep + direction);
  } finally {
    busy = false;
    updateControls();
  }
  byId("step-announcement").textContent = steps[currentStep].announcement;
}

function stopPlayback() {
  if (playback) playback.abort();
  playback = null;
  updateControls();
}

function playbackDelay(milliseconds, signal) {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve(true);
    }, milliseconds);
    function cancel() {
      clearTimeout(timer);
      resolve(false);
    }
    signal.addEventListener("abort", cancel, { once: true });
  });
}

async function playSequence() {
  if (playback) {
    stopPlayback();
    return;
  }
  if (busy || !assetsReady || entrance.open) return;
  const controller = new AbortController();
  playback = controller;
  updateControls();
  while (!controller.signal.aborted) {
    const ready = await playbackDelay(steps[currentStep].dwell, controller.signal);
    if (!ready) break;
    const finalAction = currentStep === steps.length - 1;
    await performAction(1);
    if (finalAction) break;
  }
  if (playback === controller) {
    playback = null;
    updateControls();
  }
}

function showEntrance() {
  if (busy) return;
  cancelGesture();
  stopPlayback();
  entrance.classList.remove("entering");
  byId("enter-button").disabled = false;
  byId("intro-cover").disabled = false;
  entrance.showModal();
}

async function enterInvitation(animate = true) {
  if (entering) return;
  entering = true;
  byId("enter-button").disabled = true;
  byId("intro-cover").disabled = true;
  if (animate) {
    document.dispatchEvent(new Event("invitation:open"));
    entrance.classList.add("entering");
    await settle(entrance);
  }
  entrance.close();
  stage.focus({ preventScroll: true });
  fitScene();
  if (animate && currentStep === 0 && assetsReady) await performAction(1);
  entering = false;
}

byId("next-button").addEventListener("click", () => { stopPlayback(); performAction(1); });
byId("previous-button").addEventListener("click", () => { stopPlayback(); performAction(-1); });
byId("play-button").addEventListener("click", playSequence);
byId("entrance-button").addEventListener("click", showEntrance);
byId("enter-button").addEventListener("click", () => enterInvitation());
byId("intro-cover").addEventListener("click", () => enterInvitation());
entrance.addEventListener("cancel", (event) => { event.preventDefault(); enterInvitation(false); });
entrance.addEventListener("keydown", (event) => {
  if (event.key === "Escape") { event.preventDefault(); enterInvitation(false); }
});
const coverImage = byId("cover-image");
coverImage.addEventListener("error", () => { byId("cover-error").hidden = false; });
if (coverImage.complete && !coverImage.naturalWidth) byId("cover-error").hidden = false;

byId("zoom").addEventListener("input", (event) => {
  const percent = Number(event.target.value);
  stopPlayback();
  setZoom(percent);
});
for (const [id, direction] of [["zoom-out", -1], ["zoom-in", 1]]) {
  byId(id).addEventListener("click", () => {
    if (busy) return;
    stopPlayback();
    setZoom(zoom * 100 + direction * 5);
  });
}
byId("reset-view").addEventListener("click", () => {
  stopPlayback();
  setZoom(100, true);
});
function startDrag(pointerId, point, started, moved = false) {
  drag = {
    pointerId, x: point.x, y: point.y,
    panX: pan.x, panY: pan.y, started, moved, canPan: zoom > 1,
  };
}

function pinchGeometry() {
  if (pointers.size !== 2) return null;
  const [first, second] = [...pointers.values()];
  if (first.type !== "touch" || second.type !== "touch") return null;
  const bounds = stage.getBoundingClientRect();
  return {
    distance: Math.hypot(second.x - first.x, second.y - first.y),
    x: (first.x + second.x) / 2 - bounds.left - bounds.width / 2,
    y: (first.y + second.y) / 2 - bounds.top - bounds.height / 2,
  };
}

function startPinch() {
  const geometry = pinchGeometry();
  if (!geometry || geometry.distance < 8) return;
  pinch = { ...geometry, zoom, panX: pan.x, panY: pan.y };
  stage.classList.add("pinching");
}

function endDrag() { drag = null; stage.classList.remove("dragging"); }
function endPinch() { pinch = null; stage.classList.remove("pinching"); }
function cancelGesture() {
  const captured = [...pointers.keys()];
  pointers.clear();
  ignoreNextClick = true;
  endDrag();
  endPinch();
  for (const id of captured) {
    if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
  }
}

stage.addEventListener("pointerdown", (event) => {
  if (busy || !assetsReady || entrance.open || event.button !== 0) {
    cancelGesture();
    return;
  }
  if (!pointers.size) {
    stopPlayback();
    ignoreNextClick = !event.isPrimary;
  }
  const point = { x: event.clientX, y: event.clientY, type: event.pointerType };
  pointers.set(event.pointerId, point);
  stage.setPointerCapture(event.pointerId);
  if (pointers.size === 1) {
    startDrag(event.pointerId, point, event.timeStamp, ignoreNextClick);
  } else {
    ignoreNextClick = true;
    endDrag();
    endPinch();
    startPinch();
  }
});
stage.addEventListener("pointermove", (event) => {
  if (!pointers.has(event.pointerId)) return;
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
  if (pointers.size > 1) {
    if (!pinch) startPinch();
    const geometry = pinchGeometry();
    if (!pinch || !geometry) return;
    setZoom(pinch.zoom * geometry.distance / pinch.distance * 100);
    const ratio = zoom / pinch.zoom;
    // Keep the artwork under the fingers as their distance and midpoint change.
    pan.x = geometry.x - (pinch.x - pinch.panX) * ratio;
    pan.y = geometry.y - (pinch.y - pinch.panY) * ratio;
    constrainPan();
    return;
  }
  if (!drag || event.pointerId !== drag.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (Math.hypot(dx, dy) > 8) drag.moved = true;
  if (!drag.canPan || !drag.moved) return;
  stage.classList.add("dragging");
  pan.x = drag.panX + dx;
  pan.y = drag.panY + dy;
  constrainPan();
});
stage.addEventListener("pointerup", (event) => {
  if (!pointers.has(event.pointerId)) return;
  if (drag && event.pointerId === drag.pointerId) {
    ignoreNextClick ||= drag.moved || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 8
      || event.timeStamp - drag.started > 550;
  }
  pointers.delete(event.pointerId);
  endDrag();
  endPinch();
  if (pointers.size === 2) startPinch();
  else if (pointers.size === 1) {
    const [id, point] = [...pointers.entries()][0];
    startDrag(id, point, event.timeStamp, true);
  }
});
stage.addEventListener("pointercancel", cancelGesture);
stage.addEventListener("lostpointercapture", (event) => {
  if (pointers.has(event.pointerId)) cancelGesture();
});
stage.addEventListener("click", (event) => {
  if (ignoreNextClick && (event.detail !== 0 || event.pointerType === "touch")) return;
  if (busy || !assetsReady || entrance.open) return;
  stopPlayback();
  performAction(1);
});
document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.repeat || entrance.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target.closest("input, textarea, select, button, a, summary, [contenteditable]")) return;
  const activateStage = event.target === stage && (event.key === "Enter" || event.key === " ");
  if (activateStage || event.key === "ArrowRight" || event.key === "ArrowLeft") {
    event.preventDefault();
    stopPlayback();
    performAction(event.key === "ArrowLeft" ? -1 : 1);
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { cancelGesture(); stopPlayback(); }
});
window.addEventListener("blur", cancelGesture);
reducedMotion.addEventListener("change", stopPlayback);
new ResizeObserver(() => {
  if (pointers.size) cancelGesture();
  if (parked && !busy) {
    pose.wrapperY = parkingPosition();
    renderPaper();
  }
  fitScene();
}).observe(stage);

async function loadAssets() {
  const results = await Promise.all([...document.querySelectorAll(".assembly img")].map((image) => new Promise((resolve) => {
    if (image.complete) { resolve(image.naturalWidth > 0); return; }
    image.addEventListener("load", () => resolve(true), { once: true });
    image.addEventListener("error", () => resolve(false), { once: true });
  })));
  assetsReady = results.every(Boolean);
  byId("loading-state").hidden = true;
  byId("asset-error").hidden = assetsReady;
  if (!assetsReady) console.error("Invitation artwork failed to load. Verify the assets directory.");
  updateControls();
}

setPerspective(false);
focusFrame("cover");
renderPaper();
updateControls();
showEntrance();
loadAssets();
