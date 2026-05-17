# TOEIC Vocabulary Learning App

A full-stack web app for learning TOEIC vocabulary with spaced repetition, flashcards, quizzes, and folder management.

## Tech Stack

- **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind CSS
- **Backend**: Node.js + Express, TypeScript
- **Database**: PostgreSQL

---

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm or yarn

---

## Setup Instructions

### 1. Database

```bash
# Create the database
psql -U postgres -c "CREATE DATABASE toeic_vocab;"

# Run the schema
psql -U postgres -d toeic_vocab -f database/schema.sql
```

### 2. Backend

```bash
cd backend
npm install

# Copy and configure environment
cp .env.example .env
# Edit .env with your DB credentials and JWT secret

npm run dev
# Runs on http://localhost:4000
```

### 3. Frontend

```bash
cd frontend
npm install

# Copy and configure environment
cp .env.local.example .env.local
# NEXT_PUBLIC_API_URL=http://localhost:4000

npm run dev
# Runs on http://localhost:3000
```

---

## CSV Import Format

Upload a CSV file with the following columns:

```
word,meaning_en,example,meaning_vi,ipa,part_of_speech
accomplish,to succeed in doing something,She accomplished her goals.,hoàn thành,/əˈkɒmplɪʃ/,verb
```

Only `word` and `meaning_en` are required. The rest are optional.

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | /auth/register | Register |
| POST | /auth/login | Login |
| GET | /dictionary?query= | Search words |
| POST | /dictionary | Add custom word |
| GET | /words/:id | Get word by ID |
| POST | /user-words | Save word to vocab |
| GET | /user-words | Get all saved words |
| DELETE | /user-words/:wordId | Remove saved word |
| POST | /folders | Create folder |
| GET | /folders | List folders |
| PATCH | /folders/:id | Rename folder |
| DELETE | /folders/:id | Delete folder |
| GET | /folders/:id/words | Get folder words |
| POST | /folders/:id/words | Add word to folder |
| DELETE | /folders/:id/words/:wordId | Remove word from folder |
| POST | /import-csv | Import CSV (multipart) |
| GET | /quiz?folder_id=&type= | Get quiz questions |
| GET | /review | Get words due for review |
| POST | /review/result | Submit review result |
| GET | /dashboard | Get dashboard stats |

---

## Project Structure

```
toeic-vocab/
├── database/
│   └── schema.sql
├── backend/
│   ├── src/
│   │   ├── main.ts
│   │   ├── db.ts
│   │   ├── middleware/auth.ts
│   │   └── routes/
│   │       ├── auth.ts
│   │       ├── dictionary.ts
│   │       ├── userWords.ts
│   │       ├── folders.ts
│   │       ├── importCsv.ts
│   │       ├── quiz.ts
│   │       ├── review.ts
│   │       └── dashboard.ts
│   ├── package.json
│   └── tsconfig.json
└── frontend/
    ├── src/
    │   ├── app/
    │   │   ├── (auth)/login/
    │   │   ├── (auth)/register/
    │   │   └── (app)/
    │   │       ├── dashboard/
    │   │       ├── dictionary/
    │   │       ├── flashcards/
    │   │       ├── quiz/
    │   │       └── folders/
    │   ├── components/
    │   ├── context/
    │   ├── lib/api.ts
    │   └── types/index.ts
    ├── package.json
    └── tailwind.config.ts
```
