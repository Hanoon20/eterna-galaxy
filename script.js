/* ============================================================
   AQEEL & HANA — Cinematic Wedding Invitation
   script.js  ·  vanilla JS + Three.js + GSAP + Lenis
   ------------------------------------------------------------
   MODULES (search these headings to edit):
     CONFIG            — couple / date / venue (edit me first)
     PLACEHOLDERS      — gallery photo fallbacks
     ENV               — device + library detection
     SCENE  (Three.js) — petals + particle field
     SMOOTH (Lenis)    — smooth scroll + rAF loop
     SCROLLFX (GSAP)   — reveals + scrubbed 3D camera
     COUNTDOWN         — live timer to the wedding
     GALLERY           — grid + lightbox
     NAV               — floating nav + mobile menu
     CURSOR            — custom cursor + magnetic buttons
     OPENING           — tap-to-open reveal
   ============================================================ */

/* ---------- CONFIG · edit these ---------- */
const CONFIG = {
  groom: "Aqeel",
  bride: "Hana",
  // Wedding moment. Offset +05:30 = Sri Lanka time, so the countdown
  // is correct for every guest wherever they open it.
  weddingISO: "2026-12-10T12:30:00+05:30",
  dateLabel: "10 December 2026",
  timeLabel: "12:30 PM",
  venueName: "The Grand Ballroom",
  venueAddress: ["Water's Edge", "316 Ethul Kotte Road", "Battaramulla, Sri Lanka"],
  // Used for the map embed + directions. Replace with the real venue.
  mapsQuery: "Water's Edge Battaramulla Sri Lanka",
  // RSVP replies open WhatsApp to this number (intl format, no +).
  rsvpWhatsApp: "94770000000"
};

/* ---------- PLACEHOLDERS ---------- */
/* Elegant SVG stand-ins shown until real photos exist at
   assets/Image/photoN.jpg. Drop the real files in and they win. */
