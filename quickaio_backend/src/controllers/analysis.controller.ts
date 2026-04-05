import { Request, Response } from 'express';
import { OpenAIService, QueryResult } from '../services/openai.service';
import { ReportService } from '../services/report.service';
import pool from '../config/database';

const openaiService = new OpenAIService();
const reportService = new ReportService();

// Track cancelled analyses to prevent background processing
const cancelledAnalyses = new Map<number, boolean>();

// Helper function to extract company name from URL
function extractCompanyName(url: string): string {
    try {
        const hostname = new URL(url).hostname;
        // Remove www. and TLD
        return hostname
            .replace(/^www\./, '')
            .split('.')[0]
            .replace(/-/g, ' ')
            .split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    } catch {
        return 'Unknown Company';
    }
}

export const startAnalysis = async (req: Request, res: Response): Promise<any> => {
    try {
        let { website_url, region } = req.body;
        const userId = (req as any).user?.id;

        if (!website_url) {
            return res.status(400).json({ error: 'Website URL is required' });
        }

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        // Ensure website_url is a string
        website_url = String(website_url).trim();

        if (!website_url) {
            return res.status(400).json({ error: 'Website URL is required' });
        }

        // Default region to 'Global' if not provided
        region = region ? String(region).trim() : 'Global';

        // Normalize URL - add https:// if missing
        if (!website_url.startsWith('http://') && !website_url.startsWith('https://')) {
            website_url = 'https://' + website_url;
        }

        // Extract company name from URL
        const companyName = extractCompanyName(website_url);

        console.log(`[Analysis] Starting analysis for: ${website_url} (user: ${userId}, region: ${region})`);

        // Create analysis record with region
        const result = await pool.query(
            `INSERT INTO analysis_results (user_id, website_url, company_name, region, status, progress)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING id`,
            [userId, website_url, companyName, region, 'pending', 0]
        );

        const analysisId = result.rows[0].id;

        // Start async analysis process with region
        processAnalysis(analysisId, website_url, companyName, region).catch(error => {
            console.error(`[Analysis ${analysisId}] Fatal error:`, error);
        });

        res.json({
            message: 'Analysis started',
            analysisId,
            status: 'pending'
        });
    } catch (error) {
        console.error('[Analysis] Error starting analysis:', error);
        res.status(500).json({ error: 'Failed to start analysis' });
    }
};

