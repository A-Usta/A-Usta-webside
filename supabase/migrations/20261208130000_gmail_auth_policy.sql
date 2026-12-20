-- Require a confirmed-address-capable Gmail identity for every newly created
-- Supabase user, including Google OAuth. Email confirmation remains controlled
-- by Supabase Auth; this guard does not mark users as confirmed.
CREATE OR REPLACE FUNCTION public.austa_require_gmail_auth_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.email IS NULL OR btrim(NEW.email) !~* '^[^[:space:]@]+@gmail\.com$' THEN
    RAISE EXCEPTION 'A-USTA account requires a Gmail address'
      USING ERRCODE = '23514';
  END IF;

  NEW.email := lower(btrim(NEW.email));
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.austa_require_gmail_auth_email() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS austa_require_gmail_auth_email ON auth.users;
CREATE TRIGGER austa_require_gmail_auth_email
BEFORE INSERT OR UPDATE OF email ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.austa_require_gmail_auth_email();