function placeholder(i){
  const tones = [
    ["#211a13","#3a2c1e"],["#2a2018","#191410"],["#332619","#20180f"],
    ["#241c14","#3d3020"],["#1c1611","#312619"],["#2e2418","#171210"],
    ["#38291a","#221a11"]
  ];
  const [a,b] = tones[i % tones.length];
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='${i%2?1000:760}'>
    <defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
      <stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/>
    </linearGradient></defs>
    <rect width='100%' height='100%' fill='url(#g)'/>
    <circle cx='400' cy='45%' r='120' fill='none' stroke='#A6875E' stroke-opacity='.35' stroke-width='1'/>
    <text x='50%' y='50%' fill='#C9A87A' fill-opacity='.6' font-family='Georgia,serif'
      font-size='72' font-style='italic' text-anchor='middle' dominant-baseline='middle'>A &amp; H</text>
    <text x='50%' y='58%' fill='#C9A87A' fill-opacity='.4' font-family='sans-serif'
      font-size='16' letter-spacing='6' text-anchor='middle'>PHOTO ${i+1}</text>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

/* ---------- ENV ---------- */
const ENV = {
  reduce: matchMedia("(prefers-reduced-motion: reduce)").matches,
  touch: matchMedia("(hover: none), (pointer: coarse)").matches,
  mobile: innerWidth < 760,
  hasTHREE: typeof THREE !== "undefined",
  hasGSAP: typeof gsap !== "undefined",
  hasST: typeof ScrollTrigger !== "undefined",
  hasLenis: typeof Lenis !== "undefined"
};
if (ENV.hasGSAP && ENV.hasST) gsap.registerPlugin(ScrollTrigger);

// shared scroll progress (0..1) that the 3D scene reads
const scroll = { progress: 0 };

/* ============================================================
   SCENE · Three.js — drifting petals + soft particle field
   Kept intentionally minimal & slow: atmosphere, not a game.
   ============================================================ */
function initScene(){
  if (!ENV.hasTHREE) return null;
  const canvas = document.getElementById("scene");
  const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:!ENV.mobile });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, innerWidth/innerHeight, .1, 100);
  camera.position.set(0, 0, 14);

  // soft radial texture reused for petals + dust
  function softTexture(inner){
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0, inner);
    g.addColorStop(1, "rgba(201,168,122,0)");
    x.fillStyle = g; x.beginPath(); x.arc(32,32,32,0,Math.PI*2); x.fill();
    const t = new THREE.CanvasTexture(c); return t;
  }
  const dustTex  = softTexture("rgba(233,224,206,.9)");
  const petalTex = softTexture("rgba(201,168,122,.85)");

  // --- particle dust ---
  const dustCount = ENV.mobile ? 260 : 620;
  const dGeo = new THREE.BufferGeometry();
  const dPos = new Float32Array(dustCount*3);
  for (let i=0;i<dustCount;i++){
    dPos[i*3]   = (Math.random()-.5)*36;
    dPos[i*3+1] = (Math.random()-.5)*26;
    dPos[i*3+2] = (Math.random()-.5)*20;
  }
  dGeo.setAttribute("position", new THREE.BufferAttribute(dPos,3));
  const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({
    size:.09, map:dustTex, transparent:true, depthWrite:false,
    blending:THREE.AdditiveBlending, opacity:.6, color:0xE9E0CE
  }));
  scene.add(dust);

  // --- petals (small soft planes that fall & sway) ---
  const petalGroup = new THREE.Group();
  const petalCount = ENV.mobile ? 18 : 42;
  const petalGeo = new THREE.PlaneGeometry(1,1);
  const petalMat = new THREE.MeshBasicMaterial({
    map:petalTex, transparent:true, depthWrite:false, opacity:.55, side:THREE.DoubleSide
  });
  const petals = [];
  for (let i=0;i<petalCount;i++){
    const m = new THREE.Mesh(petalGeo, petalMat.clone());
    const s = .5 + Math.random()*.9;
    m.scale.set(s,s,s);
    m.position.set((Math.random()-.5)*30, (Math.random())*24-8, (Math.random()-.5)*14);
    m.rotation.z = Math.random()*Math.PI;
    petals.push({ m, spin:(Math.random()-.5)*.01, fall:.008+Math.random()*.014, sway:Math.random()*Math.PI*2, swayAmt:.6+Math.random()*.9 });
    petalGroup.add(m);
  }
  scene.add(petalGroup);

  // pointer parallax (desktop only)
  const pointer = { x:0, y:0 };
  if (!ENV.touch){
    addEventListener("pointermove", e=>{
      pointer.x = (e.clientX/innerWidth - .5);
      pointer.y = (e.clientY/innerHeight - .5);
    });
  }

  const clock = new THREE.Clock();
  let frame;
  function render(){
    const t = clock.getElapsedTime();
    const p = scroll.progress;

    // petals drift down + sway; recycle at the bottom
    petals.forEach(o=>{
      o.m.position.y -= o.fall * (ENV.reduce?0:1);
      o.m.position.x += Math.sin(t*.4 + o.sway)*0.004*o.swayAmt;
      o.m.rotation.z += o.spin;
      if (o.m.position.y < -14){ o.m.position.y = 16; o.m.position.x = (Math.random()-.5)*30; }
    });

    // scroll makes the whole field rotate & the camera glide inward
    petalGroup.rotation.y = p * Math.PI * .5;
    petalGroup.rotation.x = p * .25;
    dust.rotation.y = -p * .4 + t*.01;
    camera.position.z = 14 - p*3.5;
    camera.position.y = p*1.5;

    // gentle pointer parallax
    camera.position.x += (pointer.x*1.6 - camera.position.x)*.03;
    camera.lookAt(0, camera.position.y*.4, 0);

    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  }
  render();

  addEventListener("resize", ()=>{
    camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  }, { passive:true });

  // proper disposal helper (kept for SPA embeds)
  return { dispose(){ cancelAnimationFrame(frame); dGeo.dispose(); dustTex.dispose(); petalTex.dispose(); petalGeo.dispose(); renderer.dispose(); } };
}

/* ============================================================
   SMOOTH · Lenis (degrades to native scroll if missing)
   ============================================================ */
