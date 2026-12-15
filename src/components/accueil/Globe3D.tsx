"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

/*
 * Globe numerique 3D de Libaku AI (Three.js / WebGL).
 * - continents dessines a partir des donnees Natural Earth (world-atlas, 1:110m)
 * - nuage de points sur les terres, eclairage, halo atmospherique
 * - poles d'opportunites pulsants, arcs de donnees animes avec paquet lumineux
 * L'animation s'arrete hors ecran et respecte « reduire les animations ».
 */

// Grandes places de la cooperation, de la finance et des marches (lat, lon).
const POLES: [number, number][] = [
  [38.9, -77.0], [40.7, -74.0], [45.4, -75.7], [19.4, -99.1], [4.7, -74.1], [-23.5, -46.6], [-12.0, -77.0],
  [51.5, -0.1], [48.9, 2.35], [50.85, 4.35], [46.2, 6.15], [52.5, 13.4], [41.9, 12.5], [59.3, 18.1],
  [14.7, -17.4], [5.6, -0.2], [6.5, 3.4], [-4.3, 15.3], [9.0, 38.7], [-1.3, 36.8], [-26.2, 28.0], [30.0, 31.2],
  [25.2, 55.3], [28.6, 77.2], [1.35, 103.8], [13.75, 100.5], [39.9, 116.4], [35.7, 139.7], [-33.9, 151.2], [-36.85, 174.8],
];

const RAYON = 1;
const SEGMENTS_ARC = 90;
const NB_ARCS = 9;

function versVecteur(lat: number, lon: number, r: number) {
  // Meme convention que les UV de THREE.SphereGeometry (texture equirectangulaire).
  const phi = ((lon + 180) * Math.PI) / 180;
  const theta = ((90 - lat) * Math.PI) / 180;
  return new THREE.Vector3(-Math.cos(phi) * Math.sin(theta) * r, Math.cos(theta) * r, Math.sin(phi) * Math.sin(theta) * r);
}

type Terres = { texture: HTMLCanvasElement; points: Float32Array };

async function preparerTerres(): Promise<Terres> {
  const [topo, geo, monde] = await Promise.all([
    import("topojson-client"),
    import("d3-geo"),
    import("world-atlas/land-110m.json"),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const donnees: any = (monde as unknown as { default?: unknown }).default ?? monde;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const terres: any = topo.feature(donnees, donnees.objects.land);

  // 1. Texture : oceans profonds, graticule discret, terres bleu electrique, cotes cyan.
  const W = 2048, H = 1024;
  const texture = document.createElement("canvas");
  texture.width = W; texture.height = H;
  const ctx = texture.getContext("2d")!;
  const fond = ctx.createLinearGradient(0, 0, 0, H);
  fond.addColorStop(0, "#071a46"); fond.addColorStop(0.5, "#0a2257"); fond.addColorStop(1, "#061438");
  ctx.fillStyle = fond; ctx.fillRect(0, 0, W, H);
  const proj = geo.geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]);
  const trace = geo.geoPath(proj, ctx);
  ctx.beginPath(); trace(geo.geoGraticule10());
  ctx.strokeStyle = "rgba(110, 190, 255, 0.10)"; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.beginPath(); trace(terres);
  const sol = ctx.createLinearGradient(0, 0, 0, H);
  sol.addColorStop(0, "#2a63d6"); sol.addColorStop(0.5, "#1d4fb4"); sol.addColorStop(1, "#2a5fcc");
  ctx.fillStyle = sol; ctx.fill();
  ctx.strokeStyle = "rgba(120, 228, 255, 0.65)"; ctx.lineWidth = 1.8; ctx.stroke();

  // 2. Masque basse resolution pour placer les points sur les terres.
  const mw = 1024, mh = 512;
  const masque = document.createElement("canvas");
  masque.width = mw; masque.height = mh;
  const mctx = masque.getContext("2d", { willReadFrequently: true })!;
  const mproj = geo.geoEquirectangular().scale(mw / (2 * Math.PI)).translate([mw / 2, mh / 2]);
  mctx.beginPath(); geo.geoPath(mproj, mctx)(terres); mctx.fillStyle = "#fff"; mctx.fill();
  const pix = mctx.getImageData(0, 0, mw, mh).data;
  const pts: number[] = [];
  const pas = 1.25;
  for (let lat = -58; lat <= 80; lat += pas) {
    const pasLon = pas / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    for (let lon = -180; lon < 180; lon += pasLon) {
      const x = Math.floor(((lon + 180) / 360) * mw);
      const y = Math.floor(((90 - lat) / 180) * mh);
      if (pix[(y * mw + x) * 4 + 3] > 128) {
        const v = versVecteur(lat, lon, RAYON * 1.004);
        pts.push(v.x, v.y, v.z);
      }
    }
  }
  return { texture, points: new Float32Array(pts) };
}

