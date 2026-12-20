-- V4.37: Private personal vehicle document history. Separate from service records.
BEGIN;
CREATE TABLE public.vehicle_document_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
 category text NOT NULL CHECK(category IN ('mandatory_insurance','casco','registration','inspection','other')),
 title text NOT NULL DEFAULT '' CHECK(char_length(title)<=120),
 issuer text NOT NULL DEFAULT '' CHECK(char_length(issuer)<=160),
 document_number text NOT NULL DEFAULT '' CHECK(char_length(document_number)<=100),
 issued_on date,
 expires_on date CHECK(issued_on IS NULL OR expires_on IS NULL OR expires_on>=issued_on),
 notes text NOT NULL DEFAULT '' CHECK(char_length(notes)<=2000),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX v437_document_timeline ON public.vehicle_document_records(vehicle_id,created_at DESC,id DESC);
ALTER TABLE public.vehicle_document_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY v437_document_owner ON public.vehicle_document_records FOR ALL TO authenticated
 USING(EXISTS(SELECT 1 FROM public.vehicles v WHERE v.id=vehicle_document_records.vehicle_id AND v.user_id=(SELECT auth.uid())))
 WITH CHECK(EXISTS(SELECT 1 FROM public.vehicles v WHERE v.id=vehicle_document_records.vehicle_id AND v.user_id=(SELECT auth.uid())));
CREATE POLICY v437_document_owner_guard ON public.vehicle_document_records AS RESTRICTIVE FOR ALL TO authenticated
 USING(EXISTS(SELECT 1 FROM public.vehicles v WHERE v.id=vehicle_document_records.vehicle_id AND v.user_id=(SELECT auth.uid())))
 WITH CHECK(EXISTS(SELECT 1 FROM public.vehicles v WHERE v.id=vehicle_document_records.vehicle_id AND v.user_id=(SELECT auth.uid())));
REVOKE ALL ON public.vehicle_document_records FROM PUBLIC,anon,authenticated;
GRANT SELECT,DELETE ON public.vehicle_document_records TO authenticated;
GRANT INSERT(vehicle_id,category,title,issuer,document_number,issued_on,expires_on,notes) ON public.vehicle_document_records TO authenticated;
GRANT UPDATE(category,title,issuer,document_number,issued_on,expires_on,notes) ON public.vehicle_document_records TO authenticated;
CREATE TABLE public.vehicle_document_attachments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 record_id uuid NOT NULL REFERENCES public.vehicle_document_records(id) ON DELETE RESTRICT,
 vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
 owner_id uuid NOT NULL,
 bucket_id text NOT NULL DEFAULT 'vehicle-document-evidence' CHECK(bucket_id='vehicle-document-evidence'),
 storage_path text NOT NULL UNIQUE,
 original_name text NOT NULL CHECK(char_length(original_name) BETWEEN 1 AND 200),
 mime_type text NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp','application/pdf')),
 size_bytes bigint NOT NULL CHECK(size_bytes BETWEEN 1 AND 10485760),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','ready','deleting')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX v437_attachment_record ON public.vehicle_document_attachments(record_id,created_at,id);
ALTER TABLE public.vehicle_document_attachments ENABLE ROW LEVEL SECURITY;
CREATE POLICY v437_attachment_read ON public.vehicle_document_attachments FOR SELECT TO authenticated USING(owner_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.vehicles v WHERE v.id=vehicle_document_attachments.vehicle_id AND v.user_id=(SELECT auth.uid())));
CREATE POLICY v437_attachment_insert ON public.vehicle_document_attachments FOR INSERT TO authenticated WITH CHECK(owner_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.vehicle_document_records r JOIN public.vehicles v ON v.id=r.vehicle_id WHERE r.id=vehicle_document_attachments.record_id AND r.vehicle_id=vehicle_document_attachments.vehicle_id AND v.user_id=(SELECT auth.uid())));
CREATE POLICY v437_attachment_update ON public.vehicle_document_attachments FOR UPDATE TO authenticated USING(owner_id=(SELECT auth.uid())) WITH CHECK(owner_id=(SELECT auth.uid()));
CREATE POLICY v437_attachment_delete ON public.vehicle_document_attachments FOR DELETE TO authenticated USING(owner_id=(SELECT auth.uid()));
CREATE POLICY v437_attachment_delete_guard ON public.vehicle_document_attachments AS RESTRICTIVE FOR DELETE TO authenticated USING(owner_id=(SELECT auth.uid()) AND state='deleting' AND NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id=vehicle_document_attachments.bucket_id AND o.name=vehicle_document_attachments.storage_path));
CREATE POLICY v437_attachment_owner_guard ON public.vehicle_document_attachments AS RESTRICTIVE FOR ALL TO authenticated
 USING(owner_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.vehicles v WHERE v.id=vehicle_document_attachments.vehicle_id AND v.user_id=(SELECT auth.uid())))
 WITH CHECK(owner_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.vehicles v WHERE v.id=vehicle_document_attachments.vehicle_id AND v.user_id=(SELECT auth.uid())));
