// ----- Motion layer: smooth scrolling, 3D railway background, tilt cards -----
// Wrapped in its own scope: script.js shares the global scope and declares some of the same names.
(function () {
// Loaded as a classic script after script.js (not type="module", so it still
// runs when index.html is opened straight from disk). Three.js and Lenis are
// pulled in with dynamic import(); every CDN dependency is optional: if one
// fails to load, the page falls back to native scrolling and no 3D.

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

const LENIS_URL = "https://cdn.jsdelivr.net/npm/lenis@1.1.18/dist/lenis.mjs";
const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const heroContent = document.querySelector(".hero-content");
const progressBar = document.getElementById("progress");

// set by init3D once the scene exists; until then scroll updates are ignored
let setScrollTarget = () => {};

// 0..1 how far down the page we are
function getScrollProgress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? window.scrollY / max : 0;
}

// ----- Smooth scrolling (Lenis) -----
async function initSmoothScroll() {
  if (reduceMotion) return;

  let Lenis;
  try {
    const mod = await import(LENIS_URL);
    Lenis = mod.default || mod.Lenis;
  } catch (err) {
    console.warn("Smooth scrolling unavailable, using native scroll.", err);
    return;
  }

  const lenis = new Lenis({
    duration: 1.2,
    smoothWheel: true,
    wheelMultiplier: 0.9,
    touchMultiplier: 1.4,
  });

  const raf = (time) => {
    lenis.raf(time);
    requestAnimationFrame(raf);
  };
  requestAnimationFrame(raf);

  // nav / in-page links glide with Lenis, offset so the fixed header doesn't cover the heading
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const id = link.getAttribute("href");
      if (id === "#" || id.length < 2) return;
      if (id === "#top") {
        e.preventDefault();
        lenis.scrollTo(0, { duration: 1.4 });
        return;
      }
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -70, duration: 1.4 });
      history.replaceState(null, "", id);
    });
  });
}

// ----- 3D railway background (Three.js) -----
// The camera stays put; the track, signal lamps and particles travel past it
// as you scroll, so the page feels like a journey along the line.
async function init3D() {
  const canvas = document.getElementById("bg3d");
  if (!canvas) return;
  if (reduceMotion) {
    canvas.remove();
    return;
  }

  let THREE;
  try {
    THREE = await import(THREE_URL);
  } catch (err) {
    console.warn("3D background unavailable.", err);
    canvas.remove();
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch (err) {
    console.warn("WebGL not available, 3D background skipped.", err);
    canvas.remove();
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0a0f1c, 10, 46);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
  camera.position.set(0, 1.5, 7);

  // lights
  scene.add(new THREE.AmbientLight(0x8899bb, 0.7));
  const key = new THREE.DirectionalLight(0xffb547, 1.2);
  key.position.set(-4, 5, 3);
  scene.add(key);
  const fill = new THREE.PointLight(0x4cc9f0, 2, 30);
  fill.position.set(3, 2, -4);
  scene.add(fill);

  // ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 240),
    new THREE.MeshStandardMaterial({ color: 0x0f1a2e, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -1.3, -60);
  scene.add(ground);

  // track: two rails plus sleepers; the group offset wraps every sleeper gap
  // so the track looks endless
  const SLEEPER_GAP = 0.75;
  const SLEEPER_COUNT = 200;
  const track = new THREE.Group();

  const railMat = new THREE.MeshStandardMaterial({ color: 0xb8c4d6, metalness: 0.8, roughness: 0.3 });
  const railGeo = new THREE.BoxGeometry(0.06, 0.06, 200);
  [-0.8, 0.8].forEach((x) => {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(x, -1.2, 0);
    track.add(rail);
  });

  const sleepers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.2, 0.05, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x4a3b2a, roughness: 0.9 }),
    SLEEPER_COUNT
  );
  const m = new THREE.Matrix4();
  for (let i = 0; i < SLEEPER_COUNT; i++) {
    m.makeTranslation(0, -1.24, -60 + i * SLEEPER_GAP);
    sleepers.setMatrixAt(i, m);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  track.add(sleepers);
  scene.add(track);

  // signal posts with lamps alternating green / red / amber
  const LAMP_GAP = 12;
  const lamps = new THREE.Group();
  const postGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6);
  const postMat = new THREE.MeshBasicMaterial({ color: 0x3a4a6b });
  const bulbGeo = new THREE.SphereGeometry(0.09, 12, 12);
  const lampColors = [0x3ddc97, 0xff5470, 0xffb547];
  for (let i = -1; i < 6; i++) {
    const x = (i % 2 === 0 ? -1 : 1) * 2.4;
    const z = -i * LAMP_GAP;
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(x, -0.4, z);
    lamps.add(post);
    const bulb = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: lampColors[(i + 3) % 3] }));
    bulb.position.set(x, 0.45, z);
    lamps.add(bulb);
  }
  scene.add(lamps);

  // floating particles (signal dust)
  const COUNT = 420;
  const positions = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 26;
    positions[i * 3 + 1] = Math.random() * 9 - 2;
    positions[i * 3 + 2] = -Math.random() * 60 + 10;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const particles = new THREE.Points(
    particleGeo,
    new THREE.PointsMaterial({
      color: 0x4cc9f0,
      size: 0.05,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(particles);

  // wireframe floaters: a large icosahedron with a ring, and a small octahedron
  const ico = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.1, 1),
    new THREE.MeshBasicMaterial({ color: 0x4cc9f0, wireframe: true, transparent: true, opacity: 0.32 })
  );
  ico.position.set(3.4, 1.8, -6);
  scene.add(ico);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.012, 8, 160),
    new THREE.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0.45 })
  );
  ring.position.copy(ico.position);
  scene.add(ring);

  const oct = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.7, 0),
    new THREE.MeshBasicMaterial({ color: 0x3ddc97, wireframe: true, transparent: true, opacity: 0.4 })
  );
  oct.position.set(-3.6, 0.9, -4);
  scene.add(oct);

  // sizing
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);

  // mouse parallax (desktop only)
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  if (finePointer) {
    window.addEventListener(
      "pointermove",
      (e) => {
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      },
      { passive: true }
    );
  }

  // scroll state is read in onScroll below and smoothed here
  const scrollState = { target: 0, current: 0 };
  scrollState.target = getScrollProgress();

  const clock = new THREE.Clock();
  function frame() {
    const t = clock.getElapsedTime();

    scrollState.current += (scrollState.target - scrollState.current) * 0.06;
    const s = scrollState.current;
    pointer.sx += (pointer.x - pointer.sx) * 0.04;
    pointer.sy += (pointer.y - pointer.sy) * 0.04;

    // distance travelled along the line: scroll drives it, plus a slow drift
    const travel = s * 60 + t * 0.4;
    track.position.z = travel % SLEEPER_GAP;
    lamps.position.z = travel % LAMP_GAP;

    camera.position.x = pointer.sx * 0.8;
    camera.position.y = 1.5 - s * 0.8 + pointer.sy * 0.3;
    camera.lookAt(pointer.sx * 0.3, -0.4, -8);

    ico.rotation.x = t * 0.15 + s * 2;
    ico.rotation.y = t * 0.2 + s * 3;
    ring.rotation.x = 1.1 + Math.sin(t * 0.3) * 0.1;
    ring.rotation.z = t * 0.1 + s * 1.5;
    oct.rotation.x = t * 0.3;
    oct.rotation.y = t * 0.25;
    oct.position.y = 0.9 + Math.sin(t * 0.8) * 0.2;
    particles.rotation.y = s * 0.4;

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  frame();

  setScrollTarget = (value) => {
    scrollState.target = value;
  };
}

