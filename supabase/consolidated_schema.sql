-- Consolidated schema for subastas-tcg-bolivia
-- Generated from all migrations in supabase/migrations/ through 20260715194823.
-- Requires a Supabase project with the managed auth and storage schemas.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

BEGIN;

-- -----------------------------------------------------------------------------
-- Types
-- -----------------------------------------------------------------------------

CREATE TYPE public.app_role AS ENUM ('admin', 'user', 'supervisor');
CREATE TYPE public.bo_city AS ENUM (
  'La Paz', 'Cochabamba', 'Santa Cruz', 'Tarija', 'Oruro', 'Sucre',
  'Beni', 'Pando', 'Potosí', 'El Alto', 'Quillacollo'
);
CREATE TYPE public.auction_status AS ENUM ('active', 'ended', 'cancelled');

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT,
  full_name TEXT,
  whatsapp TEXT,
  city public.bo_city,
  rating_avg NUMERIC(3,2) NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  banned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE TABLE public.auctions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  images TEXT[] NOT NULL DEFAULT '{}',
  image_paths TEXT[] NOT NULL DEFAULT '{}',
  images_purged BOOLEAN NOT NULL DEFAULT false,
  city public.bo_city NOT NULL,
  delivery_in_person BOOLEAN NOT NULL DEFAULT true,
  delivery_shipping BOOLEAN NOT NULL DEFAULT false,
  starting_price NUMERIC(10,2) NOT NULL,
  current_price NUMERIC(10,2) NOT NULL,
  current_bidder_id UUID REFERENCES auth.users(id),
  bid_count INTEGER NOT NULL DEFAULT 0,
  bid_increment INTEGER NOT NULL DEFAULT 5,
  ends_at TIMESTAMPTZ NOT NULL,
  anti_sniper BOOLEAN NOT NULL DEFAULT true,
  tiered BOOLEAN NOT NULL DEFAULT false,
  paused BOOLEAN NOT NULL DEFAULT false,
  status public.auction_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT auctions_bid_increment_check CHECK (bid_increment IN (1, 2, 5))
);

CREATE TABLE public.bids (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auction_id UUID NOT NULL REFERENCES public.auctions(id) ON DELETE CASCADE,
  bidder_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.search_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  city public.bo_city NOT NULL,
  delivery_in_person BOOLEAN NOT NULL DEFAULT true,
  delivery_shipping BOOLEAN NOT NULL DEFAULT false,
  max_price NUMERIC(10,2) NOT NULL,
  lowest_offer NUMERIC(10,2),
  lowest_offer_user_id UUID REFERENCES auth.users(id),
  offer_count INTEGER NOT NULL DEFAULT 0,
  ends_at TIMESTAMPTZ NOT NULL,
  anti_sniper BOOLEAN NOT NULL DEFAULT true,
  status public.auction_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT search_requests_max_price_integer CHECK (max_price = floor(max_price))
);

CREATE TABLE public.search_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.search_requests(id) ON DELETE CASCADE,
  offerer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auction_id UUID REFERENCES public.auctions(id) ON DELETE SET NULL,
  request_id UUID REFERENCES public.search_requests(id) ON DELETE SET NULL,
  seller_id UUID NOT NULL REFERENCES auth.users(id),
  buyer_id UUID NOT NULL REFERENCES auth.users(id),
  card_name TEXT NOT NULL,
  final_price NUMERIC(10,2) NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'pending',
  delivered_at TIMESTAMPTZ,
  delivered_by UUID
);

CREATE TABLE public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reported_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  auction_id UUID REFERENCES public.auctions(id) ON DELETE SET NULL,
  topic TEXT NOT NULL DEFAULT 'other',
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.user_hidden_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, transaction_id)
);

-- -----------------------------------------------------------------------------
-- Indexes
-- -----------------------------------------------------------------------------

CREATE INDEX auctions_status_ends_at_idx ON public.auctions(status, ends_at);
CREATE INDEX auctions_city_idx ON public.auctions(city);
CREATE INDEX bids_auction_created_idx ON public.bids(auction_id, created_at DESC);
CREATE INDEX search_requests_status_idx ON public.search_requests(status, ends_at);
CREATE INDEX search_offers_req_idx ON public.search_offers(request_id, amount ASC);

