import { hydrateStart } from "@tanstack/react-start/client";

// Point d'entrée client TanStack Start.
// Hydrate le HTML rendu côté serveur par src/server.ts + src/routes/__root.tsx,
// ou monte l'application en mode SPA côté client.
hydrateStart();