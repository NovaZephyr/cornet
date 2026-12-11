DROP POLICY IF EXISTS "videos_read_owner_or_public" ON storage.objects;
CREATE POLICY "videos_read_owner_or_public"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'videos'
  AND (
    owner_id = (SELECT auth.uid()::text)
    OR (
      (SELECT auth.uid()) IS NOT NULL
      AND public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    )
  )
);