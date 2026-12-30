BEGIN;

-- Use the same limited public projection for favorites, regardless of buyer role.
-- Do not widen reads on the private listing tables or expose who favorited.
DROP POLICY IF EXISTS listing_favorites_insert_own_visible ON public.listing_favorites;
CREATE POLICY listing_favorites_insert_own_visible ON public.listing_favorites
 FOR INSERT TO authenticated WITH CHECK (
 user_id=(SELECT auth.uid()) AND EXISTS (
 SELECT 1 FROM public.austa_public_listing_feed f
 WHERE f.status='active' AND f.expires_at>statement_timestamp() AND (
    (f.source='vehicle' AND f.id=vehicle_listing_id) OR
    (f.source='marketplace' AND f.id=marketplace_listing_id) OR
    (f.source='service_provider' AND f.id=service_provider_listing_id) OR
    (f.source='auto_dealer' AND f.id=auto_dealer_listing_id)
 )));

CREATE OR REPLACE FUNCTION austa_private.my_listing_favorite_counts()
RETURNS TABLE(listing_source text,listing_id uuid,favorite_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT f.listing_source,f.listing_id,count(*)
 FROM public.listing_favorites f
 JOIN (
   SELECT 'vehicle'::text AS source,id FROM public.vehicle_listings WHERE owner_id=(SELECT auth.uid())
   UNION ALL SELECT 'marketplace',id FROM public.marketplace_listings WHERE owner_id=(SELECT auth.uid())
   UNION ALL SELECT 'service_provider',id FROM public.service_provider_listings WHERE owner_id=(SELECT auth.uid())
   UNION ALL SELECT 'auto_dealer',id FROM public.auto_dealer_listings WHERE owner_id=(SELECT auth.uid())
 ) l ON l.source=f.listing_source AND l.id=f.listing_id
 WHERE (SELECT auth.uid()) IS NOT NULL
 GROUP BY f.listing_source,f.listing_id;
$$;
REVOKE ALL ON FUNCTION austa_private.my_listing_favorite_counts() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION austa_private.my_listing_favorite_counts() TO authenticated;
CREATE OR REPLACE FUNCTION public.austa_my_listing_favorite_counts()
RETURNS TABLE(listing_source text,listing_id uuid,favorite_count bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT * FROM austa_private.my_listing_favorite_counts();
$$;
REVOKE ALL ON FUNCTION public.austa_my_listing_favorite_counts() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_my_listing_favorite_counts() TO authenticated;

-- Pending submission email is independent from the final decision. Use a
-- separate delivery revision so the existing final-decision idempotency key
-- is never consumed by a pending message.
ALTER TABLE austa_private.listing_review_mail DROP CONSTRAINT listing_review_mail_status_check;
ALTER TABLE austa_private.listing_review_mail ADD CONSTRAINT listing_review_mail_status_check
 CHECK(status IN ('pending','approved','rejected'));
CREATE FUNCTION austa_private.queue_pending_listing_email() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.status='pending' THEN
   IF TG_OP='UPDATE' THEN
     IF OLD.revision=NEW.revision THEN RETURN NEW; END IF;
   END IF;
   INSERT INTO austa_private.listing_review_mail(revision,source,listing_id,recipient,status,reason,listing_title,public_number)
   VALUES(gen_random_uuid(),NEW.source,NEW.listing_id,NEW.email,'pending',NULL,NEW.listing_title,NEW.public_number);
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION austa_private.queue_pending_listing_email() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER queue_pending_listing_email
 AFTER INSERT OR UPDATE OF revision ON austa_private.listing_reviews
 FOR EACH ROW EXECUTE FUNCTION austa_private.queue_pending_listing_email();

COMMIT;
