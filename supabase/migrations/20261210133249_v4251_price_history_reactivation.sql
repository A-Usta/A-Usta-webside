BEGIN;

-- Preserve the first known price and record an actual price change when a
-- previously inactive listing is made public again. No earlier value is made up.
CREATE OR REPLACE FUNCTION austa_private.v36_track_price()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $fn$
DECLARE
 s text;
 old_price numeric;
 new_price numeric;
 old_currency text;
 new_currency text;
 event_time timestamptz;
 prior_price numeric;
 prior_currency text;
 prior_time timestamptz;
 has_history boolean;
BEGIN
 s:=CASE TG_TABLE_NAME WHEN 'vehicle_listings' THEN 'vehicle' ELSE 'marketplace' END;
 IF s='vehicle' THEN
  IF TG_OP<>'INSERT' THEN old_price:=COALESCE(OLD.daily_price,OLD.price); END IF;
  new_price:=COALESCE(NEW.daily_price,NEW.price);old_currency:='AZN';new_currency:='AZN';
 ELSE
  IF TG_OP<>'INSERT' THEN old_price:=OLD.price;old_currency:=OLD.currency; END IF;
  new_price:=NEW.price;new_currency:=NEW.currency;
 END IF;
 IF NEW.status<>'active' OR new_price IS NULL OR new_price<0 THEN RETURN NEW; END IF;
 SELECT h.price,h.currency,h.changed_at INTO prior_price,prior_currency,prior_time
 FROM austa_private.listing_price_history h
 WHERE h.listing_source=s AND h.listing_id=NEW.id
 ORDER BY h.changed_at DESC,h.id DESC LIMIT 1;
 has_history:=FOUND;
 event_time:=COALESCE(NEW.updated_at,clock_timestamp());
 IF prior_time IS NOT NULL THEN event_time:=GREATEST(event_time,prior_time+interval '1 microsecond'); END IF;
 IF TG_OP='INSERT' THEN
  INSERT INTO austa_private.listing_price_history(listing_source,listing_id,price,currency,changed_at,initial_known)
  VALUES(s,NEW.id,new_price,new_currency,event_time,true) ON CONFLICT DO NOTHING;
 ELSIF OLD.status<>'active' THEN
  IF NOT has_history THEN
   INSERT INTO austa_private.listing_price_history(listing_source,listing_id,price,currency,changed_at,initial_known)
   VALUES(s,NEW.id,new_price,new_currency,event_time,true) ON CONFLICT DO NOTHING;
  ELSIF prior_price IS DISTINCT FROM new_price OR prior_currency IS DISTINCT FROM new_currency THEN
   INSERT INTO austa_private.listing_price_history(listing_source,listing_id,price,currency,changed_at,initial_known)
   VALUES(s,NEW.id,new_price,new_currency,event_time,false) ON CONFLICT DO NOTHING;
  END IF;
 ELSIF old_price IS DISTINCT FROM new_price OR old_currency IS DISTINCT FROM new_currency THEN
  INSERT INTO austa_private.listing_price_history(listing_source,listing_id,price,currency,changed_at,initial_known)
  VALUES(s,NEW.id,new_price,new_currency,event_time,false) ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION austa_private.v36_track_price() FROM PUBLIC,anon,authenticated;

COMMIT;
