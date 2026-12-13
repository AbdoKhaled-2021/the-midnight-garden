const midnight = Date.parse("2026-12-14T00:00:00+02:00");
const fragment = new URLSearchParams(location.hash.slice(1));
const motion = matchMedia("(prefers-reduced-motion: reduce)");

const byId = (id) => document.getElementById(id);
const arrival = byId("arrival");
const arrivalState = byId("arrival-state");
const countdown = byId("countdown");
const open = byId("open");
const letter = byId("letter");
const wish = byId("wish");
const blow = byId("blow");
const sound = byId("sound");
const canvas = byId("confetti");
const timeDigits = ["hours", "minutes", "seconds"].map(byId);

function decodeBase64Url(value) {
  return Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/")), (byte) => byte.charCodeAt(0));
}

async function readGift(secret) {
  const key = await crypto.subtle.importKey("raw", decodeBase64Url(secret), "AES-GCM", false, ["decrypt"]);
  const response = await fetch("./gift.bin?v=3");
  if (!response.ok) throw new Error("The letter could not be loaded.");
  const payload = new Uint8Array(await response.arrayBuffer());
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: payload.subarray(0, 12) },
    key,
    payload.subarray(12),
  );
  return JSON.parse(new TextDecoder().decode(plaintext));
}

function setUpLetter(gift) {
  byId("dedication").textContent = gift.dedication;
  byId("letter-title").textContent = gift.salutation;
  byId("letter-body").replaceChildren(...gift.paragraphs.map((text) => {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    return paragraph;
  }));
  byId("signoff").textContent = gift.signoff;
  sound.hidden = !("AudioContext" in window || "webkitAudioContext" in window);

  if (fragment.get("preview") === "1") {
    open.hidden = false;
    arrivalState.textContent = "Preview · the letter opens at midnight Cairo time";
    return;
  }

  function updateClock() {
    const distance = Math.max(0, Math.ceil((midnight - Date.now()) / 1000));
    countdown.hidden = distance === 0;
    open.hidden = distance !== 0;
    if (distance === 0) {
      arrivalState.textContent = "It’s your birthday. This is yours.";
      return;
    }
    arrivalState.textContent = "Your letter opens at midnight, Cairo time.";
    const values = [Math.floor(distance / 3600), Math.floor(distance / 60) % 60, distance % 60];
    values.forEach((value, index) => {
      timeDigits[index].textContent = String(value).padStart(2, "0");
    });
    window.setTimeout(updateClock, Math.min(250, midnight - Date.now() + 10));
  }

  updateClock();
}

function showScene(scene, heading) {
  for (const section of [arrival, letter, wish]) {
    section.hidden = section !== scene;
    section.classList.remove("entering");
  }
  scene.classList.add("entering");
  window.scrollTo({ top: 0, behavior: "instant" });
  byId(heading).focus({ preventScroll: true });
}

const gardenLights = document.querySelector(".fireflies");
for (let index = 0; index < 24; index++) {
  const light = document.createElement("i");
  light.style.setProperty("--x", `${(index * 31.7 + 9) % 98}%`);
  light.style.setProperty("--y", `${(index * 47.3 + 13) % 91}%`);
  light.style.setProperty("--size", index % 5 === 0 ? "3px" : "2px");
  light.style.setProperty("--duration", `${3 + (index % 6) * .72}s`);
  light.style.setProperty("--delay", `-${(index * .79) % 5}s`);
  gardenLights.append(light);
}

let audio;
let soundOn = false;

sound.addEventListener("click", async () => {
  if (soundOn) {
    soundOn = false;
    sound.setAttribute("aria-pressed", "false");
    byId("sound-label").textContent = "Sound off";
    await audio.suspend();
    return;
  }
  const Audio = window.AudioContext || window.webkitAudioContext;
  audio ??= new Audio();
  await audio.resume();
  soundOn = true;
  sound.setAttribute("aria-pressed", "true");
  byId("sound-label").textContent = "Sound on";
  ring([523.25, 659.25, 783.99]);
});

function ring(notes) {
  if (!soundOn) return;
  const start = audio.currentTime;
  notes.forEach((frequency, index) => {
    const when = start + index * .15;
    const bell = audio.createOscillator();
    const volume = audio.createGain();
    bell.type = "sine";
    bell.frequency.value = frequency;
    volume.gain.setValueAtTime(.0001, when);
    volume.gain.exponentialRampToValueAtTime(.065, when + .04);
    volume.gain.exponentialRampToValueAtTime(.0001, when + 1.25);
    bell.connect(volume).connect(audio.destination);
    bell.start(when);
    bell.stop(when + 1.3);
  });
}

open.addEventListener("click", () => {
  open.disabled = true;
  ring([392, 523.25, 659.25, 783.99]);
  arrival.classList.add("opening");
  window.setTimeout(() => showScene(letter, "letter-title"), motion.matches ? 0 : 710);
});

byId("to-wish").addEventListener("click", () => {
  showScene(wish, "wish-title");
  ring([440, 587.33, 659.25]);
});

byId("back").addEventListener("click", () => showScene(letter, "letter-title"));

blow.addEventListener("click", () => {
  wish.classList.add("blown");
  byId("wish-copy").textContent = "I hope this year gives you as much joy as you give me. Happy birthday, my love.";
  blow.hidden = true;
  const extra = byId("extra-surprise");
  extra.hidden = false;
  extra.focus({ preventScroll: true });
  ring([523.25, 659.25, 783.99, 987.77, 1046.5]);
  if (!motion.matches) celebrate();
});

function celebrate() {
  const context = canvas.getContext("2d");
  if (!context) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const flame = document.querySelector(".flame").getBoundingClientRect();
  canvas.width = width * scale;
  canvas.height = height * scale;
  context.scale(scale, scale);
  const colors = ["#ffe2a7", "#fff2de", "#e7a2ab", "#de809d", "#d1b1db", "#f2c17c"];
  const sparks = Array.from({ length: 96 }, (_, index) => ({
    x: flame.x + flame.width / 2,
    y: flame.y + flame.height / 2,
    vx: (Math.random() - .5) * width * .94,
    vy: -100 - Math.random() * height * .53,
    color: colors[index % colors.length],
    size: 2 + Math.random() * 5,
    angle: Math.random() * Math.PI * 2,
    spin: Math.random() * 5 - 2.5,
  }));
  const started = performance.now();

  function frame(now) {
    const elapsed = (now - started) / 1000;
    context.clearRect(0, 0, width, height);
    if (elapsed >= 2.7) return;
    context.globalAlpha = Math.min(1, (2.7 - elapsed) * 0.76);
    for (const spark of sparks) {
      const x = spark.x + spark.vx * elapsed;
      const y = spark.y + spark.vy * elapsed + 176 * elapsed ** 2;
      context.save();
      context.translate(x, y);
      context.rotate(spark.angle + spark.spin * elapsed);
      context.fillStyle = spark.color;
      context.fillRect(-spark.size / 2, -spark.size / 2, spark.size, spark.size * .66);
      context.restore();
    }
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

const secret = fragment.get("gift");
window.addEventListener("hashchange", () => location.reload());
if (secret) {
  readGift(secret).then(setUpLetter).catch(() => {
    arrivalState.textContent = "The letter couldn’t open. Try opening the full link from your message.";
  });
} else {
  arrivalState.textContent = "Open the invitation link to find your letter.";
}