export default function Globe3D() {
  const hoteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hote = hoteRef.current;
    if (!hote) return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let annule = false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      hote.dataset.repli = "1"; // pas de WebGL : le halo CSS reste visible
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute("aria-hidden", "true");
    hote.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 4.6);

    // Inclinaison (pivot) + rotation propre de la Terre (terre).
    const pivot = new THREE.Group();
    pivot.rotation.set(0.3, 0, -0.1);
    scene.add(pivot);
    const terre = new THREE.Group();
    terre.rotation.y = (-(12 + 90) * Math.PI) / 180; // Europe / Afrique face a l'ecran au depart
    pivot.add(terre);

    // Eclairage : lumiere principale, ambiance bleutee, contre-jour cyan.
    scene.add(new THREE.AmbientLight(0x9db8ff, 0.9));
    const soleil = new THREE.DirectionalLight(0xffffff, 2.3);
    soleil.position.set(-2.6, 1.8, 3.2);
    scene.add(soleil);
    const contre = new THREE.DirectionalLight(0x3fd8ff, 1.4);
    contre.position.set(3, -1.2, -2.5);
    scene.add(contre);

    // Sphere terrestre.
    const matTerre = new THREE.MeshPhongMaterial({ color: 0x0b2459, emissive: 0x030c26, shininess: 22, specular: new THREE.Color(0x2b5fa8) });
    terre.add(new THREE.Mesh(new THREE.SphereGeometry(RAYON, 96, 96), matTerre));

    // Liseré lumineux sur le bord du globe (Fresnel).
    const matLisere = new THREE.ShaderMaterial({
      uniforms: { couleur: { value: new THREE.Color(0x4fd9ff) } },
      vertexShader: "varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 couleur; varying vec3 vN; void main(){ float i = pow(1.0 - max(vN.z, 0.0), 3.2) * 0.75; gl_FragColor = vec4(couleur * i, 1.0); }",
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    });
    pivot.add(new THREE.Mesh(new THREE.SphereGeometry(RAYON * 1.003, 64, 64), matLisere));

    // Halo atmospherique exterieur.
    const matHalo = new THREE.ShaderMaterial({
      uniforms: { couleur: { value: new THREE.Color(0x2f8bff) } },
      vertexShader: "varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 couleur; varying vec3 vN; void main(){ float i = pow(clamp(-vN.z * 1.65, 0.0, 1.0), 2.4) * 0.9; gl_FragColor = vec4(couleur * i, 1.0); }",
      side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(RAYON * 1.22, 64, 64), matHalo));

    // Poles d'opportunites : noyau + onde de pulsation.
    const geoNoyau = new THREE.SphereGeometry(0.011, 12, 12);
    const geoOnde = new THREE.RingGeometry(0.016, 0.024, 40);
    const axeZ = new THREE.Vector3(0, 0, 1);
    const poles = POLES.map(([lat, lon], i) => {
      const n = versVecteur(lat, lon, 1).normalize();
      const noyau = new THREE.Mesh(geoNoyau, new THREE.MeshBasicMaterial({ color: i % 5 === 0 ? 0xffb15c : 0x8ff0ff }));
      noyau.position.copy(n.clone().multiplyScalar(RAYON * 1.008));
      terre.add(noyau);
      const onde = new THREE.Mesh(geoOnde, new THREE.MeshBasicMaterial({ color: 0x5fe0ff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      onde.position.copy(n.clone().multiplyScalar(RAYON * 1.009));
      onde.quaternion.setFromUnitVectors(axeZ, n);
      terre.add(onde);
      return { onde, phase: Math.random() * 3, periode: 2.4 + Math.random() * 1.8, vecteur: n };
    });

    // Arcs de circulation des donnees.
    const geoPaquet = new THREE.SphereGeometry(0.013, 10, 10);
    type Arc = { ligne: THREE.Line; geo: THREE.BufferGeometry; mat: THREE.LineBasicMaterial; paquet: THREE.Mesh; pts: THREE.Vector3[]; t: number; duree: number };
    const tirerPaire = (): [THREE.Vector3, THREE.Vector3] => {
      for (let k = 0; k < 40; k++) {
        const a = poles[Math.floor(Math.random() * poles.length)].vecteur;
        const b = poles[Math.floor(Math.random() * poles.length)].vecteur;
        const angle = a.angleTo(b);
        if (angle > 0.45 && angle < 2.3) return [a, b];
      }
      return [poles[0].vecteur, poles[7].vecteur];
    };
    const creerArc = (delai: number): Arc => {
      const [a, b] = tirerPaire();
      const angle = a.angleTo(b);
      const depart = a.clone().multiplyScalar(RAYON * 1.01);
      const arrivee = b.clone().multiplyScalar(RAYON * 1.01);
      const sommet = a.clone().add(b).normalize().multiplyScalar(RAYON * (1.02 + angle * 0.3));
      const pts = new THREE.QuadraticBezierCurve3(depart, sommet, arrivee).getPoints(SEGMENTS_ARC);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      geo.setDrawRange(0, 0);
      const mat = new THREE.LineBasicMaterial({ color: Math.random() < 0.25 ? 0xffb15c : 0x5fd8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
      const ligne = new THREE.Line(geo, mat);
      terre.add(ligne);
      const paquet = new THREE.Mesh(geoPaquet, new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0 }));
      terre.add(paquet);
      return { ligne, geo, mat, paquet, pts, t: -delai, duree: 3.2 + Math.random() * 1.6 };
    };
    const retirerArc = (arc: Arc) => {
      terre.remove(arc.ligne); terre.remove(arc.paquet);
      arc.geo.dispose(); arc.mat.dispose(); (arc.paquet.material as THREE.Material).dispose();
    };
    const arcs: Arc[] = Array.from({ length: NB_ARCS }, (_, i) => creerArc(reduit ? 0 : i * 0.55 + Math.random() * 0.4));

    const majArc = (arc: Arc) => {
      const t = Math.max(0, arc.t);
      const tete = Math.min(1, t / 0.6);
      const queue = Math.min(1, Math.max(0, (t - 0.6) / 0.4));
      const debut = Math.floor(queue * SEGMENTS_ARC);
      const fin = Math.floor(tete * SEGMENTS_ARC);
      arc.geo.setDrawRange(debut, Math.max(0, fin - debut + 1));
      const pm = arc.paquet.material as THREE.MeshBasicMaterial;
      if (arc.t > 0 && tete < 1) { arc.paquet.position.copy(arc.pts[fin]); pm.opacity = 1; } else pm.opacity = 0;
      arc.mat.opacity = 0.9 * (1 - queue * 0.6);
    };

    // Terres (chargees apres le premier affichage pour ne pas bloquer la page).
    let texture: THREE.CanvasTexture | null = null;
    let nuage: THREE.Points | null = null;
    preparerTerres().then(({ texture: toile, points }) => {
      if (annule) return;
      texture = new THREE.CanvasTexture(toile);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      matTerre.map = texture;
      matTerre.color.set(0xffffff);
      matTerre.needsUpdate = true;
      const geoPts = new THREE.BufferGeometry();
      geoPts.setAttribute("position", new THREE.BufferAttribute(points, 3));
      nuage = new THREE.Points(geoPts, new THREE.PointsMaterial({ color: 0x9feeff, size: 0.0095, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false }));
      terre.add(nuage);
      if (reduit) rendreFixe();
    }).catch(() => { /* le globe reste lisible sans continents */ });

    // Legere parallaxe au pointeur.
    let cibleX = 0, cibleY = 0;
    const surPointeur = (e: PointerEvent) => {
      cibleY = (e.clientX / window.innerWidth - 0.5) * 0.25;
      cibleX = (e.clientY / window.innerHeight - 0.5) * 0.12;
    };
    if (!reduit) window.addEventListener("pointermove", surPointeur, { passive: true });

    // Dimensionnement.
    const ajuster = () => {
      const w = hote.clientWidth || 1, h = hote.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = w < h ? 4.6 / Math.max(0.6, w / h) : 4.6;
      camera.updateProjectionMatrix();
    };
    ajuster();

    const rendreFixe = () => {
      arcs.forEach((a) => { a.t = 0.6; majArc(a); });
      poles.forEach((p) => { (p.onde.material as THREE.MeshBasicMaterial).opacity = 0.5; p.onde.scale.setScalar(1.6); });
      renderer.render(scene, camera);
    };

    let raf = 0, actif = false, dernier = 0, temps = 0;
    const image = (maintenant: number) => {
      raf = requestAnimationFrame(image);
      const dt = Math.min(0.05, (maintenant - dernier) / 1000 || 0);
      dernier = maintenant;
      temps += dt;
      terre.rotation.y += dt * 0.075;
      pivot.rotation.x += (0.3 + cibleX - pivot.rotation.x) * 0.04;
      pivot.rotation.y += (cibleY - pivot.rotation.y) * 0.04;
      for (const p of poles) {
        const k = ((temps + p.phase) % p.periode) / p.periode;
        p.onde.scale.setScalar(1 + k * 2.6);
        (p.onde.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - k);
      }
      for (let i = 0; i < arcs.length; i++) {
        const arc = arcs[i];
        arc.t += dt / arc.duree;
        if (arc.t >= 1) { retirerArc(arc); arcs[i] = creerArc(Math.random() * 0.8); continue; }
        majArc(arc);
      }
      renderer.render(scene, camera);
    };
    const demarrer = () => { if (actif || reduit) return; actif = true; dernier = performance.now(); raf = requestAnimationFrame(image); };
    const arreter = () => { actif = false; cancelAnimationFrame(raf); };

    let enVue = true;
    const io = new IntersectionObserver(([e]) => { enVue = e.isIntersecting; if (enVue && !document.hidden) demarrer(); else arreter(); });
    io.observe(hote);
    const surVisibilite = () => { if (document.hidden) arreter(); else if (enVue) demarrer(); };
    document.addEventListener("visibilitychange", surVisibilite);
    const ro = new ResizeObserver(() => { ajuster(); if (reduit) rendreFixe(); });
    ro.observe(hote);

    if (reduit) rendreFixe(); else demarrer();
    hote.dataset.pret = "1";

    return () => {
      annule = true;
      arreter();
      io.disconnect(); ro.disconnect();
      document.removeEventListener("visibilitychange", surVisibilite);
      window.removeEventListener("pointermove", surPointeur);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
      });
      texture?.dispose();
      nuage = null;
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hoteRef} className="lk-globe-canvas" />;
}
