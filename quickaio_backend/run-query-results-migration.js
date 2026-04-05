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
        console.log('Running query_results migration...');
        
        // Add query_results column
        await client.query(`
            ALTER TABLE analysis_results 
            ADD COLUMN IF NOT EXISTS query_results JSONB DEFAULT '[]'
        `);
        console.log('✓ Added query_results column');
        
        // Verify
        const result = await client.query(`
            SELECT column_name, data_type, column_default 
            FROM information_schema.columns 
            WHERE table_name = 'analysis_results' 
            AND column_name = 'query_results'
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
