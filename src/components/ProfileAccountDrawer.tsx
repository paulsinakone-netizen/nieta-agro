import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, Package, Settings, User, X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { clearDemoSession } from "@/lib/demo-auth";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/lib/store";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ProfileAccountDrawer({ open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const profile = useStore((s) => s.profile);
  const displayName =
    [profile.prenom, profile.nom].filter(Boolean).join(" ") || profile.nom || "Mon compte";

  const close = () => onOpenChange(false);

  async function handleSignOut() {
    close();
    clearDemoSession();
    try {
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    navigate({ to: "/auth", replace: true });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[min(100%,20rem)] sm:max-w-sm p-0 flex flex-col [&>button]:hidden">
        <SheetHeader className="p-5 pb-4 border-b border-border text-left space-y-3 relative">
          <button
            type="button"
            onClick={close}
            aria-label="Fermer"
            className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-3 pr-6">
            <div className="w-12 h-12 rounded-full overflow-hidden bg-agro-green text-white flex items-center justify-center text-sm font-extrabold ring-2 ring-agro-green/20 shrink-0">
              {profile.photoUrl ? (
                <img src={profile.photoUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <span>{profile.initiales}</span>
              )}
            </div>
            <div className="min-w-0">
              <SheetTitle className="text-base truncate">{displayName}</SheetTitle>
              <SheetDescription className="truncate">
                {profile.activite && !/^visiteur(\s+d[eé]mo)?$/i.test(profile.activite.trim())
                  ? profile.activite
                  : "Membre Nièta Agro"}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <nav className="flex-1 p-3 space-y-1">
          <Link
            to="/profil"
            search={{}}
            onClick={close}
            className="flex items-center gap-3 w-full p-3 rounded-2xl hover:bg-muted/60 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-agro-green/10 text-agro-green-dark flex items-center justify-center shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div className="min-w-0 text-left">
              <div className="text-sm font-bold text-foreground">Mon Profil</div>
              <div className="text-[11px] text-muted-foreground truncate">Identité et espace vendeur</div>
            </div>
          </Link>
          <Link
            to="/mes-annonces"
            onClick={close}
            className="flex items-center gap-3 w-full p-3 rounded-2xl hover:bg-muted/60 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-agro-green/10 text-agro-green-dark flex items-center justify-center shrink-0">
              <Package className="w-4 h-4" />
            </div>
            <div className="min-w-0 text-left">
              <div className="text-sm font-bold text-foreground">Mes Annonces</div>
              <div className="text-[11px] text-muted-foreground truncate">Gérer vos publications</div>
            </div>
          </Link>
          <Link
            to="/profil"
            search={{ tab: "parametres" }}
            onClick={close}
            className="flex items-center gap-3 w-full p-3 rounded-2xl hover:bg-muted/60 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-agro-green/10 text-agro-green-dark flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div className="min-w-0 text-left">
              <div className="text-sm font-bold text-foreground">Paramètres</div>
              <div className="text-[11px] text-muted-foreground truncate">Notifications et sécurité</div>
            </div>
          </Link>
        </nav>

        <div className="p-3 border-t border-border">
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex items-center gap-3 w-full p-3 rounded-2xl bg-destructive/5 border border-destructive/15 text-left"
          >
            <div className="w-10 h-10 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center shrink-0">
              <LogOut className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-destructive">Déconnexion</div>
              <div className="text-[11px] text-muted-foreground">Fermer la session</div>
            </div>
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
