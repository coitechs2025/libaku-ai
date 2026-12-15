"use client";

import { useEffect, useRef, useState } from "react";

// Compteur anime (de 0 a la valeur reelle) declenche a l'entree dans l'ecran.
export function Compteur({ valeur }: { valeur: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [affiche, setAffiche] = useState(valeur);

  useEffect(() => {
    const el = ref.current;
    if (!el || valeur <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setAffiche(0);
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const debut = performance.now();
      const duree = 1400;
      const pas = (t: number) => {
        const k = Math.min(1, (t - debut) / duree);
        setAffiche(Math.round(valeur * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(pas);
      };
      raf = requestAnimationFrame(pas);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [valeur]);

  return <span ref={ref}>{affiche.toLocaleString("fr-FR")}</span>;
}
