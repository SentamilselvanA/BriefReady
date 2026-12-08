import { Router } from 'express';
import { analyze, analyzeReply, health } from '../controllers/analyzeController.js';

const router = Router();

router.get('/health', health);
router.post('/analyze', analyze);
router.post('/analyze/reply', analyzeReply);

export default router;
