/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Lecteur PDF (pieces jointes des annonces) charge tel quel par Node, hors bundle.
  serverExternalPackages: ["unpdf", "nodemailer"],
  // Televersement du CV (PDF, 5 Mo maximum) vers une action serveur pour la lecture automatique.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  // Hostinger publie la sortie "standalone" de Next.js : on y inclut le worker
  // pour que la tache planifiee (cron) trouve worker/run.mjs dans le dossier publie.
  outputFileTracingIncludes: {
    "/*": ["./worker/**/*"],
  },
};

export default nextConfig;
