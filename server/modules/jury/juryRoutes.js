import { Router } from 'express';

import { createJuryReview, getOwnJuryVote, saveJuryVote } from './juryControllers.js';
import { readSession, requireRole } from '../auth/sessions.js';

const router = Router();
router.post('/reviews', readSession, requireRole('JURY', 'SUPERADMIN'), createJuryReview);
router.get('/votes/:nominationId', readSession, requireRole('JURY', 'SUPERADMIN'), getOwnJuryVote);
router.post('/votes', readSession, requireRole('JURY', 'SUPERADMIN'), saveJuryVote);

export default router
