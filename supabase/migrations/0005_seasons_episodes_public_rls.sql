-- =============================================================================
-- SomStream Migration 0005: Public Read RLS for Seasons & Published Episodes
-- Fixes direct Supabase REST reads for mobile clients querying series -> seasons -> episodes.
-- =============================================================================

ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episodes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS seasons_public_read ON public.seasons;
CREATE POLICY seasons_public_read
  ON public.seasons
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.series s
      WHERE s.id = seasons.series_id
        AND s.is_published = TRUE
    )
  );

DROP POLICY IF EXISTS episodes_public_read ON public.episodes;
CREATE POLICY episodes_public_read
  ON public.episodes
  FOR SELECT
  USING (
    is_published = TRUE
    AND EXISTS (
      SELECT 1
      FROM public.series s
      WHERE s.id = episodes.series_id
        AND s.is_published = TRUE
    )
  );
