require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
});

async function checkAnalysisData() {
    try {
        const result = await pool.query(`
            SELECT id, website_url, status, 
                   niche_detection, 
                   geo_readiness,
                   manual_queries,
                   llm
            FROM analysis_results 
            WHERE status = 'completed'
            ORDER BY created_at DESC
            LIMIT 1
        `);
        
        if (result.rows.length > 0) {
            const analysis = result.rows[0];
            console.log('\n=== Latest Completed Analysis ===');
            console.log('ID:', analysis.id);
            console.log('Website:', analysis.website_url);
            console.log('Status:', analysis.status);
            console.log('LLM:', analysis.llm);
            console.log('\nNiche Detection:', JSON.stringify(analysis.niche_detection, null, 2));
            console.log('\nGEO Readiness:', JSON.stringify(analysis.geo_readiness, null, 2));
            console.log('\nManual Queries:', JSON.stringify(analysis.manual_queries, null, 2));
            console.log('=====================================\n');
        } else {
            console.log('\nNo completed analyses found\n');
        }
    } catch (error) {
        console.error('Error:', error);
    } finally {
        await pool.end();
    }
}

checkAnalysisData();
