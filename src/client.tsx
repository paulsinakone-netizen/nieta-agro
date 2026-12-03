import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { StartClient } from "@tanstack/react-start/client";

// Point d'entrée client TanStack Start.
// Monte (ou hydrate) l'application React dans le document.
// StartClient appelle hydrateStart() en interne et fournit le RouterProvider.
startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <StartClient />
    </StrictMode>,
  );
});