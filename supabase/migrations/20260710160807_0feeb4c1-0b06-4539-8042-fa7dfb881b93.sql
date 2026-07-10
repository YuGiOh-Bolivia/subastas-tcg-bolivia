
-- profiles.full_name
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT;

-- user_hidden_transactions
CREATE TABLE IF NOT EXISTS public.user_hidden_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, transaction_id)
);
GRANT SELECT, INSERT, DELETE ON public.user_hidden_transactions TO authenticated;
GRANT ALL ON public.user_hidden_transactions TO service_role;
ALTER TABLE public.user_hidden_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS uht_manage_own ON public.user_hidden_transactions;
CREATE POLICY uht_manage_own ON public.user_hidden_transactions
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- bids INSERT
DROP POLICY IF EXISTS bids_insert_own ON public.bids;
CREATE POLICY bids_insert_own ON public.bids
  FOR INSERT TO authenticated
  WITH CHECK (bidder_id = auth.uid());

-- transactions INSERT/UPDATE
DROP POLICY IF EXISTS tx_insert_parties ON public.transactions;
CREATE POLICY tx_insert_parties ON public.transactions
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = seller_id OR auth.uid() = buyer_id);

DROP POLICY IF EXISTS tx_update_parties ON public.transactions;
CREATE POLICY tx_update_parties ON public.transactions
  FOR UPDATE TO authenticated
  USING (auth.uid() = seller_id OR auth.uid() = buyer_id OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (auth.uid() = seller_id OR auth.uid() = buyer_id OR public.has_role(auth.uid(),'admin'));

-- search_offers
DROP POLICY IF EXISTS so_insert_own ON public.search_offers;
CREATE POLICY so_insert_own ON public.search_offers
  FOR INSERT TO authenticated
  WITH CHECK (offerer_id = auth.uid());

DROP POLICY IF EXISTS so_update_own_or_admin ON public.search_offers;
CREATE POLICY so_update_own_or_admin ON public.search_offers
  FOR UPDATE TO authenticated
  USING (offerer_id = auth.uid() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (offerer_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS so_delete_own_or_admin ON public.search_offers;
CREATE POLICY so_delete_own_or_admin ON public.search_offers
  FOR DELETE TO authenticated
  USING (offerer_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

-- user_roles admin management
DROP POLICY IF EXISTS user_roles_admin_insert ON public.user_roles;
CREATE POLICY user_roles_admin_insert ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS user_roles_admin_update ON public.user_roles;
CREATE POLICY user_roles_admin_update ON public.user_roles
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS user_roles_admin_delete ON public.user_roles;
CREATE POLICY user_roles_admin_delete ON public.user_roles
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS user_roles_admin_select ON public.user_roles;
CREATE POLICY user_roles_admin_select ON public.user_roles
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'supervisor'));

-- profiles: admin/supervisor read all; admin can update all
DROP POLICY IF EXISTS profiles_select_admin_mod ON public.profiles;
CREATE POLICY profiles_select_admin_mod ON public.profiles
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'supervisor'));

DROP POLICY IF EXISTS profiles_update_admin ON public.profiles;
CREATE POLICY profiles_update_admin ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- Function EXECUTE hardening
REVOKE ALL ON FUNCTION public.close_expired() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.close_expired() TO service_role;

REVOKE ALL ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.place_bid(uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_bid(uuid, numeric) TO authenticated;

REVOKE ALL ON FUNCTION public.place_offer(uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_offer(uuid, numeric) TO authenticated;

REVOKE ALL ON FUNCTION public.close_auction_if_expired(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_auction_if_expired(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.close_request_if_expired(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_request_if_expired(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.get_contact_for_transaction(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_contact_for_transaction(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
