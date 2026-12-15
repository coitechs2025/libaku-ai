"use client";

import { useEffect, useRef } from "react";

/*
 * Scène animée de la marque Libaku : un globe en points qui tourne lentement,
 * l'anneau orange du logo en orbite, et des « opportunités » qui s'allument
 * sur la carte puis se relient à Kinshasa par des arcs.
 * Canvas 2D léger ; immobile si l'utilisateur a demandé moins d'animations.
 */
export function SceneAnimee({ className, intensite = 1 }: { className?: string; intensite?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Points répartis uniformément sur la sphère (spirale de Fibonacci)
    const N = 1400;
    const points: [number, number, number][] = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const phi = i * Math.PI * (3 - Math.sqrt(5));
      points.push([Math.cos(phi) * r, y, Math.sin(phi) * r]);
    }
    const versXYZ = (lat: number, lon: number): [number, number, number] => {
      const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
      return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
    };
    const KINSHASA = versXYZ(-4.3, 15.3);
    // Villes d'où viennent les opportunités (bailleurs, agences, capitales)
    const SOURCES = [
      [50.8, 4.4], [48.9, 2.3], [38.9, -77.0], [46.2, 6.1], [5.3, -4.0], [-1.9, 30.1], [-1.3, 36.8],
      [9.0, 38.7], [-11.7, 27.5], [0.5, 25.2], [-2.5, 28.9], [-6.1, 23.6], [6.5, 3.4], [-26.2, 28.0],
      [51.5, -0.1], [52.5, 13.4], [40.7, -74.0], [14.7, -17.4], [3.9, 11.5], [-4.3, 15.3],
    ].map(([a, b]) => versXYZ(a, b));

    type Ping = { s: number; t: number };
    let pings: Ping[] = [];
    let w = 0, h = 0, dpr = 1, raf = 0, angle = -0.35, dernier = performance.now(), prochainPing = 0;

    const taille = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const projeter = (p: [number, number, number], R: number, cx: number, cy: number, inc: number) => {
      // rotation autour de l'axe vertical, puis inclinaison
      const x = p[0] * Math.cos(angle) + p[2] * Math.sin(angle);
      const z0 = -p[0] * Math.sin(angle) + p[2] * Math.cos(angle);
      const y = p[1] * Math.cos(inc) - z0 * Math.sin(inc);
      const z = p[1] * Math.sin(inc) + z0 * Math.cos(inc);
      return { x: cx + x * R, y: cy - y * R, z };
    };

    const dessiner = (t: number) => {
      const dt = Math.min(64, t - dernier); dernier = t;
      if (!reduit) angle += dt * 0.00006 * intensite;
      ctx.clearRect(0, 0, w, h);

      const R = Math.min(w, h) * (w > 900 ? 0.42 : 0.46);
      const cx = w > 900 ? w * 0.72 : w * 0.5;
      const cy = h * 0.52;
      const inc = 0.32;

      // halo
      const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.5);
      g.addColorStop(0, "rgba(21, 83, 176, 0.35)");
      g.addColorStop(1, "rgba(7, 26, 69, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // anneau orange (arrière)
      const anneau = (devant: boolean) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.42);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 1.32, R * 0.36, 0, devant ? 0 : Math.PI, devant ? Math.PI : Math.PI * 2);
        const grad = ctx.createLinearGradient(-R * 1.3, 0, R * 1.3, 0);
        grad.addColorStop(0, "rgba(247, 137, 31, 0.05)");
        grad.addColorStop(0.5, "rgba(247, 137, 31, 0.9)");
        grad.addColorStop(1, "rgba(255, 176, 80, 0.15)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = devant ? 3 : 1.5;
        ctx.stroke();
        ctx.restore();
      };
      anneau(false);

      // points du globe
      for (const p of points) {
        const q = projeter(p, R, cx, cy, inc);
        if (q.z < -0.05) continue;
        const a = 0.12 + q.z * 0.55;
        ctx.fillStyle = `rgba(195, 214, 245, ${a})`;
        ctx.fillRect(q.x, q.y, 1.6, 1.6);
      }

      // Kinshasa
      const k = projeter(KINSHASA, R, cx, cy, inc);
      if (k.z > 0) {
        ctx.fillStyle = "#f7891f";
        ctx.beginPath(); ctx.arc(k.x, k.y, 3.5, 0, Math.PI * 2); ctx.fill();
        const pul = (t / 1600) % 1;
        ctx.strokeStyle = `rgba(247, 137, 31, ${1 - pul})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(k.x, k.y, 4 + pul * 18, 0, Math.PI * 2); ctx.stroke();
      }

      // nouvelles opportunités : un point s'allume, puis un arc file vers Kinshasa
      if (!reduit && t > prochainPing) {
        pings.push({ s: Math.floor(Math.random() * SOURCES.length), t });
        prochainPing = t + 700 / intensite + Math.random() * 900;
      }
      pings = pings.filter((p) => t - p.t < 3200);
      for (const p of pings) {
        const age = (t - p.t) / 3200;
        const s = projeter(SOURCES[p.s], R, cx, cy, inc);
        if (s.z < 0 || k.z < 0) continue;
        const fade = age < 0.15 ? age / 0.15 : 1 - (age - 0.15) / 0.85;
        ctx.fillStyle = `rgba(255, 196, 120, ${fade})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2); ctx.fill();
        // arc bombé vers l'extérieur du globe
        const mx = (s.x + k.x) / 2, my = (s.y + k.y) / 2;
        const dx = mx - cx, dy = my - cy, d = Math.hypot(dx, dy) || 1;
        const lev = Math.hypot(s.x - k.x, s.y - k.y) * 0.35;
        const ctrlX = mx + (dx / d) * lev, ctrlY = my + (dy / d) * lev;
        const prog = Math.min(1, age / 0.6);
        ctx.strokeStyle = `rgba(247, 137, 31, ${fade * 0.8})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        const pas = 24;
        for (let i = 1; i <= pas * prog; i++) {
          const u = i / pas;
          const x = (1 - u) * (1 - u) * s.x + 2 * (1 - u) * u * ctrlX + u * u * k.x;
          const y = (1 - u) * (1 - u) * s.y + 2 * (1 - u) * u * ctrlY + u * u * k.y;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      anneau(true);
      if (!reduit) raf = requestAnimationFrame(dessiner);
    };

    taille();
    const obs = new ResizeObserver(() => { taille(); if (reduit) dessiner(performance.now()); });
    obs.observe(canvas);
    raf = requestAnimationFrame(dessiner);
    const visibilite = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduit) { dernier = performance.now(); raf = requestAnimationFrame(dessiner); }
    };
    document.addEventListener("visibilitychange", visibilite);
    return () => { cancelAnimationFrame(raf); obs.disconnect(); document.removeEventListener("visibilitychange", visibilite); };
  }, [intensite]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
