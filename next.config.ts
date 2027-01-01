import type { NextConfig } from "next";

/**
 * Build-Varianten:
 *  - Server-Deployment (Standalone-Server, Vercel): Standard, mit API-Routen.
 *  - Statischer Export (GitHub Pages, Capacitor):
 *    NEXT_PUBLIC_STATIC_EXPORT=1 npm run build:static
 *    API-Routen werden dabei entfernt (siehe package.json), die App zeigt
 *    einen Hinweis-Banner für nicht verfügbare Server-Funktionen.
 *
 * Basis-Pfad: GitHub Pages liegt unter /ebook-reader/ – ohne basePath zeigen
 * alle /_next/-Assets auf den Domain-Root und die PWA lädt kein JavaScript
 * (Hydration schlägt still fehl). Für den Capacitor-Build (Dateisystem,
 * kein Sub-Pfad) muss der Prefix leer bleiben. Deshalb wird er nur gesetzt,
 * wenn NEXT_PUBLIC_BASE_PATH beim Build angegeben wird:
 *    NEXT_PUBLIC_BASE_PATH=/ebook-reader npm run build:static
 */
const isStaticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";
const basePath = isStaticExport ? process.env.NEXT_PUBLIC_BASE_PATH || "" : "";

const nextConfig: NextConfig = isStaticExport
  ? {
      output: "export",
      trailingSlash: true,
      ...(basePath ? { basePath, assetPrefix: basePath } : {}),
      images: { unoptimized: true },
      reactStrictMode: true,
    }
  : {
      // Standalone-Ausgabe für eigenständiges Deployment (enthält API-Routen).
      output: "standalone",
      reactStrictMode: true,
    };

export default nextConfig;
