import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import profiles from './routes/profiles.js';
import designs from './routes/designs.js';
import builders from './routes/builders.js';
import admin from './routes/admin.js';
import ai from './routes/ai.js';
import requests from './routes/requests.js';
import notifications from './routes/notifications.js';
import portfolio from './routes/portfolio.js';
import reports from './routes/reports.js';

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'HomeVista AI API' }));
[profiles, designs, builders, admin, ai, requests, notifications, portfolio, reports].forEach(r => app.use('/api', r));

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.name === 'ZodError') return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
  res.status(500).json({ error: err.message || 'Server error' });
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`HomeVista AI API listening on ${port}`));
