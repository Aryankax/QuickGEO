require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
});

async function runMigration() {
    const client = await pool.connect();
    try {
        console.log('Running manual_queries migration...');
        
        // Add manual_queries column
        await client.query(`
            ALTER TABLE analysis_results 
            ADD COLUMN IF NOT EXISTS manual_queries JSONB DEFAULT '[]'
        `);
        console.log('✓ Added manual_queries column');
        
        // Add llm column
        await client.query(`
            ALTER TABLE analysis_results 
            ADD COLUMN IF NOT EXISTS llm VARCHAR(50) DEFAULT 'gpt-4o'
        `);
        console.log('✓ Added llm column');
        
        // Verify
        const result = await client.query(`
            SELECT column_name, data_type, column_default 
            FROM information_schema.columns 
            WHERE table_name = 'analysis_results' 
            AND column_name IN ('manual_queries', 'llm')
        `);
        
        console.log('\nVerification:');
        result.rows.forEach(row => {
            console.log(`  ${row.column_name}: ${row.data_type} (default: ${row.column_default})`);
        });
        
        console.log('\n✅ Migration completed successfully!');
    } catch (error) {
        console.error('❌ Migration failed:', error);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
}

runMigration();
