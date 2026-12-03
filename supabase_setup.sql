-- =============================================================================
-- Nièta Agro — Script de configuration Supabase (partie 1/3)
-- Projet: bqvcdesuvloburyzezxx
-- À exécuter dans l'éditeur SQL de Supabase
-- =============================================================================

-- 1. ENUMS
CREATE TYPE age_type AS ENUM ('jeune', 'adulte');
CREATE TYPE annonce_status AS ENUM ('active', 'vendu', 'masque', 'reserve');
CREATE TYPE app_role AS ENUM ('admin', 'moderator', 'user', 'cooperative');
CREATE TYPE message_type AS ENUM ('text', 'audio', 'offer', 'availability', 'system');
CREATE TYPE sexe_type AS ENUM ('male', 'femelle', 'couple');

-- 2. TABLES (partie A)
CREATE TABLE IF NOT EXISTS public.annonces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendeur_id uuid NOT NULL REFERENCES auth.users(id),
  titre text NOT NULL,
  categorie text NOT NULL,
  prix numeric NOT NULL,
  negociable boolean DEFAULT false,
  urgent boolean DEFAULT false,
  top boolean DEFAULT false,
  top_until timestamptz,
  region text NOT NULL,
  ville text NOT NULL,
  quantite text,
  description text,
  description_vocale_url text,
  photos text[] DEFAULT '{}',
  status annonce_status DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  expire_at timestamptz,
  client_local_id text,
  cooperative_id uuid,
  race text,
  sexe sexe_type,
  age age_type,
  trajet_from text,
  trajet_to text,
  capacite_tonnes numeric
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id),
  nom text NOT NULL,
  prenom text,
  telephone text,
  whatsapp text,
  region text,
  ville text,
  ville_exacte text,
  activite text,
  statut text DEFAULT 'actif',
  statut_at timestamptz,
  statut_motif text,
  verified boolean DEFAULT false,
  verified_at timestamptz,
  verified_phone text,
  is_pro boolean DEFAULT false,
  age integer,
  cover_url text,
  photo_url text,
  notif_annonces boolean DEFAULT true,
  notif_messages boolean DEFAULT true,
  notif_offers boolean DEFAULT true,
  kyc_doc_path text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.market_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  produit text NOT NULL,
  prix numeric NOT NULL,
  region text NOT NULL,
  evolution numeric DEFAULT 0,
  date text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 2. TABLES (partie B)
CREATE TABLE IF NOT EXISTS public.cooperatives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  responsable_id uuid NOT NULL REFERENCES auth.users(id),
  region text,
  ville text,
  zone_geographique text,
  statut_verification text DEFAULT 'en_attente',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.cooperative_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cooperative_id uuid NOT NULL REFERENCES public.cooperatives(id),
  member_id uuid NOT NULL REFERENCES auth.users(id),
  statut text DEFAULT 'actif',
  date_adhesion timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cooperative_id uuid NOT NULL REFERENCES public.cooperatives(id),
  nom text NOT NULL,
  produit text NOT NULL,
  quantite_totale_tonnes numeric NOT NULL,
  statut text DEFAULT 'actif',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lot_contributors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id uuid NOT NULL REFERENCES public.lots(id),
  producteur_id uuid NOT NULL REFERENCES auth.users(id),
  volume_tonnes numeric NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.stocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cooperative_id uuid NOT NULL REFERENCES public.cooperatives(id),
  lot_id uuid REFERENCES public.lots(id),
  produit text NOT NULL,
  quantite numeric NOT NULL,
  unite text NOT NULL,
  point_collecte text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.commandes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  annonce_id uuid REFERENCES public.annonces(id),
  buyer_id uuid NOT NULL REFERENCES auth.users(id),
  cooperative_id uuid REFERENCES public.cooperatives(id),
  montant_total_fcfa numeric NOT NULL,
  platform_commission_fcfa numeric DEFAULT 0,
  statut text DEFAULT 'en_attente',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.commande_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commande_id uuid NOT NULL REFERENCES public.commandes(id),
  annonce_id uuid REFERENCES public.annonces(id),
  lot_id uuid REFERENCES public.lots(id),
  quantite integer NOT NULL,
  prix_unitaire_fcfa numeric NOT NULL
);

