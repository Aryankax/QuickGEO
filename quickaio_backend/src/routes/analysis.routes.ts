import { Router, RequestHandler } from 'express';
import { startAnalysis, getAnalysisStatus, getUserAnalyses, cancelAnalysis, addManualQuery, deleteAnalysis, exportAnalysisPDF } from '../controllers/analysis.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticate as RequestHandler);

// Start a new analysis
router.post('/start', startAnalysis);

// Get analysis status by ID
router.get('/:id', getAnalysisStatus);

// Cancel an analysis
router.post('/:id/cancel', cancelAnalysis);

// Add manual query to an analysis
router.post('/:id/manual-query', addManualQuery);

// Delete an analysis
router.delete('/:id', deleteAnalysis);

// Export analysis as PDF
router.get('/:id/export', exportAnalysisPDF);

// Get all analyses for the current user
router.get('/', getUserAnalyses);

export default router;
