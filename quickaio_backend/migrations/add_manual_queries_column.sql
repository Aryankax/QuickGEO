-- Add manual_queries column to store user-added queries
ALTER TABLE analysis_results 
ADD COLUMN IF NOT EXISTS manual_queries JSONB DEFAULT '[]';

-- Add llm column to track which LLM was used
ALTER TABLE analysis_results 
ADD COLUMN IF NOT EXISTS llm VARCHAR(50) DEFAULT 'gpt-4o';

-- Verify the columns were added
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'analysis_results' 
AND column_name IN ('manual_queries', 'llm');
