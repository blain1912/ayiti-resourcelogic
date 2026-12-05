ALTER POLICY "Authenticated users can view platform settings"
ON public.platform_settings
TO authenticated
USING (setting_key = 'ownership_info');