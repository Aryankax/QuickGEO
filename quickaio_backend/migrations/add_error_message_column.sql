-- Add error_message column to analysis_results table
ALTER TABLE analysis_results 
ADD COLUMN IF NOT EXISTS error_message TEXT;

-- Add comment for documentation
COMMENT ON COLUMN analysis_results.error_message IS 'Error message if analysis failed';