REVOKE ALL ON public.vehicle_document_attachments FROM PUBLIC,anon,authenticated;
GRANT SELECT,DELETE ON public.vehicle_document_attachments TO authenticated;
GRANT INSERT(record_id,original_name,mime_type,size_bytes) ON public.vehicle_document_attachments TO authenticated;
GRANT UPDATE(state) ON public.vehicle_document_attachments TO authenticated;
CREATE FUNCTION austa_private.guard_document_attachment() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE parent_vehicle uuid; extension text;
BEGIN
 IF TG_OP='INSERT' THEN
  -- Row lock serializes attachment reservations for the same record (maximum five, including pending cleanup).
  SELECT r.vehicle_id INTO parent_vehicle FROM public.vehicle_document_records r JOIN public.vehicles v ON v.id=r.vehicle_id WHERE r.id=NEW.record_id AND v.user_id=auth.uid() FOR UPDATE OF r;
  IF parent_vehicle IS NULL THEN RAISE EXCEPTION 'Record unavailable' USING ERRCODE='42501'; END IF;
  IF (SELECT count(*) FROM public.vehicle_document_attachments a WHERE a.record_id=NEW.record_id)>=5 THEN RAISE EXCEPTION 'Maximum five attachments' USING ERRCODE='23514'; END IF;
  extension:=CASE NEW.mime_type WHEN 'image/jpeg' THEN 'jpg' WHEN 'image/png' THEN 'png' WHEN 'image/webp' THEN 'webp' WHEN 'application/pdf' THEN 'pdf' ELSE NULL END;
  IF extension IS NULL THEN RAISE EXCEPTION 'Unsupported attachment type' USING ERRCODE='23514'; END IF;
  NEW.owner_id:=auth.uid(); NEW.vehicle_id:=parent_vehicle; NEW.state:='pending'; NEW.created_at:=now();
  NEW.storage_path:=NEW.owner_id::text||'/'||NEW.vehicle_id::text||'/'||NEW.record_id::text||'/'||NEW.id::text||'.'||extension;
 ELSE
  IF (NEW.id,NEW.record_id,NEW.vehicle_id,NEW.owner_id,NEW.bucket_id,NEW.storage_path,NEW.original_name,NEW.mime_type,NEW.size_bytes,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.record_id,OLD.vehicle_id,OLD.owner_id,OLD.bucket_id,OLD.storage_path,OLD.original_name,OLD.mime_type,OLD.size_bytes,OLD.created_at) THEN RAISE EXCEPTION 'Attachment identity immutable' USING ERRCODE='42501'; END IF;
  IF NOT (NEW.state=OLD.state OR NEW.state='deleting' OR (OLD.state='pending' AND NEW.state='ready')) THEN RAISE EXCEPTION 'Invalid attachment transition' USING ERRCODE='23514'; END IF;
  IF NEW.state='ready' AND NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id=NEW.bucket_id AND o.name=NEW.storage_path AND (o.metadata->>'size')::bigint=NEW.size_bytes AND o.metadata->>'mimetype'=NEW.mime_type) THEN RAISE EXCEPTION 'Uploaded object metadata mismatch' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION austa_private.guard_document_attachment() FROM PUBLIC;
CREATE TRIGGER v437_attachment_guard BEFORE INSERT OR UPDATE ON public.vehicle_document_attachments FOR EACH ROW EXECUTE FUNCTION austa_private.guard_document_attachment();
-- Private bucket only. Existing conflicting bucket configuration aborts the migration.
DO $$ BEGIN IF EXISTS(SELECT 1 FROM storage.buckets WHERE id='vehicle-document-evidence') THEN RAISE EXCEPTION 'Document bucket already exists; inspect before migration'; END IF; END $$;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('vehicle-document-evidence','vehicle-document-evidence',false,10485760,ARRAY['image/jpeg','image/png','image/webp','application/pdf']);
CREATE FUNCTION austa_private.can_access_document_file(object_path text, operation text) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.vehicle_document_attachments a JOIN public.vehicle_document_records r ON r.id=a.record_id AND r.vehicle_id=a.vehicle_id JOIN public.vehicles v ON v.id=r.vehicle_id
 WHERE a.storage_path=object_path AND a.owner_id=(SELECT auth.uid()) AND v.user_id=(SELECT auth.uid())
 AND object_path=a.owner_id::text||'/'||a.vehicle_id::text||'/'||a.record_id::text||'/'||a.id::text||CASE a.mime_type WHEN 'image/jpeg' THEN '.jpg' WHEN 'image/png' THEN '.png' WHEN 'image/webp' THEN '.webp' WHEN 'application/pdf' THEN '.pdf' END
 AND (operation='read' OR (operation='insert' AND a.state='pending') OR (operation='delete' AND a.state='deleting')))
$$;
REVOKE ALL ON FUNCTION austa_private.can_access_document_file(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION austa_private.can_access_document_file(text,text) TO authenticated;
CREATE POLICY v437_document_file_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='vehicle-document-evidence' AND austa_private.can_access_document_file(name,'read'));
CREATE POLICY v437_document_file_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='vehicle-document-evidence' AND austa_private.can_access_document_file(name,'insert'));
CREATE POLICY v437_document_file_delete ON storage.objects FOR DELETE TO authenticated USING(bucket_id='vehicle-document-evidence' AND austa_private.can_access_document_file(name,'delete'));
-- No UPDATE/upsert policy: object paths are immutable. Restrictive policies prevent any existing broad policy from opening this bucket.
CREATE POLICY v437_document_file_read_guard ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated USING(bucket_id<>'vehicle-document-evidence' OR austa_private.can_access_document_file(name,'read'));
CREATE POLICY v437_document_file_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(bucket_id<>'vehicle-document-evidence' OR austa_private.can_access_document_file(name,'insert'));
CREATE POLICY v437_document_file_delete_guard ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING(bucket_id<>'vehicle-document-evidence' OR austa_private.can_access_document_file(name,'delete'));
CREATE POLICY v437_document_file_no_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING(bucket_id<>'vehicle-document-evidence') WITH CHECK(bucket_id<>'vehicle-document-evidence');
CREATE POLICY v437_document_file_no_anon ON storage.objects AS RESTRICTIVE FOR ALL TO anon USING(bucket_id<>'vehicle-document-evidence') WITH CHECK(bucket_id<>'vehicle-document-evidence');
COMMIT;
