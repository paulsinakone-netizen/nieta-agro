import { createRoute } from "@tanstack/react-router";
import { Route as RootRoute } from "./__root";

export const Route = createRoute({
  getParentRoute: () => RootRoute,
  path: "/",
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 text-slate-900">
      <h1 className="text-3xl font-bold mb-4">Nièta Agro</h1>
      <p className="text-lg mb-6">
        Bienvenue sur Nièta Agro — Cultiver, Élever, Réussir.
      </p>
      <p className="text-sm text-slate-600">
        L'application est en ligne. Vous pouvez maintenant commencer à l'utiliser.
      </p>
    </div>
  );
}