-- -----------------------------------------------------------------------------
-- Functions and triggers
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;
  IF LOWER(NEW.email) = 'yugiohbo@hotmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TRIGGER profiles_touch
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.place_bid(_auction_id UUID, _amount NUMERIC)
RETURNS public.auctions
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  a public.auctions;
  p public.profiles;
  min_next NUMERIC;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  SELECT * INTO p FROM public.profiles WHERE id = auth.uid();
  IF p.whatsapp IS NULL OR p.city IS NULL THEN RAISE EXCEPTION 'profile_incomplete'; END IF;
  IF p.banned THEN RAISE EXCEPTION 'banned'; END IF;
  IF _amount <> floor(_amount) OR _amount <= 0 THEN RAISE EXCEPTION 'must_be_integer'; END IF;

  SELECT * INTO a FROM public.auctions WHERE id = _auction_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF a.status <> 'active' OR a.ends_at <= now() THEN RAISE EXCEPTION 'auction_closed'; END IF;
  IF a.paused THEN RAISE EXCEPTION 'auction_paused'; END IF;
  IF a.seller_id = auth.uid() THEN RAISE EXCEPTION 'self_bid'; END IF;

  min_next := floor(a.current_price) + a.bid_increment;
  IF _amount < min_next THEN RAISE EXCEPTION 'bid_too_low'; END IF;
  IF (_amount - floor(a.current_price))::numeric % a.bid_increment <> 0 THEN
    RAISE EXCEPTION 'bad_increment';
  END IF;

  INSERT INTO public.bids (auction_id, bidder_id, amount)
  VALUES (_auction_id, auth.uid(), _amount);

  UPDATE public.auctions SET
    current_price = _amount,
    current_bidder_id = auth.uid(),
    bid_count = bid_count + 1,
    ends_at = CASE
      WHEN anti_sniper AND ends_at - now() < INTERVAL '5 minutes'
      THEN now() + INTERVAL '10 minutes'
      ELSE ends_at
    END
  WHERE id = _auction_id
  RETURNING * INTO a;
  RETURN a;
END;
$function$;

CREATE OR REPLACE FUNCTION public.place_offer(_request_id UUID, _amount NUMERIC)
RETURNS public.search_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  r public.search_requests;
  p public.profiles;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  SELECT * INTO p FROM public.profiles WHERE id = auth.uid();
  IF p.whatsapp IS NULL OR p.city IS NULL THEN RAISE EXCEPTION 'profile_incomplete'; END IF;
  IF p.banned THEN RAISE EXCEPTION 'banned'; END IF;
  IF _amount <> floor(_amount) OR _amount <= 0 THEN RAISE EXCEPTION 'must_be_integer'; END IF;

  SELECT * INTO r FROM public.search_requests WHERE id = _request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF r.status <> 'active' OR r.ends_at <= now() THEN RAISE EXCEPTION 'request_closed'; END IF;
  IF r.requester_id = auth.uid() THEN RAISE EXCEPTION 'self_offer'; END IF;
  IF _amount > r.max_price THEN RAISE EXCEPTION 'above_max'; END IF;
  IF r.lowest_offer IS NOT NULL AND _amount >= r.lowest_offer THEN RAISE EXCEPTION 'not_lower'; END IF;

  INSERT INTO public.search_offers (request_id, offerer_id, amount)
  VALUES (_request_id, auth.uid(), _amount);

  UPDATE public.search_requests SET
    lowest_offer = _amount,
    lowest_offer_user_id = auth.uid(),
    offer_count = offer_count + 1,
    ends_at = CASE
      WHEN anti_sniper AND ends_at - now() < INTERVAL '5 minutes'
      THEN now() + INTERVAL '10 minutes'
      ELSE ends_at
    END
  WHERE id = _request_id
  RETURNING * INTO r;
  RETURN r;
END;
$function$;

CREATE OR REPLACE FUNCTION public.close_expired()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  a public.auctions;
  r public.search_requests;
  n INTEGER := 0;
BEGIN
  FOR a IN SELECT * FROM public.auctions
    WHERE status = 'active' AND ends_at <= now() FOR UPDATE LOOP
    UPDATE public.auctions SET status = 'ended' WHERE id = a.id;
    IF a.current_bidder_id IS NOT NULL THEN
      INSERT INTO public.transactions (auction_id, seller_id, buyer_id, card_name, final_price)
      VALUES (a.id, a.seller_id, a.current_bidder_id, a.card_name, a.current_price);
    END IF;
    n := n + 1;
  END LOOP;

  FOR r IN SELECT * FROM public.search_requests
    WHERE status = 'active' AND ends_at <= now() FOR UPDATE LOOP
    UPDATE public.search_requests SET status = 'ended' WHERE id = r.id;
    IF r.lowest_offer_user_id IS NOT NULL THEN
      INSERT INTO public.transactions (request_id, seller_id, buyer_id, card_name, final_price)
      VALUES (r.id, r.lowest_offer_user_id, r.requester_id, r.card_name, r.lowest_offer);
    END IF;
    n := n + 1;
  END LOOP;
  RETURN n;
