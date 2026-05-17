import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import { initDb } from './db';
import authRoutes from './routes/auth';
import dictionaryRoutes from './routes/dictionary';
import userWordsRoutes from './routes/userWords';
import foldersRoutes from './routes/folders';
import importCsvRoutes from './routes/importCsv';
import importWordsRoutes from './routes/importWords';
import topicsRoutes from './routes/topics';
import quizRoutes from './routes/quiz';
import reviewRoutes from './routes/review';
import dashboardRoutes from './routes/dashboard';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json());

app.use('/auth', authRoutes);
app.use('/dictionary', dictionaryRoutes);
app.use('/words', dictionaryRoutes);
app.use('/user-words', userWordsRoutes);
app.use('/folders', foldersRoutes);
app.use('/import-csv', importCsvRoutes);
app.use('/import-words', importWordsRoutes);
app.use('/topics', topicsRoutes);
app.use('/quiz', quizRoutes);
app.use('/review', reviewRoutes);
app.use('/dashboard', dashboardRoutes);

app.get('/health', (_, res) => res.json({ status: 'ok' }));

// Khởi động server sau khi DB đã sẵn sàng
async function bootstrap() {
  try {
    await initDb();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  }
}

bootstrap();

export default app;
