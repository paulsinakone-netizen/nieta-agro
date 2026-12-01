import { Link } from "@tanstack/react-router";
import { ShoppingCart } from "lucide-react";
import { usePanierCount } from "@/lib/panier";
import { cn } from "@/lib/utils";

type Props = {
  className?: string;
};

export function HeaderCartButton({ className }: Props) {
  const count = usePanierCount();

  return (
    <Link
      to="/panier"
      aria-label={count > 0 ? `Panier (${count} articles)` : "Panier"}
      className={cn(
        "relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full p-2 text-emerald-800 transition-colors hover:bg-emerald-50 dark:text-foreground/90 dark:hover:bg-white/10",
        className,
      )}
    >
      <ShoppingCart className="h-4 w-4" strokeWidth={2} />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#A93B2B] px-1 text-[9px] font-bold text-white ring-2 ring-white dark:ring-background">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