END;
$$;

CREATE OR REPLACE FUNCTION public.close_auction_if_expired(_id UUID)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE a public.auctions;
BEGIN
  SELECT * INTO a FROM public.auctions WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF a.status = 'active' AND a.ends_at <= now() THEN
    UPDATE public.auctions SET status = 'ended' WHERE id = a.id;
    IF a.current_bidder_id IS NOT NULL THEN
      INSERT INTO public.transactions (auction_id, seller_id, buyer_id, card_name, final_price)
      VALUES (a.id, a.seller_id, a.current_bidder_id, a.card_name, a.current_price)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.close_request_if_expired(_id UUID)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE r public.search_requests;
BEGIN
  SELECT * INTO r FROM public.search_requests WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF r.status = 'active' AND r.ends_at <= now() THEN
    UPDATE public.search_requests SET status = 'ended' WHERE id = r.id;
    IF r.lowest_offer_user_id IS NOT NULL THEN
      INSERT INTO public.transactions (request_id, seller_id, buyer_id, card_name, final_price)
      VALUES (r.id, r.lowest_offer_user_id, r.requester_id, r.card_name, r.lowest_offer)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_contact_for_transaction(_tx_id UUID)
RETURNS TABLE(counterpart_id UUID, counterpart_username TEXT, counterpart_whatsapp TEXT, is_seller BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  t public.transactions;
  other_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  SELECT * INTO t FROM public.transactions WHERE id = _tx_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF auth.uid() = t.seller_id THEN other_id := t.buyer_id;
  ELSIF auth.uid() = t.buyer_id THEN other_id := t.seller_id;
  ELSE RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
    SELECT p.id, p.username, p.whatsapp, (auth.uid() = t.buyer_id)
    FROM public.profiles p WHERE p.id = other_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_bids(_auction_id UUID)
RETURNS TABLE(
  id UUID, amount NUMERIC, created_at TIMESTAMPTZ, bidder_id UUID,
  bidder_username TEXT, bidder_full_name TEXT, bidder_whatsapp TEXT, bidder_email TEXT
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'supervisor')) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
    SELECT b.id, b.amount, b.created_at, b.bidder_id,
           p.username, p.full_name, p.whatsapp, u.email::text
    FROM public.bids b
    LEFT JOIN public.profiles p ON p.id = b.bidder_id
    LEFT JOIN auth.users u ON u.id = b.bidder_id
    WHERE b.auction_id = _auction_id
    ORDER BY b.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_purge_auction_images(_auction_id UUID)
