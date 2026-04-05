-- Add region column to analysis_results table
ALTER TABLE analysis_results 
ADD COLUMN IF NOT EXISTS region VARCHAR(100) DEFAULT 'Global';

-- Add comment for documentation
COMMENT ON COLUMN analysis_results.region IS 'Geographic region for analysis (e.g., United States, India, Global)';
