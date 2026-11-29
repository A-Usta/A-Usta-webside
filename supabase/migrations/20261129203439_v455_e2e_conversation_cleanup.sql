-- V4.5.5: owner-scoped cleanup for the disposable authenticated E2E conversation.
-- The run marker is written only on the script-created TEST listing. The caller
-- must be its seller/owner; no other conversation or listing can be deleted.
BEGIN;

CREATE OR REPLACE FUNCTION public.austa_v455_cleanup_e2e_listing_conversation(
  p_listing_id uuid,
  p_conversation_id uuid,
  p_run_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  actor uuid := auth.uid();
BEGIN
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;
  IF p_listing_id IS NULL OR p_conversation_id IS NULL OR p_run_id IS NULL THEN
    RAISE EXCEPTION 'Invalid cleanup reference' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.vehicle_listings AS l
    JOIN austa_private.listing_conversations AS c
      ON c.listing_id = l.id
    WHERE l.id = p_listing_id
      AND l.owner_id = actor
      AND l.status = 'active'
      AND l.details ->> 'austa_v453_test_run_id' = p_run_id::text
      AND c.id = p_conversation_id
      AND c.listing_source = 'vehicle'
      AND c.seller_id = actor
  ) THEN
    RAISE EXCEPTION 'Conversation cleanup is not authorized' USING ERRCODE = '42501';
  END IF;

  DELETE FROM austa_private.listing_conversations AS c
  WHERE c.id = p_conversation_id
    AND c.listing_id = p_listing_id
    AND c.listing_source = 'vehicle'
    AND c.seller_id = actor;
  RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION public.austa_v455_cleanup_e2e_listing_conversation(uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.austa_v455_cleanup_e2e_listing_conversation(uuid, uuid, uuid) TO authenticated;

COMMIT;
