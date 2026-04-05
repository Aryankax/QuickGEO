const pool = require('./src/config/database').default;
const fs = require('fs');
const path = require('path');

async function runMigration() {
    try {
        console.log('Running region column migration...');
        
        const migrationSQL = fs.readFileSync(
            path.join(__dirname, 'migrations', 'add_region_column.sql'),
            'utf8'
        );
        
        await pool.query(migrationSQL);
        
        console.log('✅ Region column migration completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

runMigration();
