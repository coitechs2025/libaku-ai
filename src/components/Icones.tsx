type P = { taille?: number };
const base = (t: number) => ({ width: t, height: t, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true });

export const IcoGrille = ({ taille = 18 }: P) => (<svg {...base(taille)}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>);
export const IcoSignet = ({ taille = 18, plein = false }: P & { plein?: boolean }) => (<svg {...base(taille)} fill={plein ? "currentColor" : "none"}><path d="M6 3h12v18l-6-4-6 4z" /></svg>);
export const IcoDoc = ({ taille = 18 }: P) => (<svg {...base(taille)}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></svg>);
export const IcoProfil = ({ taille = 18 }: P) => (<svg {...base(taille)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>);
export const IcoRetour = ({ taille = 18 }: P) => (<svg {...base(taille)}><path d="M15 18l-6-6 6-6" /></svg>);
export const IcoExterne = ({ taille = 16 }: P) => (<svg {...base(taille)}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>);
export const IcoMarche = ({ taille = 24 }: P) => (<svg {...base(taille)}><path d="M4 21V9l8-5 8 5v12" /><path d="M9 21v-6h6v6" /></svg>);
export const IcoSubvention = ({ taille = 24 }: P) => (<svg {...base(taille)}><circle cx="12" cy="12" r="8" /><path d="M12 8v8M9 10.5c0-1 1.3-1.8 3-1.8s3 .8 3 1.8-1.3 1.6-3 1.6-3 .7-3 1.7 1.3 1.8 3 1.8 3-.8 3-1.8" /></svg>);
export const IcoInnovation = ({ taille = 24 }: P) => (<svg {...base(taille)}><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z" /></svg>);
export const IcoColonnes = ({ taille = 18 }: P) => (<svg {...base(taille)}><rect x="3" y="4" width="5" height="16" rx="1.5" /><rect x="10" y="4" width="5" height="11" rx="1.5" /><rect x="17" y="4" width="4" height="7" rx="1.5" /></svg>);
export const IcoPlume = ({ taille = 18 }: P) => (<svg {...base(taille)}><path d="M4 20l4-1 11-11a2.1 2.1 0 0 0-3-3L5 16z" /><path d="M14 6l3 3" /></svg>);
export const IcoCalendrier = ({ taille = 18 }: P) => (<svg {...base(taille)}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>);
