-- Add new columns for enhanced GEO analysis
ALTER TABLE analysis_results 
ADD COLUMN IF NOT EXISTS niche_detection JSONB,
ADD COLUMN IF NOT EXISTS geo_readiness JSONB;

-- Add comment for documentation
COMMENT ON COLUMN analysis_results.niche_detection IS 'Niche detection results including primary niche, category, target audience, subtopics, and commercial intent';
COMMENT ON COLUMN analysis_results.geo_readiness IS 'GEO readiness scores including structure, FAQ, schema, and overall readiness scores';
