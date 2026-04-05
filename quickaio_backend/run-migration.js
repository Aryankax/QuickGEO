const pool = require('./src/config/database').default;

async function runMigration() {
    try {
        console.log('Running migration: add_geo_analysis_columns');
        
        await pool.query(`
            ALTER TABLE analysis_results 
            ADD COLUMN IF NOT EXISTS niche_detection JSONB,
            ADD COLUMN IF NOT EXISTS geo_readiness JSONB
        `);
        
        console.log('✅ Migration completed successfully');
        await pool.end();
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

runMigration();
