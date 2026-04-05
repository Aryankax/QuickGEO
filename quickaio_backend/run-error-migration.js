import pool from './src/config/database.js';

async function runMigration() {
    try {
        console.log('Running migration: add_error_message_column');
        
        await pool.query(`
            ALTER TABLE analysis_results 
            ADD COLUMN IF NOT EXISTS error_message TEXT
        `);
        
        await pool.query(`
            COMMENT ON COLUMN analysis_results.error_message IS 'Error message if analysis failed'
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
