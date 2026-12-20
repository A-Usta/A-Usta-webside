-- Synthetic provider KYC contract, using audited TEST schema and trigger/RPC definitions; no account data.
CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean,file_size_limit bigint,allowed_mime_types text[]);
INSERT INTO storage.buckets(id,public) VALUES('austa-kyc',false);
ALTER TABLE storage.objects ADD COLUMN metadata jsonb;
ALTER TABLE public.profiles ADD COLUMN full_name text,ADD COLUMN phone text,ADD COLUMN region text,ADD COLUMN phone_verified boolean NOT NULL DEFAULT false,ADD COLUMN updated_at timestamptz DEFAULT now();
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT,UPDATE ON public.profiles TO authenticated;
CREATE POLICY profiles_owner_select ON public.profiles FOR SELECT TO authenticated USING(id=auth.uid());
CREATE POLICY profiles_owner_update ON public.profiles FOR UPDATE TO authenticated USING(id=auth.uid()) WITH CHECK(id=auth.uid());
CREATE TABLE public.provider_profiles(user_id uuid PRIMARY KEY,requested_role text NOT NULL CHECK(requested_role IN ('mechanic','tow','cargo','shop')),fin_code text NOT NULL,id_document_path text,kyc_status text NOT NULL DEFAULT 'pending' CHECK(kyc_status IN ('pending','approved','rejected')),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),experience text,sector text,region text,address text,reviewed_by uuid,reviewed_at timestamptz,rejection_reason text,auto_check_status text NOT NULL DEFAULT 'pending',auto_check_reason text,auto_checked_at timestamptz);
ALTER TABLE public.provider_profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON public.provider_profiles TO authenticated;
CREATE POLICY owner_provider_select ON public.provider_profiles FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE POLICY owner_provider_insert ON public.provider_profiles FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid() AND kyc_status='pending');
CREATE POLICY owner_provider_pending_edit ON public.provider_profiles FOR UPDATE TO authenticated USING(user_id=auth.uid() AND kyc_status='pending') WITH CHECK(user_id=auth.uid() AND kyc_status='pending');
CREATE OR REPLACE FUNCTION public.austa_protect_profile_security_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin

    /*
     * Normal authenticated istifadəçi
     * təhlükəsizlik sahələrini dəyişə bilməz.
     *
     * service_role/backend əməliyyatlarına mane olmuruq.
     */

    if auth.uid() is not null then

        if new.role is distinct from old.role then
            raise exception
                'A-USTA SECURITY: role frontend tərəfindən dəyişdirilə bilməz.';
        end if;

        if new.is_active is distinct from old.is_active then
            raise exception
                'A-USTA SECURITY: is_active frontend tərəfindən dəyişdirilə bilməz.';
        end if;

        if new.phone_verified is distinct from old.phone_verified then
            raise exception
                'A-USTA SECURITY: phone_verified frontend tərəfindən dəyişdirilə bilməz.';
        end if;

    end if;

    return new;

end;
$function$;
CREATE OR REPLACE FUNCTION private.prevent_profile_role_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL THEN

    IF TG_OP = 'INSERT' THEN
      IF NEW.role = 'admin' THEN
        RAISE EXCEPTION 'Admin role cannot be assigned by a client';
      END IF;

    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.role IS DISTINCT FROM OLD.role
         OR NEW.is_active IS DISTINCT FROM OLD.is_active
      THEN
        RAISE EXCEPTION
          'Role and active status cannot be changed by a client';
      END IF;
    END IF;

  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$function$;
