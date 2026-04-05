-- Add query_results column to store query analysis results
ALTER TABLE analysis_results 
ADD COLUMN IF NOT EXISTS query_results JSONB DEFAULT '[]';

-- Add comment for documentation
COMMENT ON COLUMN analysis_results.query_results IS 'Query analysis results including rankings and coverage for each query';

-- Verify the column was added
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'analysis_results' 
AND column_name = 'query_results';
