-- Экскурсии: расписание и регистрация. Ссылка встречи не включается в публичные ответы.
CREATE TABLE IF NOT EXISTS guided_tours (
  id BIGSERIAL PRIMARY KEY,
  guide_id INTEGER NOT NULL REFERENCES users(user_id),
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  starts_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 10 AND 480),
  capacity INTEGER NOT NULL CHECK (capacity BETWEEN 1 AND 500),
  meeting_url TEXT,
  presenter_room_id VARCHAR(64),
  presenter_artwork_id VARCHAR(64),
  status VARCHAR(16) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS guided_tours_schedule ON guided_tours (status, starts_at);
CREATE INDEX IF NOT EXISTS guided_tours_guide ON guided_tours (guide_id, starts_at);
CREATE TABLE IF NOT EXISTS guided_tour_registrations (
  tour_id BIGINT NOT NULL REFERENCES guided_tours(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tour_id, user_id)
);
