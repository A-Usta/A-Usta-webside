-- Reuse the existing authenticated notification outbox for charging reservation
-- events so customer and station operator receive the same server-owned status.
ALTER TABLE austa_private.user_notifications
  DROP CONSTRAINT IF EXISTS user_notifications_event_type_check;
ALTER TABLE austa_private.user_notifications
  ADD CONSTRAINT user_notifications_event_type_check CHECK (event_type IN (
    'service_order_created','service_order_offered','service_order_status',
    'listing_message','listing_review','listing_status','listing_expiry',
    'promotion_expiry','service_reminder','seller_verification','charging_reservation','rental_booking'
  ));

ALTER TABLE austa_private.user_notifications
  DROP CONSTRAINT IF EXISTS user_notifications_target_path_check;
ALTER TABLE austa_private.user_notifications
  ADD CONSTRAINT user_notifications_target_path_check CHECK (
    target_path ~ '^/(orders|messages|account)(/|$)'
    OR target_path ~ '^/maintenance\?vehicle_id=[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}&reminder_id=[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    OR target_path ~ '^/charging\?reservation_id=[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    OR target_path ~ '^/rentals\?booking_id=[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  );

CREATE OR REPLACE FUNCTION austa_private.notify_charging_reservation_event()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE
  customer uuid := NEW.customer_id;
  operator_owner uuid;
  reservation_path text := '/charging?reservation_id=' || NEW.id::text;
  status_label text;
  event_suffix text;
BEGIN
  SELECT c.owner_id
    INTO operator_owner
    FROM public.charging_stations s
    JOIN public.charging_companies c ON c.id=s.company_id
    WHERE s.id=NEW.station_id;

  IF TG_OP='INSERT' THEN
    PERFORM austa_private.enqueue_notification(
      customer, 'charging-reservation:' || NEW.id::text || ':created:customer',
      'charging_reservation', 'Rezervasiya göndərildi',
      'Şarj məntəqəsi rezervasiya sorğunuzu aldı.', reservation_path
    );
    IF operator_owner IS NOT NULL AND operator_owner IS DISTINCT FROM customer THEN
      PERFORM austa_private.enqueue_notification(
        operator_owner, 'charging-reservation:' || NEW.id::text || ':created:operator',
        'charging_reservation', 'Yeni şarj rezervasiyası',
        'Məntəqəniz üçün yeni rezervasiya sorğusu var.', reservation_path
      );
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
  status_label := CASE NEW.status
    WHEN 'confirmed' THEN 'təsdiqləndi'
    WHEN 'cancelled' THEN 'ləğv edildi'
    WHEN 'completed' THEN 'tamamlandı'
    WHEN 'expired' THEN 'bitdi'
    ELSE 'yeniləndi'
  END;
  event_suffix := OLD.status || ':' || NEW.status;
  PERFORM austa_private.enqueue_notification(
    customer, 'charging-reservation:' || NEW.id::text || ':' || event_suffix || ':customer',
    'charging_reservation', 'Şarj rezervasiyası yeniləndi',
    'Rezervasiyanız ' || status_label || '.', reservation_path
  );
  IF operator_owner IS NOT NULL AND operator_owner IS DISTINCT FROM customer THEN
    PERFORM austa_private.enqueue_notification(
      operator_owner, 'charging-reservation:' || NEW.id::text || ':' || event_suffix || ':operator',
      'charging_reservation', 'Şarj rezervasiyası yeniləndi',
      'Məntəqənizdə rezervasiya ' || status_label || '.', reservation_path
    );
  END IF;
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION austa_private.notify_charging_reservation_event() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS austa_charging_reservation_push_notifications ON public.charging_reservations;
CREATE TRIGGER austa_charging_reservation_push_notifications
  AFTER INSERT OR UPDATE OF status ON public.charging_reservations
  FOR EACH ROW EXECUTE FUNCTION austa_private.notify_charging_reservation_event();

CREATE OR REPLACE FUNCTION austa_private.notify_rental_booking_event()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE
  booking_path text := '/rentals?booking_id=' || NEW.id::text;
  event_suffix text;
  status_label text;
BEGIN
  IF TG_OP='INSERT' THEN
    PERFORM austa_private.enqueue_notification(
      NEW.customer_id, 'rental-booking:' || NEW.id::text || ':created:customer',
      'rental_booking', 'İcarə sorğusu göndərildi',
      'Avtomobil sahibi rezervasiya sorğunuzu aldı.', booking_path
    );
    PERFORM austa_private.enqueue_notification(
      NEW.owner_id, 'rental-booking:' || NEW.id::text || ':created:owner',
      'rental_booking', 'Yeni icarə rezervasiyası',
      'Avtomobiliniz üçün yeni rezervasiya sorğusu var.', booking_path
    );
    RETURN NEW;
  END IF;
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
  status_label := CASE NEW.status
    WHEN 'confirmed' THEN 'təsdiqləndi'
    WHEN 'cancelled' THEN 'ləğv edildi'
    WHEN 'active' THEN 'götürülmə mərhələsi başladı'
    WHEN 'completed' THEN 'təhvil-təslim tamamlandı'
    ELSE 'yeniləndi'
  END;
  event_suffix := OLD.status || ':' || NEW.status;
  PERFORM austa_private.enqueue_notification(
    NEW.customer_id, 'rental-booking:' || NEW.id::text || ':' || event_suffix || ':customer',
    'rental_booking', 'İcarə rezervasiyası yeniləndi',
    'Rezervasiyanız ' || status_label || '.', booking_path
  );
  PERFORM austa_private.enqueue_notification(
    NEW.owner_id, 'rental-booking:' || NEW.id::text || ':' || event_suffix || ':owner',
    'rental_booking', 'İcarə rezervasiyası yeniləndi',
    'Rezervasiyanız ' || status_label || '.', booking_path
  );
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION austa_private.notify_rental_booking_event() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS austa_rental_booking_push_notifications ON public.rental_bookings;
CREATE TRIGGER austa_rental_booking_push_notifications
  AFTER INSERT OR UPDATE OF status ON public.rental_bookings
  FOR EACH ROW EXECUTE FUNCTION austa_private.notify_rental_booking_event();
