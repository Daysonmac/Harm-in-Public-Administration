-- Run LAST, after the function and new page are live and a test submission works.
-- Blocks direct inserts that would skip the CAPTCHA.
revoke insert on public.experiences from anon, authenticated;
