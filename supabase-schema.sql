-- ============================================================================
-- RExchange Supabase SQL Schema & Idempotent Migration
-- Safe to run repeatedly on an existing database: never drops tables or data.
-- ============================================================================

-- Helper trigger function to maintain updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. PROFILES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  department TEXT DEFAULT '',
  year TEXT DEFAULT '',
  offers TEXT DEFAULT '',
  looking_for TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS department TEXT DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS year TEXT DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS offers TEXT DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS looking_for TEXT DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Automatically provision profile row when a new auth.users row is created
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, department, year, offers, looking_for)
  VALUES (
    new.id,
    new.email,
    COALESCE(NULLIF(new.raw_user_meta_data->>'full_name', ''), split_part(new.email, '@', 1)),
    COALESCE(new.raw_user_meta_data->>'avatar_url', 'https://api.dicebear.com/7.x/initials/svg?seed=' || new.id || '&backgroundColor=D97757'),
    COALESCE(new.raw_user_meta_data->>'department', ''),
    COALESCE(new.raw_user_meta_data->>'year', ''),
    COALESCE(new.raw_user_meta_data->>'offers', ''),
    COALESCE(new.raw_user_meta_data->>'looking_for', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 2. LISTINGS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_avatar TEXT,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  offer TEXT NOT NULL DEFAULT '',
  looking_for TEXT NOT NULL DEFAULT '',
  exchange_type TEXT NOT NULL DEFAULT 'Exchange'
    CHECK (exchange_type IN ('Exchange', 'Give Away', 'Skill Swap')),
  type TEXT NOT NULL DEFAULT 'item',
  description TEXT DEFAULT '',
  condition TEXT DEFAULT 'Good',
  tags TEXT[] DEFAULT ARRAY[]::TEXT[],
  image_url TEXT,
  location TEXT DEFAULT '',
  department TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Safely add any missing columns if upgrading from an older schema
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS offer TEXT NOT NULL DEFAULT '';
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS looking_for TEXT NOT NULL DEFAULT '';
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS exchange_type TEXT NOT NULL DEFAULT 'Exchange';
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS location TEXT DEFAULT '';
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS department TEXT DEFAULT '';
ALTER TABLE public.listings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now() NOT NULL;

CREATE INDEX IF NOT EXISTS idx_listings_user_id ON public.listings(user_id);
CREATE INDEX IF NOT EXISTS idx_listings_category ON public.listings(category);
CREATE INDEX IF NOT EXISTS idx_listings_created_at ON public.listings(created_at DESC);

DROP TRIGGER IF EXISTS trg_listings_updated_at ON public.listings;
CREATE TRIGGER trg_listings_updated_at
  BEFORE UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Listings are viewable by everyone" ON public.listings;
CREATE POLICY "Listings are viewable by everyone"
  ON public.listings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Authenticated users can create listings" ON public.listings;
DROP POLICY IF EXISTS "Users can create their own listings" ON public.listings;
CREATE POLICY "Users can create their own listings"
  ON public.listings FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own listings" ON public.listings;
CREATE POLICY "Users can update their own listings"
  ON public.listings FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own listings" ON public.listings;
CREATE POLICY "Users can delete their own listings"
  ON public.listings FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- 3. EXCHANGE REQUESTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.exchange_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  user_listing_id UUID REFERENCES public.listings(id) ON DELETE SET NULL,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL,
  sender_avatar TEXT,
  receiver_name TEXT NOT NULL,
  receiver_avatar TEXT,
  listing_title TEXT NOT NULL,
  listing_offer TEXT DEFAULT '',
  offered_item TEXT DEFAULT '',
  message TEXT DEFAULT '',
  meetup_location TEXT DEFAULT '',
  match_percentage INTEGER DEFAULT 0 CHECK (match_percentage >= 0 AND match_percentage <= 100),
  match_reason TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (status IN ('Pending', 'Accepted', 'Declined', 'Completed')),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT chk_no_self_exchange CHECK (sender_id <> receiver_id)
);

CREATE INDEX IF NOT EXISTS idx_exchange_requests_listing_id ON public.exchange_requests(listing_id);
CREATE INDEX IF NOT EXISTS idx_exchange_requests_sender_id ON public.exchange_requests(sender_id);
CREATE INDEX IF NOT EXISTS idx_exchange_requests_receiver_id ON public.exchange_requests(receiver_id);
CREATE INDEX IF NOT EXISTS idx_exchange_requests_status ON public.exchange_requests(status);
CREATE INDEX IF NOT EXISTS idx_exchange_requests_created_at ON public.exchange_requests(created_at DESC);

DROP TRIGGER IF EXISTS trg_exchange_requests_updated_at ON public.exchange_requests;
CREATE TRIGGER trg_exchange_requests_updated_at
  BEFORE UPDATE ON public.exchange_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.exchange_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view exchange requests" ON public.exchange_requests;
CREATE POLICY "Participants can view exchange requests"
  ON public.exchange_requests FOR SELECT
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "Users can create exchange requests as sender" ON public.exchange_requests;
CREATE POLICY "Users can create exchange requests as sender"
  ON public.exchange_requests FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = sender_id AND sender_id <> receiver_id);

DROP POLICY IF EXISTS "Participants can update exchange status" ON public.exchange_requests;
CREATE POLICY "Participants can update exchange status"
  ON public.exchange_requests FOR UPDATE
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id)
  WITH CHECK (auth.uid() = sender_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "Senders can cancel pending requests" ON public.exchange_requests;
CREATE POLICY "Senders can cancel pending requests"
  ON public.exchange_requests FOR DELETE
  USING (auth.uid() = sender_id AND status = 'Pending');