RETURNS TABLE(path TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE paths TEXT[];
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT image_paths INTO paths FROM public.auctions WHERE id = _auction_id;
  UPDATE public.auctions
  SET images_purged = true, images = '{}', image_paths = '{}', image_url = NULL
  WHERE id = _auction_id;
  RETURN QUERY SELECT unnest(COALESCE(paths, ARRAY[]::TEXT[]));
END;
$$;

CREATE OR REPLACE FUNCTION public.get_transaction_details(_tx_id UUID)
RETURNS TABLE(
  counterpart_id UUID, counterpart_username TEXT, counterpart_full_name TEXT,
  counterpart_whatsapp TEXT, is_seller BOOLEAN
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  t public.transactions;
  other_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  SELECT * INTO t FROM public.transactions WHERE id = _tx_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF auth.uid() = t.seller_id THEN other_id := t.buyer_id;
  ELSIF auth.uid() = t.buyer_id THEN other_id := t.seller_id;
  ELSE RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
    SELECT p.id, p.username, p.full_name, p.whatsapp, (auth.uid() = t.seller_id)
    FROM public.profiles p WHERE p.id = other_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_reports()
RETURNS TABLE(
  id UUID, reporter_id UUID, reporter_username TEXT, reporter_full_name TEXT,
  reporter_city TEXT, reporter_whatsapp TEXT, reporter_email TEXT,
  reported_user_id UUID, auction_id UUID, transaction_id UUID,
  topic TEXT, reason TEXT, status TEXT, created_at TIMESTAMPTZ
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'supervisor')) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
    SELECT r.id, r.reporter_id, p.username, p.full_name, p.city::text, p.whatsapp,
           u.email::text, r.reported_user_id, r.auction_id, r.transaction_id,
           r.topic, r.reason, r.status, r.created_at
    FROM public.reports r
    LEFT JOIN public.profiles p ON p.id = r.reporter_id
    LEFT JOIN auth.users u ON u.id = r.reporter_id
    ORDER BY r.created_at DESC
    LIMIT 500;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_users(_search TEXT DEFAULT NULL)
RETURNS TABLE(
  id UUID, username TEXT, full_name TEXT, email TEXT, whatsapp TEXT, city TEXT,
  banned BOOLEAN, rating_avg NUMERIC, rating_count INT, roles TEXT[]
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'supervisor')) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
    SELECT p.id, p.username, p.full_name, u.email::text, p.whatsapp, p.city::text,
           p.banned, p.rating_avg, p.rating_count,
           COALESCE(ARRAY_AGG(ur.role::text) FILTER (WHERE ur.role IS NOT NULL), ARRAY[]::text[])
    FROM public.profiles p
    LEFT JOIN auth.users u ON u.id = p.id
    LEFT JOIN public.user_roles ur ON ur.user_id = p.id
    WHERE (_search IS NULL OR _search='' OR p.username ILIKE '%'||_search||'%' OR u.email ILIKE '%'||_search||'%')
    GROUP BY p.id, u.email, p.created_at
    ORDER BY p.created_at DESC
    LIMIT 100;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_get_seller_contact(_auction_id UUID)
RETURNS TABLE(seller_id UUID, username TEXT, full_name TEXT, whatsapp TEXT, city TEXT, email TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
    SELECT a.seller_id, p.username, p.full_name, p.whatsapp, p.city::text, u.email::text
    FROM public.auctions a
    LEFT JOIN public.profiles p ON p.id = a.seller_id
    LEFT JOIN auth.users u ON u.id = a.seller_id
    WHERE a.id = _auction_id;
END;
$$;

-- -----------------------------------------------------------------------------
-- Grants and RLS
-- -----------------------------------------------------------------------------

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_select_own ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_insert_own ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_select_admin_mod ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'supervisor'));
CREATE POLICY profiles_update_admin ON public.profiles FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_roles_select_own ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY user_roles_admin_select ON public.user_roles FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'supervisor'));
CREATE POLICY user_roles_admin_insert ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY user_roles_admin_update ON public.user_roles FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY user_roles_admin_delete ON public.user_roles FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

GRANT SELECT ON public.auctions TO anon, authenticated;
GRANT SELECT (id, card_name, image_url, city, current_price, starting_price, ends_at, status, bid_count, delivery_in_person, delivery_shipping, description, anti_sniper, created_at) ON public.auctions TO anon;
GRANT INSERT, UPDATE ON public.auctions TO authenticated;
GRANT ALL ON public.auctions TO service_role;
ALTER TABLE public.auctions ENABLE ROW LEVEL SECURITY;
CREATE POLICY auctions_select_all ON public.auctions FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY auctions_insert_own ON public.auctions FOR INSERT TO authenticated WITH CHECK (auth.uid() = seller_id AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.whatsapp IS NOT NULL AND p.city IS NOT NULL AND NOT p.banned));
CREATE POLICY auctions_update_own ON public.auctions FOR UPDATE TO authenticated USING (auth.uid() = seller_id) WITH CHECK (auth.uid() = seller_id);
CREATE POLICY auctions_delete_own ON public.auctions FOR DELETE TO authenticated USING (auth.uid() = seller_id AND status = 'active' AND bid_count = 0);
CREATE POLICY auctions_admin_update ON public.auctions FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY auctions_admin_delete ON public.auctions FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

