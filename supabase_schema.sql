-- Run this single SQL command in your Supabase SQL Editor:

CREATE TABLE IF NOT EXISTS family_fair_events (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS) but allow public read/write with anon key for this event app
ALTER TABLE family_fair_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read and write with anon key"
ON family_fair_events
FOR ALL
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- Enable Realtime for multi-device live sync
ALTER PUBLICATION supabase_realtime ADD TABLE family_fair_events;