// ----- Scroll rail: stations are sections, the train shows how far down the line you are -----
const railNav = document.getElementById("railNav");
const railTrain = document.getElementById("railTrain");
let railStops = [];

// place each station at the scroll position where its section reaches the top
function layoutRail() {
  if (!railNav) return;
  const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  railStops = [...railNav.querySelectorAll(".rail-station")].map((el) => {
    const target = document.querySelector(el.getAttribute("href"));
    const y = target ? target.getBoundingClientRect().top + window.scrollY : 0;
    el.style.top = (Math.min(1, y / docH) * 100).toFixed(2) + "%";
    return { el, y };
  });
}

function updateRail(p) {
  if (!railNav) return;
  if (railTrain) railTrain.style.top = (p * 100).toFixed(2) + "%";
  // a section counts as reached once it is 40% of the way down the viewport
  const line = window.scrollY + window.innerHeight * 0.4;
  let current = null;
  railStops.forEach((s) => {
    const reached = s.y <= line;
    s.el.classList.toggle("reached", reached);
    if (reached) current = s;
  });
  railStops.forEach((s) => s.el.classList.toggle("active", s === current));
}

// ----- Scroll: progress bar, hero parallax, 3D journey position -----
function onScroll() {
  const p = getScrollProgress();
  if (progressBar) progressBar.style.transform = `scaleX(${p})`;
  setScrollTarget(p);
  updateRail(p);

  if (heroContent && !reduceMotion) {
    const y = Math.min(window.scrollY, window.innerHeight);
    heroContent.style.transform = `translate3d(0, ${(y * 0.25).toFixed(1)}px, 0)`;
    heroContent.style.opacity = String(Math.max(0, 1 - y / (window.innerHeight * 0.8)));
  }
}

// ----- 3D tilt on cards (desktop with a mouse only) -----
function initTilt() {
  if (reduceMotion || !finePointer) return;

  document.querySelectorAll("[data-tilt]").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      el.style.setProperty("--rx", ((0.5 - py) * 12).toFixed(2) + "deg");
      el.style.setProperty("--ry", ((px - 0.5) * 14).toFixed(2) + "deg");
      el.style.setProperty("--gx", (px * 100).toFixed(1) + "%");
      el.style.setProperty("--gy", (py * 100).toFixed(1) + "%");
    });
    el.addEventListener("pointerleave", () => {
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    });
  });
}

window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", () => { layoutRail(); onScroll(); });
layoutRail();
onScroll();
initTilt();
initSmoothScroll();
init3D();
})();
