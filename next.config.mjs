/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Hostinger publie la sortie "standalone" de Next.js : on y inclut le worker
  // pour que la tache planifiee (cron) trouve worker/run.mjs dans le dossier publie.
  outputFileTracingIncludes: {
    "/*": ["./worker/**/*"],
  },
};

export default nextConfig;
