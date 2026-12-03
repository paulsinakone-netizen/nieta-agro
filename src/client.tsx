import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { StartClient } from "@tanstack/react-start/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { getAppQueryClient } from "@/lib/query-client";

startTransition(() => {
  hydrateRoot(
    document,
    <QueryClientProvider client={getAppQueryClient()}>
      <StrictMode>
        <StartClient />
      </StrictMode>
    </QueryClientProvider>,
  );
});