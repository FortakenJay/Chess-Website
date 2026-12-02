-- purge_expired_games deletes across every player when the caller has no linked username.
-- That is meant for the nightly cron. But Supabase grants EXECUTE on new functions to anon by
-- default, so anyone on the internet could call it through the API, and so could a signed-in
-- user who had not linked a username yet. Close both.

REVOKE EXECUTE ON FUNCTION public.purge_expired_games(integer) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.purge_expired_games(retention_years integer DEFAULT 2)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cutoff date := (CURRENT_DATE - make_interval(years => retention_years))::date;
  scope text := public.linked_username();
  api_role text := (SELECT auth.role());
  drills integer := 0;
  flagged integer := 0;
  games_n integer := 0;
  periods integer := 0;
BEGIN
  IF retention_years IS NULL OR retention_years < 1 THEN
    RAISE EXCEPTION 'retention_years must be >= 1';
  END IF;

  -- A caller that came through the API purges only their own linked username.
  -- Only the cron job and the service role (no API user) purge every player.
  IF scope IS NULL AND api_role IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Link a Chess.com username first';
  END IF;

  DELETE FROM public.drill_attempts da
  USING public.flagged_positions fp
  WHERE da.position_id = fp.id
    AND fp.played_on < cutoff
    AND (scope IS NULL OR fp.username = scope);
  GET DIAGNOSTICS drills = ROW_COUNT;

  DELETE FROM public.flagged_positions fp
  WHERE fp.played_on < cutoff
    AND (scope IS NULL OR fp.username = scope);
  GET DIAGNOSTICS flagged = ROW_COUNT;

  DELETE FROM public.games g
  WHERE g.played_on < cutoff
    AND (scope IS NULL OR g.username = scope);
  GET DIAGNOSTICS games_n = ROW_COUNT;

  DELETE FROM public.period_summary ps
  WHERE ps.period_end < cutoff
    AND (scope IS NULL OR ps.username = scope);
  GET DIAGNOSTICS periods = ROW_COUNT;

  RETURN jsonb_build_object(
    'cutoff', cutoff,
    'scope', scope,
    'drill_attempts', drills,
    'flagged_positions', flagged,
    'games', games_n,
    'period_summary', periods
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.purge_expired_games(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.purge_expired_games(integer) TO authenticated, service_role;
