import { Router, Request, Response } from 'express';
import pool from '../config/database';
import analysisRoutes from './analysis.routes';

const router = Router();

// Analysis routes
router.use('/analysis', analysisRoutes);

// Hello World endpoint
router.get('/hello', async (_req: Request, res: Response) => {
    try {
        // Test database connection
        const result = await pool.query('SELECT NOW() as current_time');

        res.json({
            message: 'Hello World from QuickAIO Backend!',
            timestamp: new Date().toISOString(),
            database_connected: true,
            database_time: result.rows[0].current_time
        });
    } catch (error) {
        console.error('Database error:', error);
        res.status(500).json({
            message: 'Hello World from QuickAIO Backend!',
            timestamp: new Date().toISOString(),
            database_connected: false,
            error: 'Database connection failed'
        });
    }
});

// Health check endpoint
router.get('/health', async (_req: Request, res: Response) => {
    try {
        await pool.query('SELECT 1');
        res.json({
            status: 'healthy',
            database: 'connected',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(503).json({
            status: 'unhealthy',
            database: 'disconnected',
            timestamp: new Date().toISOString()
        });
    }
});

export default router;
