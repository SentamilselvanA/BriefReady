import { Router } from 'express';
import { analyze, analyzeReply, analyzeStream, health } from '../controllers/analyzeController.js';

const router = Router();

router.get('/health', health);
router.post('/analyze/stream', analyzeStream);
router.post('/analyze', analyze);
router.post('/analyze/reply', analyzeReply);

export default router;
