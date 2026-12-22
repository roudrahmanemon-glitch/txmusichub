CREATE TABLE IF NOT EXISTS monetization_leads (
  id BIGSERIAL PRIMARY KEY,
  service TEXT NOT NULL CHECK (service IN ('premium_membership','artist_promotion','sponsored_playlist','affiliate')),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  whatsapp TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','approved','rejected','completed')),
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS monetization_leads_created_idx ON monetization_leads(created_at DESC);
CREATE INDEX IF NOT EXISTS monetization_leads_status_idx ON monetization_leads(status);