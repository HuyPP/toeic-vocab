-- Set a user as admin by email
-- Usage: psql -d toeic_vocab -v email='your@email.com' -f set_admin.sql

UPDATE users SET role = 'admin' WHERE email = :'email';

SELECT id, email, role FROM users WHERE email = :'email';