let lenis = null;
function initSmooth(){
  if (ENV.hasLenis && !ENV.reduce){
    lenis = new Lenis({ lerp:.09, wheelMultiplier:.9, smoothWheel:true });
    if (ENV.hasST) lenis.on("scroll", ScrollTrigger.update);
    if (ENV.hasGSAP){
      gsap.ticker.add(time => lenis.raf(time*1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  // universal progress tracker (works with or without Lenis)
  const track = () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    scroll.progress = max > 0 ? Math.min(1, (window.scrollY||h.scrollTop)/max) : 0;
  };
  addEventListener("scroll", track, { passive:true });
  track();
}
function scrollTo(target){
  const el = typeof target === "string" ? document.querySelector(target) : target;
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset:0, duration:1.4 });
  else el.scrollIntoView({ behavior: ENV.reduce ? "auto" : "smooth" });
}
function lockScroll(on){
  document.body.classList.toggle("is-locked", on);
  if (lenis){ on ? lenis.stop() : lenis.start(); }
}

/* ============================================================
   SCROLLFX · GSAP reveals + scrubbed atmosphere
   ============================================================ */
function initScrollFX(){
  if (!ENV.hasGSAP){ document.querySelectorAll("[data-reveal]").forEach(e=>e.style.opacity=1); return; }

  // mask-reveal for lines marked .reveal-line > span
  document.querySelectorAll(".reveal-line > span").forEach(span=>{
    if (ENV.reduce){ gsap.set(span,{ y:0 }); return; }
    gsap.set(span,{ yPercent:110 });
    gsap.to(span,{
      yPercent:0, duration:1.2, ease:"power4.out",
      scrollTrigger:{ trigger:span, start:"top 88%" }
    });
  });

  // generic fade/slide reveals
  document.querySelectorAll("[data-reveal]").forEach(el=>{
    if (ENV.reduce){ gsap.set(el,{ opacity:1, y:0 }); return; }
    gsap.from(el,{
      opacity:0, y:34, duration:1.1, ease:"power3.out",
      scrollTrigger:{ trigger:el, start:"top 86%" }
    });
  });

  // staggered groups (timeline, cards, chapters, gallery)
  document.querySelectorAll("[data-stagger]").forEach(group=>{
    const kids = group.children;
    if (ENV.reduce){ gsap.set(kids,{ opacity:1, y:0 }); return; }
    gsap.from(kids,{
      opacity:0, y:40, duration:1, ease:"power3.out", stagger:.12,
      scrollTrigger:{ trigger:group, start:"top 82%" }
    });
  });

  // subtle parallax on flagged blocks
  if (!ENV.reduce){
    document.querySelectorAll("[data-parallax]").forEach(el=>{
      gsap.to(el,{ yPercent:-12, ease:"none",
        scrollTrigger:{ trigger:el, start:"top bottom", end:"bottom top", scrub:true }});
    });
  }

  // fade the 3D scene down while inside the bright light sections,
  // so photos + names stay the visual priority
  if (!ENV.reduce){
    document.querySelectorAll(".light").forEach(sec=>{
      ScrollTrigger.create({
        trigger:sec, start:"top 60%", end:"bottom 40%",
        onToggle:self=>{
          const s = document.getElementById("scene");
          if (s) s.style.opacity = self.isActive ? .35 : 1;
        }
      });
    });
  }
}

/* ============================================================
   COUNTDOWN · live timer to the wedding moment
   ============================================================ */
function initCountdown(){
  const target = new Date(CONFIG.weddingISO).getTime();
  const groups = [...document.querySelectorAll("[data-countdown]")];
  const prev = {};

  function paint(id, val){
    const wrap = document.querySelector(`[data-cd="${id}"]`);
    if (!wrap) return;
    const els = wrap.querySelectorAll(".cd-num");
    els.forEach(el=>{
      const str = String(val).padStart(2,"0");
      if (el.textContent !== str){
        el.textContent = str;
        if (!ENV.reduce){ el.classList.remove("flip"); void el.offsetWidth; el.classList.add("flip"); }
      }
    });
  }

  function tick(){
    const diff = target - Date.now();
    if (diff <= 0){
      groups.forEach(g=>{
        const done = g.querySelector("[data-cd-done]");
        const grid = g.querySelector(".countdown");
        if (grid) grid.style.display = "none";
        if (done) done.style.display = "block";
      });
      clearInterval(timer);
      return;
    }
    const s = Math.floor(diff/1000);
    paint("days",    Math.floor(s/86400));
    paint("hours",   Math.floor((s%86400)/3600));
    paint("minutes", Math.floor((s%3600)/60));
    paint("seconds", s%60);
  }
  tick();
  const timer = setInterval(tick, 1000);
}

/* ============================================================
   GALLERY · masonry grid + accessible lightbox
   ============================================================ */
function initGallery(){
  const items = [...document.querySelectorAll(".g-item")];
  const lb    = document.querySelector(".lightbox");
  if (!lb || !items.length) return;
  const img   = lb.querySelector(".lb-stage img");
  const count = lb.querySelector(".lb-count");
  const srcs  = items.map(it => it.querySelector("img").getAttribute("data-full") || it.querySelector("img").src);
  let idx = 0;

  function show(i){
    idx = (i + srcs.length) % srcs.length;
    img.style.opacity = 0;
    setTimeout(()=>{ img.src = srcs[idx]; img.style.opacity = 1; }, 120);
    if (count) count.textContent = `${String(idx+1).padStart(2,"0")} / ${String(srcs.length).padStart(2,"0")}`;
  }
  function open(i){ show(i); lb.classList.add("open"); lockScroll(true); lb.focus(); }
  function close(){ lb.classList.remove("open"); lockScroll(false); }

  items.forEach((it,i)=> it.addEventListener("click", ()=>open(i)));
  lb.querySelector(".lb-next").addEventListener("click", ()=>show(idx+1));
  lb.querySelector(".lb-prev").addEventListener("click", ()=>show(idx-1));
  lb.querySelector(".lb-close").addEventListener("click", close);
  lb.addEventListener("click", e=>{ if (e.target === lb) close(); });
  addEventListener("keydown", e=>{
    if (!lb.classList.contains("open")) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowRight") show(idx+1);
    if (e.key === "ArrowLeft")  show(idx-1);
  });
}

/* ============================================================
   NAV · floating bar + mobile menu + smooth links
   ============================================================ */
function initNav(){
  const nav = document.querySelector(".nav");
  const burger = document.querySelector(".burger");

  // reveal nav after hero, add solid bg on scroll
  if (ENV.hasST){
    ScrollTrigger.create({ start:"top -80", onUpdate:self=>{
      nav.classList.toggle("show", self.scroll() > 60);
      nav.classList.toggle("solid", self.scroll() > innerHeight*.9);
    }});
  } else {
    addEventListener("scroll", ()=>{
      nav.classList.toggle("show", scrollY > 60);
      nav.classList.toggle("solid", scrollY > innerHeight*.9);
    }, { passive:true });
  }

  const closeMenu = ()=>{ document.body.classList.remove("menu-open"); burger.setAttribute("aria-expanded","false"); };
  burger.addEventListener("click", ()=>{
    const open = document.body.classList.toggle("menu-open");
    burger.setAttribute("aria-expanded", open ? "true" : "false");
  });

  document.querySelectorAll("[data-scroll]").forEach(a=>{
    a.addEventListener("click", e=>{
      e.preventDefault();
      closeMenu();
      scrollTo(a.getAttribute("href"));
    });
  });
}

/* ============================================================
   CURSOR · dot + ring, magnetic buttons (desktop only)
   ============================================================ */
function initCursor(){
  if (ENV.touch) return;
  const dot  = document.querySelector(".cursor-dot");
  const ring = document.querySelector(".cursor-ring");
  if (!dot || !ring) return;
  let rx=0, ry=0, mx=0, my=0;

  addEventListener("pointermove", e=>{
    mx = e.clientX; my = e.clientY;
    dot.style.transform = `translate(${mx}px,${my}px) translate(-50%,-50%)`;
  });
  (function loop(){
    rx += (mx-rx)*.18; ry += (my-ry)*.18;
    ring.style.transform = `translate(${rx}px,${ry}px) translate(-50%,-50%)`;
    requestAnimationFrame(loop);
  })();

  document.querySelectorAll("a,button,.g-item,[data-magnetic]").forEach(el=>{
    el.addEventListener("mouseenter", ()=>{
      document.body.classList.add(el.classList.contains("g-item") ? "cursor-view" : "cursor-grow");
    });
    el.addEventListener("mouseleave", ()=> document.body.classList.remove("cursor-grow","cursor-view"));
  });

  // magnetic pull on flagged elements
  document.querySelectorAll("[data-magnetic]").forEach(el=>{
    el.addEventListener("pointermove", e=>{
      const r = el.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width/2);
      const y = e.clientY - (r.top + r.height/2);
      el.style.transform = `translate(${x*.28}px,${y*.4}px)`;
    });
    el.addEventListener("pointerleave", ()=> el.style.transform = "translate(0,0)");
  });
}

