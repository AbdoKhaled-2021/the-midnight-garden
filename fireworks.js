const targets = [
  [50, 86],
  [20, 23],
  [80, 37],
  [82, 77],
  [21, 66],
  [56, 16],
];

const motion = matchMedia("(prefers-reduced-motion: reduce)");
const game = document.getElementById("game");
const field = document.getElementById("field");
const chase = document.getElementById("chase");
const dots = document.querySelectorAll("#progress i");
const status = document.getElementById("game-status");
const finale = document.getElementById("finale");
const sky = document.getElementById("sky");
const context = sky.getContext("2d");
let taps = 0;
let nextTap = 0;
let animation;

function positionButton() {
  const [x, y] = targets[taps];
  chase.style.setProperty("--target-x", `${x}%`);
  chase.style.setProperty("--target-y", `${y}%`);
}

function sparkAtButton() {
  if (motion.matches) return;
  const x = chase.offsetLeft;
  const y = chase.offsetTop;
  for (let index = 0; index < 9; index++) {
    const angle = index * Math.PI * 2 / 9;
    const distance = 21 + Math.random() * 38;
    const particle = document.createElement("span");
    particle.className = "tap-spark";
    particle.style.left = `${x}px`;
    particle.style.top = `${y}px`;
    particle.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
    particle.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
    particle.addEventListener("animationend", () => particle.remove(), { once: true });
    field.append(particle);
  }
  field.classList.add("beat");
}

field.addEventListener("animationend", (event) => {
  if (event.animationName === "pulse") field.classList.remove("beat");
});

chase.addEventListener("click", () => {
  const now = performance.now();
  if (now < nextTap || taps === targets.length) return;
  nextTap = now + (motion.matches ? 0 : 410);
  sparkAtButton();
  dots[taps].classList.add("done");
  taps++;
  status.textContent = `${taps} of ${targets.length} taps.`;

  if (taps === targets.length) {
    game.hidden = true;
    finale.hidden = false;
    document.getElementById("birthday-title").focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
    launchFireworks();
    return;
  }

  positionButton();
});

document.getElementById("replay").addEventListener("click", () => {
  cancelAnimationFrame(animation);
  context?.clearRect(0, 0, sky.clientWidth, sky.clientHeight);
  taps = 0;
  nextTap = 0;
  status.textContent = "";
  dots.forEach((dot) => dot.classList.remove("done"));
  field.classList.remove("beat");
  field.querySelectorAll(".tap-spark").forEach((spark) => spark.remove());
  positionButton();
  finale.hidden = true;
  game.hidden = false;
  chase.focus({ preventScroll: true });
});

const show = [
  [.50, .24, .43, "#ffcc82", "#fff0bb"],
  [.20, .27, .84, "#f56f9e", "#ffd1d7"],
  [.79, .28, 1.09, "#ffc273", "#fff0c0"],
  [.09, .55, 1.53, "#e982b9", "#ffc9df"],
  [.91, .63, 1.88, "#f16f92", "#ffc0c5"],
  [.36, .17, 2.24, "#ee91b5", "#ffe4d6"],
  [.70, .49, 2.55, "#ffca83", "#ffefc5"],
  [.29, .62, 2.91, "#df91d0", "#f4cdf2"],
  [.52, .22, 3.38, "#ffc88c", "#fff4c5"],
  [.15, .32, 3.72, "#ff88a7", "#ffe2e4"],
  [.84, .22, 4.12, "#f9ad9b", "#fff0c4"],
];

function launchFireworks() {
  if (!context) return;
  const width = sky.clientWidth;
  const height = sky.clientHeight;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.8);
  const reach = Math.max(.59, Math.min(width / 880, 1.16));
  sky.width = width * pixelRatio;
  sky.height = height * pixelRatio;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  const bursts = show.map(([x, y, delay, color, core]) => {
    const sparks = Array.from({ length: 61 }, (_, index) => {
      const angle = index * 2 * Math.PI / 61 + Math.random() * .3;
      const speed = (45 + Math.random() * 118) * reach;
      return {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: .85 + Math.random() * 1.35,
        weight: .62 + Math.random() * 1.32,
        phase: Math.random() * 6,
        color: index % 4 === 0 ? core : color,
      };
    });
    return { x: x * width, y: y * height, delay, color, core, sparks };
  });

  function rocket(burst, age) {
    const duration = .42;
    const progress = (duration + age) / duration;
    if (progress <= 0) return;
    const position = burst.y + (height - burst.y) * (1 - progress) ** 1.55;
    context.globalAlpha = progress * .74;
    context.strokeStyle = burst.core;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(burst.x, position);
    context.lineTo(burst.x + 3, position + 26);
    context.stroke();
    context.fillStyle = burst.core;
    context.fillRect(burst.x - 1, position - 1, 2.5, 2.5);
  }

  function burstAt(burst, age) {
    if (age < .28) {
      context.globalAlpha = (.28 - age) * 1.9;
      const halo = context.createRadialGradient(burst.x, burst.y, 0, burst.x, burst.y, 33 + age * 76);
      halo.addColorStop(0, burst.core);
      halo.addColorStop(1, "transparent");
      context.fillStyle = halo;
      context.fillRect(burst.x - 60, burst.y - 60, 120, 120);
    }

    for (const spark of burst.sparks) {
      if (age > spark.life) continue;
      const distance = (1 - Math.exp(-1.33 * age)) * 1.04;
      const tailDistance = (1 - Math.exp(-1.33 * Math.max(age - .105, 0))) * 1.04;
      const x = burst.x + spark.vx * distance;
      const y = burst.y + spark.vy * distance + 32 * age ** 2;
      const glow = (1 - age / spark.life) * (.76 + .24 * Math.sin(age * 22 + spark.phase));
      context.globalAlpha = glow;
      context.lineWidth = spark.weight;
      context.strokeStyle = spark.color;
      context.beginPath();
      context.moveTo(burst.x + spark.vx * tailDistance, y - (distance - tailDistance) * spark.vy - 5 * age);
      context.lineTo(x, y);
      context.stroke();

      context.fillStyle = spark.color;
      context.beginPath();
      context.arc(x, y, spark.weight * .73, 0, Math.PI * 2);
      context.fill();
    }
  }

  context.lineCap = "round";
  if (motion.matches) {
    for (const burst of bursts.slice(0, 7)) burstAt(burst, .55);
    return;
  }

  const beginning = performance.now();
  function frame(now) {
    const elapsed = (now - beginning) / 1000;
    context.clearRect(0, 0, width, height);
    if (elapsed > 6.75) return;
    for (const burst of bursts) {
      const age = elapsed - burst.delay;
      if (age < 0) rocket(burst, age);
      else burstAt(burst, age);
    }
    animation = requestAnimationFrame(frame);
  }
  animation = requestAnimationFrame(frame);
}
