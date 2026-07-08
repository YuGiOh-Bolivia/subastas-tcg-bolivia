
CREATE POLICY "card_images_public_read" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'card-images');
CREATE POLICY "card_images_auth_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'card-images' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "card_images_auth_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'card-images' AND auth.uid()::text = (storage.foldername(name))[1]);