/* ============================================================
   OPENING · tap to open → reveal the story
   ============================================================ */
function initOpening(){
  const opening = document.querySelector(".opening");
  const btn = document.querySelector(".open-btn");
  lockScroll(true);

  // gentle intro of the opening screen
  if (ENV.hasGSAP && !ENV.reduce){
    gsap.to(".opening .eyebrow",{ opacity:1, duration:1, delay:.3 });
    gsap.from(".opening h1",{ opacity:0, y:24, duration:1.3, delay:.5, ease:"power3.out" });
    gsap.from(".opening .sub",{ opacity:0, duration:1, delay:1 });
    gsap.from(".open-btn",{ opacity:0, y:16, duration:1, delay:1.3 });
  } else {
    document.querySelector(".opening .eyebrow").style.opacity = 1;
  }

  function open(){
    lockScroll(false);
    window.scrollTo(0,0);
    if (ENV.hasGSAP && !ENV.reduce){
      gsap.to(opening,{ opacity:0, duration:1.1, ease:"power2.inOut", onComplete:()=>opening.remove() });
      gsap.from(".hero .eyebrow, .hero h1, .hero .tagline, .hero .date",{
        opacity:0, y:30, duration:1.3, stagger:.12, delay:.3, ease:"power3.out"
      });
    } else {
      opening.style.display = "none";
    }
    document.querySelector(".nav").classList.add("show");
  }
  btn.addEventListener("click", open);
}