GRANT SELECT ON public.bids TO authenticated;
GRANT ALL ON public.bids TO service_role;
ALTER TABLE public.bids ENABLE ROW LEVEL SECURITY;
CREATE POLICY bids_select_seller_or_own ON public.bids FOR SELECT TO authenticated USING (bidder_id = auth.uid() OR EXISTS (SELECT 1 FROM public.auctions a WHERE a.id = auction_id AND a.seller_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY bids_insert_own ON public.bids FOR INSERT TO authenticated WITH CHECK (bidder_id = auth.uid());

GRANT SELECT ON public.search_requests TO anon, authenticated;
GRANT SELECT (id, card_name, image_url, city, max_price, lowest_offer, ends_at, status, offer_count, delivery_in_person, delivery_shipping, description, anti_sniper, created_at) ON public.search_requests TO anon;
GRANT INSERT, UPDATE ON public.search_requests TO authenticated;
GRANT ALL ON public.search_requests TO service_role;
ALTER TABLE public.search_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY sr_select_all ON public.search_requests FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY sr_insert_own ON public.search_requests FOR INSERT TO authenticated WITH CHECK (auth.uid() = requester_id AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.whatsapp IS NOT NULL AND p.city IS NOT NULL AND NOT p.banned));
CREATE POLICY sr_update_own ON public.search_requests FOR UPDATE TO authenticated USING (auth.uid() = requester_id) WITH CHECK (auth.uid() = requester_id);
CREATE POLICY sr_delete_own ON public.search_requests FOR DELETE TO authenticated USING (auth.uid() = requester_id AND status = 'active' AND offer_count = 0);

GRANT SELECT ON public.search_offers TO authenticated;
GRANT ALL ON public.search_offers TO service_role;
ALTER TABLE public.search_offers ENABLE ROW LEVEL SECURITY;
CREATE POLICY so_select_owner_or_own ON public.search_offers FOR SELECT TO authenticated USING (offerer_id = auth.uid() OR EXISTS (SELECT 1 FROM public.search_requests r WHERE r.id = request_id AND r.requester_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY so_insert_own ON public.search_offers FOR INSERT TO authenticated WITH CHECK (offerer_id = auth.uid());
CREATE POLICY so_update_own_or_admin ON public.search_offers FOR UPDATE TO authenticated USING (offerer_id = auth.uid() OR public.has_role(auth.uid(),'admin')) WITH CHECK (offerer_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY so_delete_own_or_admin ON public.search_offers FOR DELETE TO authenticated USING (offerer_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

GRANT SELECT ON public.transactions TO authenticated;
GRANT ALL ON public.transactions TO service_role;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY tx_select_parties_or_admin ON public.transactions FOR SELECT TO authenticated USING (seller_id = auth.uid() OR buyer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY tx_insert_parties ON public.transactions FOR INSERT TO authenticated WITH CHECK (auth.uid() = seller_id OR auth.uid() = buyer_id);
CREATE POLICY tx_update_parties ON public.transactions FOR UPDATE TO authenticated USING (auth.uid() = seller_id OR auth.uid() = buyer_id OR public.has_role(auth.uid(),'admin')) WITH CHECK (auth.uid() = seller_id OR auth.uid() = buyer_id OR public.has_role(auth.uid(),'admin'));

GRANT SELECT, INSERT ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY reports_insert_own ON public.reports FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_id);
CREATE POLICY reports_select_admin_or_own ON public.reports FOR SELECT TO authenticated USING (auth.uid() = reporter_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY reports_update_admin ON public.reports FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

GRANT SELECT, INSERT, DELETE ON public.user_hidden_transactions TO authenticated;
GRANT ALL ON public.user_hidden_transactions TO service_role;
ALTER TABLE public.user_hidden_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY uht_manage_own ON public.user_hidden_transactions FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Storage policies for the existing Supabase Storage bucket.
CREATE POLICY card_images_public_read ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'card-images');
CREATE POLICY card_images_auth_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'card-images' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY card_images_auth_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'card-images' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY card_images_admin_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'card-images' AND public.has_role(auth.uid(), 'admin'));

-- Function privileges. Functions not listed here retain PostgreSQL's default PUBLIC EXECUTE,
-- matching the final state of the migrations.
REVOKE EXECUTE ON FUNCTION public.close_expired() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.close_expired() TO service_role;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.place_bid(UUID, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_bid(UUID, NUMERIC) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.place_offer(UUID, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_offer(UUID, NUMERIC) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.close_auction_if_expired(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_auction_if_expired(UUID) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.close_request_if_expired(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_request_if_expired(UUID) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_contact_for_transaction(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_contact_for_transaction(UUID) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_list_reports() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_reports() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_list_users(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users(TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_get_seller_contact(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_seller_contact(UUID) TO authenticated;

COMMIT;