CREATE TABLE IF NOT EXISTS public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  annonce_id uuid REFERENCES public.annonces(id),
  order_id uuid REFERENCES public.commandes(id),
  provider text NOT NULL,
  provider_ref text,
  amount_xof numeric NOT NULL,
  offer_type text,
  status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  annonce_id uuid NOT NULL REFERENCES public.annonces(id),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  annonce_id uuid REFERENCES public.annonces(id),
  sender_id uuid NOT NULL REFERENCES auth.users(id),
  recipient_id uuid NOT NULL REFERENCES auth.users(id),
  contenu text NOT NULL,
  type message_type DEFAULT 'text',
  audio_url text,
  offer_amount numeric,
  lu boolean DEFAULT false,
  lu_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  annonce_id uuid REFERENCES public.annonces(id),
  titre text NOT NULL,
  corps text,
  lien text,
  type text DEFAULT 'info',
  lu boolean DEFAULT false,
  sender_id uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  description text,
  region text,
  storage_path text NOT NULL,
  thumbnail_path text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  role app_role NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id uuid NOT NULL REFERENCES auth.users(id),
  blocked_id uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users(id),
  reported_id uuid NOT NULL REFERENCES auth.users(id),
  motif text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.listing_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users(id),
  annonce_id uuid NOT NULL REFERENCES public.annonces(id),
  motif text NOT NULL,
  status text DEFAULT 'open',
  created_at timestamptz DEFAULT now()
);

-- 3. VUES
CREATE OR REPLACE VIEW public.profiles_public AS
  SELECT id, nom, photo_url, region, ville
  FROM public.profiles;