export const getAnalysisStatus = async (req: Request, res: Response): Promise<any> => {
    try {
        const { id } = req.params;
        const userId = (req as any).user?.id;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const result = await pool.query(
            `SELECT id, user_id, website_url, company_name, region, status, progress, error_message, 
                    niche_detection, query_results, geo_readiness, manual_queries, llm,
                    created_at, completed_at
             FROM analysis_results 
             WHERE id = $1 AND user_id = $2`,
            [id, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Analysis not found' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error('[Analysis] Error fetching status:', error);
        res.status(500).json({ error: 'Failed to fetch analysis status' });
    }
};

export const getUserAnalyses = async (req: Request, res: Response): Promise<any> => {
    try {
        const userId = (req as any).user?.id;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const result = await pool.query(
            `SELECT id, website_url, company_name, region, status, progress, 
                    niche_detection, query_results, geo_readiness, manual_queries, llm,
                    created_at, completed_at
             FROM analysis_results 
             WHERE user_id = $1 
             ORDER BY created_at DESC`,
            [userId]
        );

        res.json(result.rows);
    } catch (error) {
        console.error('[Analysis] Error fetching user analyses:', error);
        res.status(500).json({ error: 'Failed to fetch analyses' });
    }
};

export const cancelAnalysis = async (req: Request, res: Response): Promise<any> => {
    try {
        const { id } = req.params;
        const userId = (req as any).user?.id;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        // Mark as cancelled
        cancelledAnalyses.set(parseInt(id), true);

        // Update database
        await pool.query(
            `UPDATE analysis_results 
             SET status = $1, error_message = $2, updated_at = CURRENT_TIMESTAMP 
             WHERE id = $3 AND user_id = $4`,
            ['cancelled', 'Analysis cancelled by user', id, userId]
        );

        res.json({ message: 'Analysis cancelled' });
    } catch (error) {
        console.error('[Analysis] Error cancelling analysis:', error);
        res.status(500).json({ error: 'Failed to cancel analysis' });
    }
};

// NEW: Delete an analysis
export const deleteAnalysis = async (req: Request, res: Response): Promise<any> => {
    try {
        const { id } = req.params;
        const userId = (req as any).user?.id;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const result = await pool.query(
            'DELETE FROM analysis_results WHERE id = $1 AND user_id = $2 RETURNING id',
            [id, userId]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Analysis not found' });
        }

        res.json({ message: 'Analysis deleted successfully' });
    } catch (error) {
        console.error('[Analysis] Error deleting analysis:', error);
        res.status(500).json({ error: 'Failed to delete analysis' });
    }
};

// NEW: Add manual query to an existing analysis
export const addManualQuery = async (req: Request, res: Response): Promise<any> => {
    try {
        const { id } = req.params;
        const { query } = req.body;
        const userId = (req as any).user?.id;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        if (!query) {
            return res.status(400).json({ error: 'Query is required' });
        }

        console.log(`[Manual Query] Analyzing query for analysis ${id}: "${query}"`);

        // Get the analysis
        const analysisResult = await pool.query(
            'SELECT company_name, query_results, region FROM analysis_results WHERE id = $1 AND user_id = $2',
            [id, userId]
        );

        if (analysisResult.rows.length === 0) {
            return res.status(404).json({ error: 'Analysis not found' });
        }

        const analysis = analysisResult.rows[0];
        const companyName = analysis.company_name;

        // Handle legacy and new structure
        let currentResults: any[] = [];
        const rawResults = analysis.query_results;

        if (rawResults) {
            if (Array.isArray(rawResults)) {
                currentResults = rawResults;
            } else if (rawResults.results) {
                currentResults = rawResults.results;
            }
        }

        // 1. Get AI Response
        const aiResponse = await openaiService.testPrompt(query);

        // 2. Get Ranking & Companies
        const rankingData = await openaiService.getRanking(aiResponse, companyName);

        // 3. Construct Result Object
        const newResult = {
            query,
            ranking: {
                query,
                rankings: rankingData.companiesMentioned.map(c => ({
                    rank: c.position,
                    name: c.name,
                    website: c.website,
                    logo: c.logo || null,
                    reason: `Mentioned at position ${c.position}`
                }))
            },
            coverage: {
                answers_query: rankingData.ranking ? 'Yes' : 'No',
                depth_score: rankingData.ranking ? 5 : 0,
                missing_elements: [],
                ai_citation_likelihood: rankingData.ranking ? 'High' : 'Low'
            },
            companyRank: rankingData.ranking,
            aiResponse: rankingData.aiResponseFormatted,
            is_manual: true
        };

        // 4. Update Results List - Add to TOP
        const updatedResultsList = [newResult, ...currentResults] as QueryResult[];

        // 5. Recalculate Stats
        const updatedStats = openaiService.calculateAggregateStats(updatedResultsList);

        // 6. Save to DB
        const payload = {
            stats: updatedStats,
            results: updatedResultsList
        };

        await pool.query(
            'UPDATE analysis_results SET query_results = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
            [JSON.stringify(payload), id]
        );

        res.json({
            success: true,
            result: newResult,
            stats: updatedStats
        });

    } catch (error) {
        console.error('[Manual Query] Error processing manual query:', error);
        res.status(500).json({ error: 'Failed to process manual query' });
    }
};

async function processAnalysis(
    analysisId: number,
    websiteUrl: string,
    companyName: string,
    region: string = 'Global'
) {
    try {
        console.log(`[Analysis ${analysisId}] Starting background processing...`);

        // Check if cancelled
        if (cancelledAnalyses.get(analysisId)) {
            console.log(`[Analysis ${analysisId}] Cancelled before starting`);
            return;
        }

        // Update status to processing
        await updateAnalysisStatus(analysisId, 'processing', 5);

        // Perform enhanced GEO analysis with region
        console.log(`[Analysis ${analysisId}] Starting enhanced GEO analysis: ${websiteUrl} (region: ${region})`);
        const enhancedResults = await openaiService.performEnhancedGeoAnalysis(
            websiteUrl,
            companyName,
            region,
            async (stage, progress) => {
                if (cancelledAnalyses.get(analysisId)) {
                    throw new Error('Analysis cancelled');
                }
                await updateAnalysisStatus(analysisId, 'processing', progress);
                console.log(`[Analysis ${analysisId}] ${stage}: ${progress}%`);
            },
            () => {
                return cancelledAnalyses.get(analysisId) || false;
            }
        );

        if (cancelledAnalyses.get(analysisId)) {
            console.log(`[Analysis ${analysisId}] Cancelled during processing`);
            return;
        }

        // Save results
        // Wrap query_results to include stats since we don't have a dedicated stats column
        // Structure: { stats: AnalysisStats, results: QueryResult[] }
        const queryResultsPayload = {
            stats: enhancedResults.stats,
            results: enhancedResults.queryResults
        };

        await pool.query(
            `UPDATE analysis_results 
             SET status = $1, 
                 progress = $2,
                 niche_detection = $3,
                 query_results = $4,
                 geo_readiness = $5,
                 completed_at = CURRENT_TIMESTAMP,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $6`,
            [
                'completed',
                100,
                JSON.stringify(enhancedResults.nicheDetection),
                JSON.stringify(queryResultsPayload),
                JSON.stringify(enhancedResults.geoReadiness),
                analysisId
            ]
        );

        console.log(`[Analysis ${analysisId}] ✅ Completed successfully`);

        // Clean up
        cancelledAnalyses.delete(analysisId);
    } catch (error: any) {
        console.error(`[Analysis ${analysisId}] ❌ Error:`, error);

        const errorMessage = error.message || 'Unknown error occurred';

        await pool.query(
            `UPDATE analysis_results 
             SET status = $1, error_message = $2, updated_at = CURRENT_TIMESTAMP 
             WHERE id = $3`,
            ['failed', errorMessage, analysisId]
        );

        // Clean up
        cancelledAnalyses.delete(analysisId);
    }
}


async function updateAnalysisStatus(analysisId: number, status: string, progress: number) {
    await pool.query(
        'UPDATE analysis_results SET status = $1, progress = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
        [status, progress, analysisId]
    );
}

// NEW: Export Analysis to PDF
export const exportAnalysisPDF = async (req: Request, res: Response): Promise<any> => {
    try {
        const { id } = req.params;
        const userId = (req as any).user?.id;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const result = await pool.query(
            `SELECT * FROM analysis_results WHERE id = $1 AND user_id = $2`,
            [id, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Analysis not found' });
        }

        const analysis = result.rows[0];
        const pdfBuffer = await reportService.generatePDF(analysis);

        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="analysis-report-${id}.pdf"`,
            'Content-Length': pdfBuffer.length
        });

        res.send(pdfBuffer);
    } catch (error) {
        console.error('[Analysis] Error exporting PDF:', error);
        res.status(500).json({ error: 'Failed to export PDF' });
    }
};
