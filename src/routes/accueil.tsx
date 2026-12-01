import { createFileRoute } from "@tanstack/react-router";
import { AccueilHome } from "@/components/AccueilHome";

export const Route = createFileRoute("/accueil")({
  component: AccueilHome,
  head: () => ({
    meta: [
      { title: "Nièta Agro — Cultiver, Élever, Réussir" },
      {
        name: "description",
        content:
          "La plateforme des agriculteurs, éleveurs et acheteurs du Mali. Publiez vos annonces et développez votre activité agricole.",
      },
    ],
  }),
});