CREATE TRIGGER austa_profiles_security_guard BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.austa_protect_profile_security_fields();
CREATE TRIGGER prevent_profile_role_change BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION private.prevent_profile_role_change();
CREATE OR REPLACE FUNCTION public.run_provider_auto_check(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_phone text;
    v_fin text;
    v_document_path text;
    v_requested_role text;
    v_exists boolean;
BEGIN

    IF p_user_id <> auth.uid()
       AND NOT EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE id = auth.uid()
              AND role = 'admin'
              AND is_active = true
       ) THEN

        RAISE EXCEPTION 'Bu KYC yoxlamasını icra etməyə icazəniz yoxdur.';
    END IF;


    SELECT
        p.phone,
        pp.fin_code,
        pp.id_document_path,
        pp.requested_role
    INTO
        v_phone,
        v_fin,
        v_document_path,
        v_requested_role
    FROM public.profiles p
    JOIN public.provider_profiles pp
        ON pp.user_id = p.id
    WHERE p.id = p_user_id;


    IF v_phone IS NULL
       OR trim(v_phone) = '' THEN

        UPDATE public.provider_profiles
        SET
            auto_check_status = 'failed',
            auto_check_reason = 'Telefon nömrəsi yoxdur.',
            auto_checked_at = now(),
            updated_at = now()
        WHERE user_id = p_user_id;

        RETURN jsonb_build_object(
            'success', false,
            'status', 'failed',
            'reason', 'Telefon nömrəsi yoxdur.'
        );
    END IF;


    IF v_fin IS NULL
       OR NOT regexp_like(
            upper(trim(v_fin)),
            '^[A-Z0-9]{7}$'
       ) THEN

        UPDATE public.provider_profiles
        SET
            auto_check_status = 'failed',
            auto_check_reason = 'FIN formatı yanlışdır.',
            auto_checked_at = now(),
            updated_at = now()
        WHERE user_id = p_user_id;

        RETURN jsonb_build_object(
            'success', false,
            'status', 'failed',
            'reason', 'FIN formatı yanlışdır.'
        );
    END IF;


    IF v_requested_role IS NULL
       OR v_requested_role NOT IN (
            'mechanic',
            'tow',
            'cargo',
            'shop'
       ) THEN

        UPDATE public.provider_profiles
        SET
            auto_check_status = 'failed',
            auto_check_reason = 'Usta rolu düzgün müəyyən edilməyib.',
            auto_checked_at = now(),
            updated_at = now()
        WHERE user_id = p_user_id;

        RETURN jsonb_build_object(
            'success', false,
            'status', 'failed',
            'reason', 'Usta rolu düzgün müəyyən edilməyib.'
        );
    END IF;


    IF v_document_path IS NULL
       OR trim(v_document_path) = '' THEN

        UPDATE public.provider_profiles
        SET
            auto_check_status = 'failed',
            auto_check_reason = 'Şəxsiyyət sənədi yüklənməyib.',
            auto_checked_at = now(),
            updated_at = now()
        WHERE user_id = p_user_id;

        RETURN jsonb_build_object(
            'success', false,
            'status', 'failed',
            'reason', 'Şəxsiyyət sənədi yüklənməyib.'
        );
    END IF;


    IF NOT starts_with(
        v_document_path,
        p_user_id::text || '/'
    ) THEN

        UPDATE public.provider_profiles
        SET
            auto_check_status = 'failed',
            auto_check_reason = 'Sənəd yolu istifadəçi ilə uyğun deyil.',
            auto_checked_at = now(),
            updated_at = now()
        WHERE user_id = p_user_id;

        RETURN jsonb_build_object(
            'success', false,
            'status', 'failed',
            'reason', 'Sənəd yolu istifadəçi ilə uyğun deyil.'
        );
    END IF;


    SELECT EXISTS (
        SELECT 1
        FROM storage.objects
        WHERE bucket_id = 'austa-kyc'
          AND name = v_document_path
    )
    INTO v_exists;


    IF NOT v_exists THEN

        UPDATE public.provider_profiles
        SET
            auto_check_status = 'failed',
            auto_check_reason = 'KYC sənədi Storage-da tapılmadı.',
            auto_checked_at = now(),
            updated_at = now()
        WHERE user_id = p_user_id;

        RETURN jsonb_build_object(
            'success', false,
            'status', 'failed',
            'reason', 'KYC sənədi Storage-da tapılmadı.'
        );
    END IF;


    IF EXISTS (
        SELECT 1
        FROM public.provider_profiles
        WHERE upper(trim(fin_code)) =
              upper(trim(v_fin))
          AND user_id <> p_user_id
    ) THEN

        UPDATE public.provider_profiles
        SET
            auto_check_status = 'manual_review',
            auto_check_reason =
                'Bu FIN artıq başqa müraciətdə istifadə olunub.',
            auto_checked_at = now(),
            updated_at = now()
        WHERE user_id = p_user_id;

        RETURN jsonb_build_object(
            'success', true,
            'status', 'manual_review',
            'reason',
            'Bu FIN artıq başqa müraciətdə istifadə olunub.'
        );
    END IF;


    UPDATE public.provider_profiles
    SET
        auto_check_status = 'passed',
        auto_check_reason =
            'Texniki avtomatik yoxlama uğurla keçdi.',
        auto_checked_at = now(),
        updated_at = now()
    WHERE user_id = p_user_id;


    RETURN jsonb_build_object(
        'success', true,
        'status', 'passed',
        'reason',
        'Texniki avtomatik yoxlama uğurla keçdi.'
    );

END;
$function$;

