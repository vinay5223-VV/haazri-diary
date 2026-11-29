import express from 'express';
import { requireAccount } from '../auth.js';
import { clock } from '../routes.js';
import { enabled, transcribe, missingKey } from './stt.js';
import { refine } from './extract.js';

export const services = express.Router();
services.get('/services', (req, res) =>
  res.json({
    stt: enabled(process.env.SARVAM_API_KEY),
    llm: enabled(process.env.LLM_API_KEY) && enabled(process.env.LLM_MODEL),
  }),
);
services.post(
  '/stt',
  requireAccount,
  express.raw({ type: ['audio/webm', 'audio/ogg'], limit: '2mb' }),
  async (req, res) => {
    try {
      res.json(
        await transcribe(
          req.body,
          req.get('content-type') || 'audio/webm',
          req.get('X-Diary-Language'),
        ),
      );
    } catch {
      res.json({ available: false, message: 'unavailable' });
    }
  },
);
services.post('/extract', requireAccount, async (req, res) => {
  if (!enabled(process.env.LLM_API_KEY) || !enabled(process.env.LLM_MODEL))
    return res.json(missingKey);
  if (typeof req.body.text !== 'string' || req.body.text.length > 2000)
    return res.status(400).json({ error: 'invalid' });
  try {
    res.json(await refine(req.body.text, clock(req)));
  } catch {
    res.json({ available: false, message: 'unavailable' });
  }
});
