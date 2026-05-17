-- Migration: Add topics system + admin role

-- Add role to users
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'user';

-- Topics table (managed by admin)
CREATE TABLE IF NOT EXISTS topics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  icon VARCHAR(50) DEFAULT '📚',
  color VARCHAR(20) DEFAULT 'blue',
  order_index INT DEFAULT 0,
  is_published BOOLEAN DEFAULT true,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Topic words (words belonging to a topic)
CREATE TABLE IF NOT EXISTS topic_words (
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  word_id  UUID NOT NULL REFERENCES words(id) ON DELETE CASCADE,
  order_index INT DEFAULT 0,
  PRIMARY KEY (topic_id, word_id)
);

CREATE INDEX IF NOT EXISTS idx_topic_words_topic ON topic_words(topic_id);

-- Seed default TOEIC topics
INSERT INTO topics (name, description, icon, color, order_index) VALUES
('Business & Office',    'Vocabulary for workplace and business communication', '💼', 'blue',   1),
('Finance & Banking',    'Financial terms, banking, and accounting vocabulary',  '💰', 'green',  2),
('Human Resources',      'Hiring, employment, and HR-related vocabulary',        '👥', 'purple', 3),
('Marketing & Sales',    'Marketing strategies, advertising, and sales terms',   '📈', 'orange', 4),
('Travel & Transport',   'Business travel, transportation, and logistics',       '✈️', 'cyan',   5),
('Technology & IT',      'Computer, software, and technology vocabulary',        '💻', 'indigo', 6),
('Health & Medicine',    'Medical and healthcare vocabulary',                    '🏥', 'red',    7),
('Environment & Nature', 'Environmental issues and nature vocabulary',           '🌿', 'emerald',8)
ON CONFLICT DO NOTHING;
