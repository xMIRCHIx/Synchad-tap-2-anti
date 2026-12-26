-- Optional per-business Gemini API key (BYOK) for AI-powered unique Google reviews
-- Never exposed to client browsers; used strictly server-side with automatic fallback.

alter table public.review_profiles
  add column if not exists gemini_api_key text;
