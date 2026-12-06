DROP POLICY IF EXISTS videos_read_owner_or_public ON storage.objects;
CREATE POLICY videos_read_owner_or_public ON storage.objects
FOR SELECT TO anon, authenticated
USING (
  bucket_id = 'videos'
  AND (
    owner_id = (SELECT auth.uid()::text)
    OR (
      (SELECT auth.uid()) IS NOT NULL
      AND public.has_role((SELECT auth.uid()), 'admin'::app_role)
    )
    OR EXISTS (
      SELECT 1
      FROM public.videos v
      WHERE v.video_path = 'videos/' || storage.objects.name
        AND v.visibility = 'public'
        AND (storage.foldername(storage.objects.name))[1] = v.user_id::text
        AND storage.objects.owner_id = v.user_id::text
    )
  )
);