-- 4. INDEX
CREATE INDEX IF NOT EXISTS idx_annonces_vendeur_id ON public.annonces(vendeur_id);
CREATE INDEX IF NOT EXISTS idx_annonces_status ON public.annonces(status);
CREATE INDEX IF NOT EXISTS idx_annonces_region ON public.annonces(region);
CREATE INDEX IF NOT EXISTS idx_annonces_created_at ON public.annonces(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_annonces_top ON public.annonces(top, top_until);
CREATE INDEX IF NOT EXISTS idx_market_prices_slug ON public.market_prices(slug);
CREATE INDEX IF NOT EXISTS idx_profiles_id ON public.profiles(id);
CREATE INDEX IF NOT EXISTS idx_cooperatives_responsable ON public.cooperatives(responsable_id);
CREATE INDEX IF NOT EXISTS idx_messages_annonce_id ON public.messages(annonce_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_recipient ON public.messages(sender_id, recipient_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_favorites_user_id ON public.favorites(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_roles_user_id_key ON public.user_roles(user_id);

-- 5. RLS
ALTER TABLE public.annonces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cooperatives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cooperative_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lot_contributors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commandes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commande_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY IF NOT EXISTS annonces_select_public ON public.annonces FOR SELECT USING (true);
CREATE POLICY IF NOT EXISTS annonces_insert_owner ON public.annonces FOR INSERT WITH CHECK (auth.uid() = vendeur_id);
CREATE POLICY IF NOT EXISTS annonces_update_owner ON public.annonces FOR UPDATE USING (auth.uid() = vendeur_id);
CREATE POLICY IF NOT EXISTS annonces_delete_owner ON public.annonces FOR DELETE USING (auth.uid() = vendeur_id);

CREATE POLICY IF NOT EXISTS profiles_select_public ON public.profiles FOR SELECT USING (true);
CREATE POLICY IF NOT EXISTS profiles_insert_owner ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY IF NOT EXISTS profiles_update_owner ON public.profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY IF NOT EXISTS market_prices_select_public ON public.market_prices FOR SELECT USING (true);

CREATE POLICY IF NOT EXISTS messages_select_participant ON public.messages FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = recipient_id);
CREATE POLICY IF NOT EXISTS messages_insert_sender ON public.messages FOR INSERT WITH CHECK (auth.uid() = sender_id);

CREATE POLICY IF NOT EXISTS notifications_select_owner ON public.notifications FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY IF NOT EXISTS favorites_select_owner ON public.favorites FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY IF NOT EXISTS favorites_insert_owner ON public.favorites FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY IF NOT EXISTS favorites_delete_owner ON public.favorites FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY IF NOT EXISTS commandes_select_parties ON public.commandes FOR SELECT USING (auth.uid() = buyer_id OR auth.uid() IN (SELECT responsable_id FROM cooperatives WHERE id = cooperative_id));

CREATE POLICY IF NOT EXISTS cooperatives_select_public ON public.cooperatives FOR SELECT USING (true);
CREATE POLICY IF NOT EXISTS cooperatives_insert_owner ON public.cooperatives FOR INSERT WITH CHECK (auth.uid() = responsable_id);

CREATE POLICY IF NOT EXISTS user_roles_select_public ON public.user_roles FOR SELECT USING (true);

-- 6. FONCTIONS RPC (partie A)
CREATE OR REPLACE FUNCTION public.expire_top_annonces()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE public.annonces
  SET top = false
  WHERE top = true
    AND top_until IS NOT NULL
    AND top_until < now();
END;
$$;

CREATE OR REPLACE FUNCTION public.my_admin_role()
RETURNS app_role
LANGUAGE plpgsql
AS $$
DECLARE
  v_role app_role;
BEGIN
  SELECT role INTO v_role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
  RETURN COALESCE(v_role, 'user'::app_role);
END;
$$;

CREATE OR REPLACE FUNCTION public.my_plan_status()
RETURNS jsonb
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN jsonb_build_object(
    'is_pro', (SELECT is_pro FROM public.profiles WHERE id = auth.uid()),
    'role', (SELECT public.my_admin_role())
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.set_my_pro(p_enabled boolean)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE public.profiles SET is_pro = p_enabled WHERE id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_boost_urgent(p_annonce_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE public.annonces SET urgent = true WHERE id = p_annonce_id AND vendeur_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_boost_top(p_annonce_id uuid, p_days integer)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE public.annonces
  SET top = true, top_until = now() + (p_days || ' days')::interval
  WHERE id = p_annonce_id AND vendeur_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.has_role(_role app_role, _user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
END;
$$;

-- 6. FONCTIONS RPC (partie B)
CREATE OR REPLACE FUNCTION public.add_cooperative_member(p_cooperative_id uuid, p_member_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.cooperative_members (cooperative_id, member_id)
  VALUES (p_cooperative_id, p_member_id) ON CONFLICT DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_commande(
  p_cooperative_id uuid, p_annonce_id uuid, p_montant_total_fcfa numeric, p_items jsonb
)
RETURNS TABLE (
  annonce_id uuid, buyer_id uuid, cooperative_id uuid, created_at timestamptz,
  id uuid, montant_total_fcfa numeric, platform_commission_fcfa numeric, statut text, updated_at timestamptz
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  INSERT INTO public.commandes (annonce_id, buyer_id, cooperative_id, montant_total_fcfa, platform_commission_fcfa, statut)
  VALUES (p_annonce_id, auth.uid(), p_cooperative_id, p_montant_total_fcfa, 0, 'en_attente')
  RETURNING annonce_id, buyer_id, cooperative_id, created_at, id, montant_total_fcfa, platform_commission_fcfa, statut, updated_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_cooperative(
  p_nom text, p_region text, p_ville text, p_zone_geographique text
)
RETURNS TABLE (
  created_at timestamptz, id uuid, nom text, region text, responsable_id uuid,
  statut_verification text, updated_at timestamptz, ville text, zone_geographique text
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  INSERT INTO public.cooperatives (nom, responsable_id, region, ville, zone_geographique)
  VALUES (p_nom, auth.uid(), p_region, p_ville, p_zone_geographique)
  RETURNING created_at, id, nom, region, responsable_id, statut_verification, updated_at, ville, zone_geographique;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_lot(
  p_cooperative_id uuid, p_nom text, p_produit text, p_contributions jsonb
)
RETURNS TABLE (
  cooperative_id uuid, created_at timestamptz, id uuid, nom text, produit text,
  quantite_totale_tonnes numeric, statut text, updated_at timestamptz
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  INSERT INTO public.lots (cooperative_id, nom, produit, quantite_totale_tonnes)
  VALUES (p_cooperative_id, p_nom, p_produit, (p_contributions->>'quantite_totale_tonnes')::numeric)
  RETURNING cooperative_id, created_at, id, nom, produit, quantite_totale_tonnes, statut, updated_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_cooperative_member(_user_id uuid, _cooperative_id uuid)
RETURNS boolean
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM public.cooperative_members WHERE member_id = _user_id AND cooperative_id = _cooperative_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.is_cooperative_responsable(_user_id uuid, _cooperative_id uuid)
RETURNS boolean
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM public.cooperatives WHERE responsable_id = _user_id AND id = _cooperative_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin', 'moderator'));
END;
$$;

CREATE OR REPLACE FUNCTION public.my_cooperative()
RETURNS TABLE (
  id uuid, nom text, region text, ville text, zone_geographique text,
  responsable_id uuid, statut_verification text, created_at timestamptz, updated_at timestamptz
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT c.id, c.nom, c.region, c.ville, c.zone_geographique, c.responsable_id, c.statut_verification, c.created_at, c.updated_at
  FROM public.cooperatives c WHERE c.responsable_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.prune_expired_annonces()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  DELETE FROM public.annonces WHERE status IN ('vendu', 'masque') AND updated_at < now() - interval '30 days';
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_cooperative_member(p_cooperative_id uuid, p_member_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  DELETE FROM public.cooperative_members WHERE cooperative_id = p_cooperative_id AND member_id = p_member_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_my_profile_media(p_kind text, p_path text)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  IF p_kind = 'cover' THEN
    UPDATE public.profiles SET cover_url = p_path WHERE id = auth.uid();
  ELSIF p_kind = 'photo' THEN
    UPDATE public.profiles SET photo_url = p_path WHERE id = auth.uid();
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(_user_id uuid, _role app_role)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, _role)
  ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;
END;
$$;

-- Checklist après exécution :
-- [ ] Toutes les tables créées sans erreur
-- [ ] RLS activé sur toutes les tables
-- [ ] Politiques RLS créées
-- [ ] Fonctions RPC créées
-- [ ] Supabase Dashboard > Authentication > URL Configuration :
--     - Site URL: https://nieta-agro.vercel.app
--     - Redirect URLs: https://nieta-agro.vercel.app/auth/callback