/* ============================================================
   BOOT
   ============================================================ */
function boot(){
  // inject config-driven text so details are edited in one place
  document.querySelectorAll("[data-groom]").forEach(e=>e.textContent = CONFIG.groom);
  document.querySelectorAll("[data-bride]").forEach(e=>e.textContent = CONFIG.bride);
  document.querySelectorAll("[data-datelabel]").forEach(e=>e.textContent = CONFIG.dateLabel);

  // wire gallery placeholders: try real photo, fall back to SVG
  document.querySelectorAll(".g-item img").forEach((img,i)=>{
    const full = `assets/Image/photo${i+1}.jpg`;
    img.setAttribute("data-full", full);
    img.src = full;
    img.onerror = () => { const ph = placeholder(i); img.src = ph; img.setAttribute("data-full", ph); img.onerror = null; };
  });
  // couple portraits
  document.querySelectorAll("[data-portrait]").forEach((img,i)=>{
    const n = img.getAttribute("data-portrait");
    img.src = `assets/Image/${n}.jpg`;
    img.onerror = () => { img.src = placeholder(i+5); img.onerror = null; };
  });

  // map embed + directions
  const mapFrame = document.querySelector(".map-frame iframe");
  if (mapFrame) mapFrame.src = `https://maps.google.com/maps?q=${encodeURIComponent(CONFIG.mapsQuery)}&output=embed`;
  const dirBtn = document.querySelector("[data-directions]");
  if (dirBtn) dirBtn.href = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(CONFIG.mapsQuery)}`;

  // RSVP replies → WhatsApp
  document.querySelectorAll("[data-rsvp-open]").forEach(b=>{
    b.addEventListener("click", ()=> document.querySelector(".rsvp-form").classList.add("show"));
  });
  const sendBtn = document.querySelector("[data-rsvp-send]");
  if (sendBtn){
    sendBtn.addEventListener("click", ()=>{
      const f = document.querySelector(".rsvp-form");
      const name = f.querySelector("[name=name]").value.trim();
      const att  = f.querySelector("[name=attendance]").value;
      const guests = f.querySelector("[name=guests]").value;
      const msg  = f.querySelector("[name=message]").value.trim();
      const note = document.querySelector(".rsvp-note");
      if (!name){ note.textContent = "Please add your name first."; return; }
      const text = `RSVP — ${CONFIG.groom} & ${CONFIG.bride}%0AName: ${name}%0AAttending: ${att}%0AGuests: ${guests}%0AMessage: ${msg}`;
      window.open(`https://wa.me/${CONFIG.rsvpWhatsApp}?text=${text}`, "_blank");
      note.textContent = "Thank you — opening WhatsApp to send your reply.";
    });
  }
  const wishBtn = document.querySelector("[data-wishes]");
  if (wishBtn){
    wishBtn.addEventListener("click", ()=>{
      const text = `Warmest wishes to ${CONFIG.groom} & ${CONFIG.bride}! %0A`;
      window.open(`https://wa.me/${CONFIG.rsvpWhatsApp}?text=${text}`, "_blank");
    });
  }

  initScene();
  initSmooth();
  initScrollFX();
  initCountdown();
  initGallery();
  initNav();
  initCursor();
  initOpening();
}

document.addEventListener("DOMContentLoaded", boot);
