-- TOEIC Vocabulary Learning App - Database Schema

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE words (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  word VARCHAR(255) NOT NULL,
  ipa VARCHAR(255),
  part_of_speech VARCHAR(100),
  meaning_en TEXT,
  meaning_vi TEXT,
  example TEXT,
  audio_url VARCHAR(500),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_words_word ON words(word);

CREATE TABLE user_words (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  word_id UUID NOT NULL REFERENCES words(id) ON DELETE CASCADE,
  familiarity_level VARCHAR(20) DEFAULT 'new',
  next_review_date TIMESTAMP DEFAULT NOW(),
  correct_count INT DEFAULT 0,
  wrong_count INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, word_id)
);

CREATE INDEX idx_user_words_user_id ON user_words(user_id);
CREATE INDEX idx_user_words_next_review ON user_words(next_review_date);

CREATE TABLE folders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE folder_words (
  folder_id UUID NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
  word_id UUID NOT NULL REFERENCES words(id) ON DELETE CASCADE,
  PRIMARY KEY (folder_id, word_id)
);

-- Seed some sample TOEIC words
INSERT INTO words (word, ipa, part_of_speech, meaning_en, meaning_vi, example) VALUES
('accomplish', '/əˈkɒmplɪʃ/', 'verb', 'to succeed in doing something', 'hoàn thành, đạt được', 'She accomplished all her goals this year.'),
('adequate', '/ˈædɪkwət/', 'adjective', 'enough or satisfactory for a particular purpose', 'đầy đủ, thích hợp', 'The salary is adequate for the position.'),
('allocate', '/ˈæləkeɪt/', 'verb', 'to give something to someone as their share', 'phân bổ, phân phối', 'The manager allocated tasks to each team member.'),
('analyze', '/ˈænəlaɪz/', 'verb', 'to examine something in detail', 'phân tích', 'We need to analyze the market data carefully.'),
('anticipate', '/ænˈtɪsɪpeɪt/', 'verb', 'to expect or predict something', 'dự đoán, mong đợi', 'We anticipate strong sales this quarter.'),
('authorize', '/ˈɔːθəraɪz/', 'verb', 'to give official permission for something', 'ủy quyền, cho phép', 'Only the manager can authorize this expense.'),
('benefit', '/ˈbenɪfɪt/', 'noun', 'an advantage or profit gained from something', 'lợi ích', 'The new policy has many benefits for employees.'),
('collaborate', '/kəˈlæbəreɪt/', 'verb', 'to work jointly with others', 'hợp tác', 'The two companies collaborated on the project.'),
('comprehensive', '/ˌkɒmprɪˈhensɪv/', 'adjective', 'including all or nearly all elements', 'toàn diện, đầy đủ', 'We need a comprehensive report on the issue.'),
('deadline', '/ˈdedlaɪn/', 'noun', 'the latest time by which something must be done', 'hạn chót', 'The deadline for the project is Friday.');
