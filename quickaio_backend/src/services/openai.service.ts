import OpenAI from 'openai';
import { scrapeWebsite, GeoPageData } from './webScraper.service';

export interface PromptGenerationResult {
    prompts: string[];
    rawResponse: string;
}

function optimizeGeoData(data: GeoPageData) {
    return {
        url: data.url,
        metadata: data.metadata,
        sections: data.sections?.map((s: any) => ({
            heading: s.heading,
            summary: s.content?.slice(0, 600)
        })),
        faq: data.faq,
        schema: data.schema,
        contentScore: data.contentScore
    };
}

export interface CompanyMention {
    name: string;
    position: number;
    logo?: string; // URL to company logo
    website?: string; // Company website
}

export interface RankingResult {
    prompt: string;
    aiResponse: string;
    aiResponseFormatted: string; // Markdown formatted response
    ranking: number | null; // null if company not mentioned
    rankingText: string;
    companiesMentioned: CompanyMention[]; // All companies mentioned in response
    sources: string[]; // Source links if available
}

// New GEO Analysis Interfaces
export interface NicheDetectionResult {
    primary_niche: string;
    category: string;
    target_audience: string;
    subtopics: string[];
    commercial_intent: string;
}

export interface QueryGenerationResult {
    queries: string[];
}

export interface RankingEntry {
    rank: number;
    name: string;
    website: string;
    logo?: string | null;
    reason: string;
}

export interface QueryRankingResult {
    query: string;
    rankings: RankingEntry[];
}

export interface CoverageResult {
    answers_query: string;
    depth_score: number;
    missing_elements: string[];
    ai_citation_likelihood: string;
}

export interface GeoReadinessResult {
    structure_score: number;
    faq_score: number;
    schema_score: number;
    geo_readiness_score: number;
}

export interface AnalysisStats {
    aiVisibilityScore: number;
    searchVisibilityScore: number;
    topRankingsCount: number; // Top 5
    top3RankingsCount: number;
    aiAnswerShare: number;
    avgRanking: number;
    totalQueries: number;
}

export interface QueryResult {
    query: string;
    ranking: QueryRankingResult;
    coverage: CoverageResult;
    companyRank: number | null;
    aiResponse: string;
}

export interface EnhancedAnalysisResult {
    nicheDetection: NicheDetectionResult;
    queries: string[];
    queryResults: QueryResult[];
    geoReadiness: GeoReadinessResult;
    stats: AnalysisStats;
}

export class OpenAIService {
    private openai: OpenAI;

    constructor() {
        this.openai = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY
        });
    }

    /**
     * Scrape website and generate 50 prompts using GPT-4o-mini
     */
    async generatePromptsFromScrapedData(
        websiteUrl: string,
        companyName: string,
        region: string = 'India'
    ): Promise<PromptGenerationResult> {
        try {
            console.log('[OpenAI] Starting prompt generation from scraped data...');
            console.log('[OpenAI] Website URL:', websiteUrl);
            console.log('[OpenAI] Company:', companyName);
            console.log('[OpenAI] Region:', region);

            // Scrape the website
            console.log('[OpenAI] Scraping website...');
            const scrapedData = await scrapeWebsite(websiteUrl);
            console.log('[OpenAI] Scraped', scrapedData.length, 'pages');

            // Log scraped data details
            console.log('[OpenAI] Scraped data summary:');
            scrapedData.forEach((page, index) => {
                console.log(`  Page ${index + 1}:`, {
                    url: page.url,
                    title: page.metadata?.title || 'No title',
                    sectionsCount: page.sections?.length || 0,
                    faqCount: page.faq?.length || 0,
                    schemaCount: page.schema?.length || 0,
                    contentScore: page.contentScore
                });
            });
            console.log('[OpenAI] Full scraped data:', JSON.stringify(scrapedData, null, 2));

            // Format scraped data into a structured text format
            const formattedData = this.formatScrapedData(scrapedData);
            console.log('[OpenAI] Formatted data length:', formattedData.length, 'characters');

            // Create the prompt with the scraped data
            const systemPrompt = this.getPromptGenerationPrompt(companyName, region);
            const userPrompt = `Here is the website data to analyze:\n\n${formattedData}`;

            // Call GPT-4o-mini directly
            console.log('[OpenAI] Calling GPT-4o-mini...');
            const completion = await this.openai.chat.completions.create({
                model: 'gpt-4o-mini',
                messages: [
                    {
                        role: 'system',
                        content: systemPrompt
                    },
                    {
                        role: 'user',
                        content: userPrompt
                    }
                ],
                temperature: 0.7
            });

            const rawResponse = completion.choices[0]?.message?.content || '';
            console.log('[OpenAI] Response length:', rawResponse.length, 'characters');

            // Parse the prompts from the response
            console.log('[OpenAI] Parsing prompts...');
            const prompts = this.parsePrompts(rawResponse);
            console.log('[OpenAI] Parsed', prompts.length, 'prompts');

            console.log('[OpenAI] Prompt generation completed successfully!');
            return {
                prompts,
                rawResponse
            };
        } catch (error) {
            console.error('[OpenAI] Error generating prompts:', error);
            if (error instanceof Error) {
                console.error('[OpenAI] Error message:', error.message);
                console.error('[OpenAI] Error stack:', error.stack);
            }
            throw error;
        }
    }

    /**
     * Format scraped data into a structured text format for OpenAI
     */
    private formatScrapedData(scrapedData: GeoPageData[]): string {
        let formatted = '';

        scrapedData.forEach((page, index) => {
            formatted += `\n\n=== PAGE ${index + 1}: ${page.url} ===\n\n`;

            // Metadata
            formatted += `METADATA:\n`;
            formatted += `Title: ${page.metadata.title}\n`;
            formatted += `Description: ${page.metadata.description}\n`;
            if (page.metadata.canonical) {
                formatted += `Canonical: ${page.metadata.canonical}\n`;
            }
            if (page.metadata.ogTags && Object.keys(page.metadata.ogTags).length > 0) {
                formatted += `Open Graph Tags:\n`;
                Object.entries(page.metadata.ogTags).forEach(([key, value]) => {
                    formatted += `  ${key}: ${value}\n`;
                });
            }

            // Sections
            if (page.sections && page.sections.length > 0) {
                formatted += `\nCONTENT SECTIONS:\n`;
                page.sections.forEach((section, idx) => {
                    formatted += `\n${idx + 1}. ${section.heading} (H${section.level})\n`;
                    if (section.content && section.content.length > 0) {
                        section.content.forEach((paragraph: string) => {
                            formatted += `   ${paragraph}\n`;
                        });
                    }
                });
            }

            // FAQ
            if (page.faq && page.faq.length > 0) {
                formatted += `\nFAQ:\n`;
                page.faq.forEach((faqItem, idx) => {
                    formatted += `\nQ${idx + 1}: ${faqItem.question}\n`;
                    formatted += `A${idx + 1}: ${faqItem.answer}\n`;
                });
            }

            // Schema
            if (page.schema && page.schema.length > 0) {
                formatted += `\nSTRUCTURED DATA (Schema.org):\n`;
                page.schema.forEach((schemaItem, idx) => {
                    formatted += `Schema ${idx + 1}: ${JSON.stringify(schemaItem, null, 2)}\n`;
                });
            }

            formatted += `\nContent Score: ${page.contentScore}\n`;
        });

        return formatted;
    }

    /**
     * Test a single prompt and get AI response
     */
    async testPrompt(prompt: string): Promise<string> {
        try {
            const completion = await this.openai.chat.completions.create({
                model: 'gpt-4o-mini',
                messages: [
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                temperature: 0.7
            });

            return completion.choices[0]?.message?.content || '';
        } catch (error) {
            console.error('Error testing prompt:', error);
            throw error;
        }
    }

    /**
     * Get ranking and extract all companies mentioned in AI response
     */
    async getRanking(aiResponse: string, companyName: string): Promise<{
        ranking: number | null;
        rankingText: string;
        companiesMentioned: CompanyMention[];
        aiResponseFormatted: string;
        sources: string[];
    }> {
        try {
            // Extract companies and rankings from the response
            const companiesPrompt = `Analyze the following AI response and extract ALL companies/products mentioned along with their positions.

For each company mentioned, provide:
1. Company name
2. Position/ranking in the list (1 for first, 2 for second, etc.)
3. Official website URL (if you know it)

Format your response as JSON array:
[
  {"name": "Company Name", "position": 1, "website": "https://example.com"},
  {"name": "Another Company", "position": 2, "website": "https://another.com"}
]

If no companies are mentioned, return an empty array: []

AI Response to analyze:
${aiResponse}`;

            const companiesCompletion = await this.openai.chat.completions.create({
                model: 'gpt-4o-mini',
                messages: [{ role: 'user', content: companiesPrompt }],
                temperature: 0
            });

            let companiesMentioned: CompanyMention[] = [];
            try {
                const companiesText = companiesCompletion.choices[0]?.message?.content?.trim() || '[]';
                const jsonMatch = companiesText.match(/\[[\s\S]*\]/);
                if (jsonMatch) {
                    const companiesData = JSON.parse(jsonMatch[0]);
                    companiesMentioned = companiesData.map((c: any) => {
                        let logo: string | undefined = undefined;

                        if (c.website) {
                            try {
                                const hostname = new URL(c.website).hostname;
                                // Use Google's favicon service - more reliable than Clearbit
                                logo = `https://www.google.com/s2/favicons?domain=${hostname}&sz=128`;
                            } catch (urlError) {
                                console.warn(`Invalid website URL for ${c.name}:`, c.website);
                            }
                        }

                        return {
                            name: c.name,
                            position: c.position,
                            website: c.website,
                            logo
                        };
                    });
                }
            } catch (parseError) {
                console.error('Error parsing companies:', parseError);
            }

            // Find target company ranking
            const targetCompany = companiesMentioned.find(
                c => c.name.toLowerCase().includes(companyName.toLowerCase()) ||
                    companyName.toLowerCase().includes(c.name.toLowerCase())
            );
            const ranking = targetCompany?.position || null;
            const rankingText = ranking ? `#${ranking}` : 'Not mentioned';

            // Format response in markdown
            const formattedResponse = await this.formatResponseAsMarkdown(aiResponse, companiesMentioned);

            // Extract source links
            const sources = this.extractSourceLinks(aiResponse);

            return {
                ranking,
                rankingText,
                companiesMentioned,
                aiResponseFormatted: formattedResponse,
                sources
            };
        } catch (error) {
            console.error('Error getting ranking:', error);
            return {
                ranking: null,
                rankingText: 'Error',
                companiesMentioned: [],
                aiResponseFormatted: aiResponse,
                sources: []
            };
        }
    }

    /**
     * Format AI response as markdown with company highlights
     */
    private async formatResponseAsMarkdown(response: string, companies: CompanyMention[]): Promise<string> {
        let formatted = response;

        // Highlight company names with bold
        companies.forEach(company => {
            const regex = new RegExp(`\\b${company.name}\\b`, 'gi');
            formatted = formatted.replace(regex, `**${company.name}**`);
        });

        // Add line breaks for better readability
        formatted = formatted.replace(/\. /g, '.\n\n');

        // Format numbered lists
        formatted = formatted.replace(/(\d+)\.\s+/g, '\n$1. ');

        return formatted.trim();
    }

    /**
     * Extract source links from AI response
     */
    private extractSourceLinks(response: string): string[] {
        const urlRegex = /https?:\/\/[^\s\)]+/g;
        const matches = response.match(urlRegex) || [];
        return [...new Set(matches)]; // Remove duplicates
    }

    /**
     * Test all prompts and get rankings (with increased parallel processing)
     */
    async testAllPrompts(
        prompts: string[],
        companyName: string,
        onProgress?: (current: number, total: number) => void,
        shouldCancel?: () => boolean
    ): Promise<RankingResult[]> {
        const results: RankingResult[] = [];
        const batchSize = 15; // Increased from 5 to 15 for faster processing

        for (let i = 0; i < prompts.length; i += batchSize) {
            // Check if we should cancel before processing next batch
            if (shouldCancel && shouldCancel()) {
                console.log('[OpenAI] Analysis cancelled, stopping prompt testing');
                throw new Error('Analysis cancelled');
            }

            const batch = prompts.slice(i, Math.min(i + batchSize, prompts.length));

            const batchResults = await Promise.all(
                batch.map(async (prompt) => {
                    try {
                        // Check cancellation before each prompt
                        if (shouldCancel && shouldCancel()) {
                            throw new Error('Analysis cancelled');
                        }

                        // Get AI response for the prompt
                        const aiResponse = await this.testPrompt(prompt);

                        // Get ranking and extract companies
                        const {
                            ranking,
                            rankingText,
                            companiesMentioned,
                            aiResponseFormatted,
                            sources
                        } = await this.getRanking(aiResponse, companyName);

                        return {
                            prompt,
                            aiResponse,
                            aiResponseFormatted,
                            ranking,
                            rankingText,
                            companiesMentioned,
                            sources
                        };
                    } catch (error) {
                        // If it's a cancellation error, propagate it
                        if (error instanceof Error && error.message === 'Analysis cancelled') {
                            throw error;
                        }
                        console.error(`Error processing prompt: ${prompt}`, error);
                        return {
                            prompt,
                            aiResponse: 'Error',
                            aiResponseFormatted: 'Error processing this prompt',
                            ranking: null,
                            rankingText: 'Error',
                            companiesMentioned: [],
                            sources: []
                        };
                    }
                })
            );

            results.push(...batchResults);

            // Report progress
            if (onProgress) {
                onProgress(results.length, prompts.length);
            }

            // Reduced delay between batches (500ms instead of 1000ms)
            if (i + batchSize < prompts.length) {
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }

        return results;
    }

    /**
     * Generate the prompt for prompt generation
     */
    private getPromptGenerationPrompt(companyName: string, region: string): string {
        return `You are an expert in Search Behavior Analysis, Generative Engine Optimization (GEO), and AI Information Retrieval.

Context

CompanyName: ${companyName}
Region / Target Market: India

You are given the homepage metadata and source code of a B2B SaaS website operating in the government tender discovery, analysis, and bid preparation domain.

Your task is to:

Deeply analyze the provided metadata and homepage source code to fully understand:

The problem space being addressed

The services and workflows offered

The target users (e.g. MSMEs, enterprises, procurement teams)

The real-world use cases and pain points

Based strictly on real user intent and natural query behavior, generate the Top 50 prompts that users actually type into LLMs (ChatGPT, Gemini, Claude, Perplexity, etc.) when looking for solutions in this domain.

Critical Rules (Very Important)

❌ Do NOT mention any company name, brand name, or product name

❌ Do NOT write prompts as marketing queries

❌ Do NOT include vendor-specific comparisons

✅ Prompts must be generic, domain-level, user-typed queries

✅ Prompts should reflect how users naturally ask questions, not how companies describe themselves

✅ Include beginner, intermediate, and advanced intent levels

✅ Prompts must be suitable for AIO / GEO auditing and answer-visibility testing

Output Format (Strict)

Provide exactly 50 prompts

Use a numbered list from 1 to 50

Each item must be a single user prompt

Each prompt must be on a new line in this format:
1. [prompt]

❌ No headings

❌ No explanations

❌ No summaries

❌ No extra text before or after the list

Begin the analysis only after fully understanding the homepage metadata and source code.`;
    }

    /**
     * Parse prompts from AI response
     */
    private parsePrompts(response: string): string[] {
        const lines = response.split('\n');
        const prompts: string[] = [];

        for (const line of lines) {
            // Match lines that start with a number followed by a period or parenthesis
            const match = line.match(/^\d+[\.)]\s*(.+)$/);
            if (match && match[1]) {
                prompts.push(match[1].trim());
            }
        }

        // If we didn't find 50 prompts, try alternative parsing
        if (prompts.length < 50) {
            const alternativePrompts = response
                .split(/\n/)
                .filter(line => line.trim().length > 20)
                .map(line => line.replace(/^\d+[\.)]\s*/, '').trim())
                .filter(line => line.length > 0);

            return alternativePrompts.slice(0, 50);
        }

        return prompts.slice(0, 50);
    }

    // ==================== NEW GEO ANALYSIS METHODS ====================

    /**
     * Helper function to add timeout to async operations
     */
    private async withTimeout<T>(
        promise: Promise<T>,
        timeoutMs: number,
        errorMessage: string
    ): Promise<T> {
        return Promise.race([
            promise,
            new Promise<T>((_, reject) =>
                setTimeout(() => reject(new Error(errorMessage)), timeoutMs)
            )
        ]);
    }

    /**
     * Comprehensive GEO analysis using the new multi-stage approach
     */
    async performEnhancedGeoAnalysis(
        websiteUrl: string,
        companyName: string,
        region: string = 'Global',
        onProgress?: (stage: string, progress: number) => void,
        checkCancellation?: () => boolean
    ): Promise<EnhancedAnalysisResult> {
        try {
            console.log('[GEO Analysis] Starting enhanced analysis for:', websiteUrl, 'Region:', region);

            // Check for cancellation
            if (checkCancellation?.()) {
                throw new Error('Analysis cancelled by user');
            }

            // Stage 1: Scrape website
            onProgress?.('Scraping website', 10);
            let scrapedData;
            try {
                scrapedData = await scrapeWebsite(websiteUrl);
                console.log('[GEO Analysis] Scraped', scrapedData.length, 'pages');
            } catch (error) {
                console.error('[GEO Analysis] Scraping error:', error);
                throw new Error('Failed to scrape website. Please check the URL and try again.');
            }

            if (!scrapedData || scrapedData.length === 0) {
                throw new Error('No data could be extracted from the website');
            }

            // Use the first page (homepage) for primary analysis
            const primaryPage = scrapedData[0];

            // Check for cancellation
            if (checkCancellation?.()) {
                throw new Error('Analysis cancelled by user');
            }

            // Stage 2: Niche Detection
            onProgress?.('Detecting niche', 20);
            let nicheDetection;
            try {
                nicheDetection = await this.detectNiche(primaryPage);
                console.log('[GEO Analysis] Niche detected:', nicheDetection.primary_niche);
            } catch (error) {
                console.error('[GEO Analysis] Niche detection error:', error);
                throw new Error('Failed to detect niche. OpenAI API error: ' + (error instanceof Error ? error.message : 'Unknown error'));
            }

            // Check for cancellation
            if (checkCancellation?.()) {
                throw new Error('Analysis cancelled by user');
            }

            // Stage 3: Generate Queries
            onProgress?.('Generating queries', 30);
            let queries;
            try {
                queries = await this.generateQueries(nicheDetection, region);
                console.log('[GEO Analysis] Generated', queries.length, 'queries for region:', region);
            } catch (error) {
                console.error('[GEO Analysis] Query generation error:', error);
                throw new Error('Failed to generate queries. OpenAI API error: ' + (error instanceof Error ? error.message : 'Unknown error'));
            }

            if (!queries || queries.length === 0) {
                throw new Error('No queries were generated');
            }

            // Check for cancellation
            if (checkCancellation?.()) {
                throw new Error('Analysis cancelled by user');
            }

            // Stage 4: Analyze each query (ranking + coverage) with region
            onProgress?.('Analyzing queries', 40);
            let queryResults;
            try {
                queryResults = await this.analyzeQueries(queries, primaryPage, companyName, region, onProgress, checkCancellation);
                console.log('[GEO Analysis] Analyzed', queryResults.length, 'queries');
            } catch (error) {
                if (error instanceof Error && error.message === 'Analysis cancelled by user') {
                    throw error;
                }
                console.error('[GEO Analysis] Query analysis error:', error);
                throw new Error('Failed to analyze queries. OpenAI API error: ' + (error instanceof Error ? error.message : 'Unknown error'));
            }

            // Check for cancellation
            if (checkCancellation?.()) {
                throw new Error('Analysis cancelled by user');
            }

            // Stage 5: GEO Readiness
            onProgress?.('Evaluating GEO readiness', 90);
            let geoReadiness;
            try {
                geoReadiness = await this.evaluateGeoReadiness(primaryPage);
                console.log('[GEO Analysis] GEO readiness score:', geoReadiness.geo_readiness_score);
            } catch (error) {
                console.error('[GEO Analysis] GEO readiness error:', error);
                throw new Error('Failed to evaluate GEO readiness. OpenAI API error: ' + (error instanceof Error ? error.message : 'Unknown error'));
            }

            // Calculate Aggregate Stats
            const stats = this.calculateAggregateStats(queryResults);

            onProgress?.('Complete', 100);

            return {
                nicheDetection,
                queries,
                queryResults,
                geoReadiness,
                stats
            };
        } catch (error) {
            console.error('[GEO Analysis] Error:', error);
            // Re-throw with more context if it's not already a user-friendly error
            if (error instanceof Error) {
                if (error.message.includes('cancelled') ||
                    error.message.includes('Failed to') ||
                    error.message.includes('OpenAI API error')) {
                    throw error;
                }
                throw new Error('Analysis failed: ' + error.message);
            }
            throw new Error('Analysis failed due to an unexpected error');
        }
    }

    /**
     * Calculate aggregate statistics from query results
     */
    public calculateAggregateStats(queryResults: QueryResult[]): AnalysisStats {
        const totalQueries = queryResults.length;
        const rankedResults = queryResults.filter(r => r.companyRank !== null);
        const top5Results = queryResults.filter(r => r.companyRank && r.companyRank <= 5);
        const top3Results = queryResults.filter(r => r.companyRank && r.companyRank <= 3);
        const rank1Results = queryResults.filter(r => r.companyRank === 1);

        const visibilityRate = totalQueries > 0 ? (rankedResults.length / totalQueries) * 100 : 0;
        const aiAnswerShare = totalQueries > 0 ? (rank1Results.length / totalQueries) * 100 : 0;

        const avgRanking = rankedResults.length > 0
            ? (rankedResults.reduce((sum, r) => sum + (r.companyRank || 0), 0) / rankedResults.length)
            : 0;

        return {
            aiVisibilityScore: Math.round(visibilityRate),
            searchVisibilityScore: Math.round(visibilityRate),
            topRankingsCount: top5Results.length,
            top3RankingsCount: top3Results.length,
            aiAnswerShare: Math.round(aiAnswerShare * 10) / 10,
            avgRanking: Math.round(avgRanking * 10) / 10,
            totalQueries
        };
    }

    /**
     * Stage 1: Detect niche and subtopics
     */
    private async detectNiche(geoData: GeoPageData): Promise<NicheDetectionResult> {
        const prompt = this.buildNicheDetectionPrompt(geoData);

        const completion = await this.withTimeout(
            this.openai.chat.completions.create({
                model: 'gpt-4o-mini',
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.3,
                response_format: { type: 'json_object' }
            }),
            60000, // 60 second timeout
            'Niche detection timed out after 60 seconds'
        );

        const response = completion.choices[0]?.message?.content || '{}';
        return JSON.parse(response);
    }

    /**
     * Stage 2: Generate queries based on niche
     */
    private async generateQueries(nicheResult: NicheDetectionResult, region: string = 'Global'): Promise<string[]> {
        const prompt = this.buildQueryGenerationPrompt(nicheResult, region);

        const completion = await this.openai.chat.completions.create({
            model: 'gpt-4.1-nano',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3,
            response_format: { type: 'json_object' }
        });

        const response = completion.choices[0]?.message?.content || '{"queries":[]}';
        const result: QueryGenerationResult = JSON.parse(response);
        return result.queries.slice(0, 50);
    }

    /**
     * Stage 3: Analyze queries (ranking + coverage)
     */
    private async analyzeQueries(
        queries: string[],
        geoData: GeoPageData,
        companyName: string,
        region: string = 'Global',
        onProgress?: (stage: string, progress: number) => void,
        checkCancellation?: () => boolean
    ): Promise<QueryResult[]> {
        const results = [];
        const batchSize = 10;

        for (let i = 0; i < queries.length; i += batchSize) {
            // Check for cancellation before each batch
            if (checkCancellation?.()) {
                throw new Error('Analysis cancelled by user');
            }

            const batch = queries.slice(i, Math.min(i + batchSize, queries.length));

            const batchResults = await Promise.all(
                batch.map(async (query) => {
                    try {
                        // Get ranking and coverage in parallel
                        const [rankingResult, coverage] = await Promise.all([
                            this.runQueryAndExtractRanking(query, region),
                            this.getCoverageForQuery(query, geoData)
                        ]);

                        // Find company rank
                        // Helper to clean URL for comparison
                        const cleanUrl = (url: string) => {
                            try {
                                return new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace(/^www\./, '').toLowerCase();
                            } catch {
                                return url.toLowerCase();
                            }
                        };
                        const targetDomain = cleanUrl(geoData.url);

                        // Find company rank
                        const companyRank = rankingResult.ranking.rankings.find(r => {
                            const nameMatch = r.name.toLowerCase().includes(companyName.toLowerCase()) ||
                                companyName.toLowerCase().includes(r.name.toLowerCase());

                            // Check website match if website is available
                            const websiteMatch = r.website ? cleanUrl(r.website) === targetDomain : false;

                            return nameMatch || websiteMatch;
                        })?.rank || null;

                        return {
                            query,
                            ranking: rankingResult.ranking,
                            coverage,
                            companyRank,
                            aiResponse: rankingResult.originalResponse
                        };
                    } catch (error) {
                        console.error(`Error analyzing query: ${query}`, error);
                        // Return partial result instead of failing completely
                        return {
                            query,
                            ranking: { query, rankings: [] },
                            coverage: {
                                answers_query: 'Error',
                                depth_score: 0,
                                missing_elements: ['Analysis failed'],
                                ai_citation_likelihood: 'Low'
                            },
                            companyRank: null,
                            aiResponse: 'Error'
                        };
                    }
                })
            );

            results.push(...batchResults);

            // Update progress
            const progress = 40 + Math.floor((results.length / queries.length) * 50);
            onProgress?.('Analyzing queries', progress);

            // Small delay between batches
            if (i + batchSize < queries.length) {
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }

        return results;
    }

    /**
     * Map region name to ISO country code for search optimization
     */
    private getCountryCode(region: string): string {
        const regionMap: Record<string, string> = {
            Global: "US",
            India: "IN",
            USA: "US",
            "United States": "US",
            UK: "GB",
            "United Kingdom": "GB",
            Canada: "CA",
            Australia: "AU",
            Germany: "DE",
            France: "FR",
            Brazil: "BR",
            Italy: "IT",
            Spain: "ES",
            Japan: "JP",
            Singapore: "SG",
            UAE: "AE",
            Dubai: "AE"
        };

        return regionMap[region] ?? "US";
    }

    /**
     * Get ranking for a single query
     */
    private async runQueryAndExtractRanking(
        query: string,
        region: string = "Global"
    ): Promise<{
        originalResponse: string;
        ranking: QueryRankingResult;
    }> {
        try {
            const answerPrompt = this.buildAnswerGenerationPrompt(query, region);

            // STEP 1 — GPT-5 with web search
            const answerResponse = await this.openai.responses.create({
                model: "gpt-5",
                input: answerPrompt,
                tools: [{ type: "web_search" }]
            });

            const originalResponse = answerResponse.output_text ?? "";

            // STEP 2 — Extract ranking (force strict JSON via prompt)
            // STEP 2 — Extract ranking (force strict JSON via prompt)
            const rankingPrompt = `
Extract ALL rankings and mentioned tools/companies/websites from the text below.

For each mention, you MUST provide:
- rank: The order of appearance or explicit ranking (1, 2, 3...)
- name: The company or product name
- website: The website URL (e.g. "example.com"). If not explicitly mentioned, try to infer it from the name.
- reason: Brief context on why it was mentioned or how it was described

Return strictly valid JSON:

{
  "query": "${query}",
  "rankings": [
    {
      "rank": 1,
      "name": "",
      "website": "",
      "reason": ""
    }
  ]
}

If none found, return:

{
  "query": "${query}",
  "rankings": []
}

No extra text.

Text:
${originalResponse}
`;

            const rankingResponse = await this.openai.responses.create({
                model: "gpt-4o-mini",
                input: rankingPrompt,
                temperature: 0
            });

            const rankingText = rankingResponse.output_text ?? "";

            let parsed: QueryRankingResult;

            try {
                parsed = JSON.parse(rankingText);
            } catch {
                parsed = { query, rankings: [] };
            }

            return {
                originalResponse,
                ranking: parsed
            };
        } catch (error) {
            console.error("Ranking pipeline error:", error);

            return {
                originalResponse: "",
                ranking: { query, rankings: [] }
            };
        }
    }



    /**
     * Get coverage analysis for a query
     */
    private async getCoverageForQuery(query: string, geoData: GeoPageData): Promise<CoverageResult> {
        const prompt = this.buildCoveragePrompt(query, geoData);

        const completion = await this.openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3,
            response_format: { type: 'json_object' }
        });

        const response = completion.choices[0]?.message?.content || '{"answers_query":"No","depth_score":0,"missing_elements":[],"ai_citation_likelihood":"Low"}';
        return JSON.parse(response);
    }

    /**
     * Stage 4: Evaluate GEO readiness
     */
    private async evaluateGeoReadiness(geoData: GeoPageData): Promise<GeoReadinessResult> {
        const prompt = this.buildGeoReadinessPrompt(geoData);

        const completion = await this.openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3,
            response_format: { type: 'json_object' }
        });

        const response = completion.choices[0]?.message?.content || '{"structure_score":0,"faq_score":0,"schema_score":0,"geo_readiness_score":0}';
        return JSON.parse(response);
    }

    // ==================== PROMPT BUILDERS ====================

    private buildNicheDetectionPrompt(geoData: GeoPageData): string {
        const data = optimizeGeoData(geoData);

        return `You are a senior market intelligence analyst.

Analyze the structured website data provided.

Your task is to classify the website with precision.

Rules:
- Be objective and strict.
- Use short, precise phrases.
- Do NOT explain reasoning.
- Output MUST be valid JSON.
- No text outside JSON.
- Do not hallucinate data not present.

Determine:

1. Primary niche (clear, specific, one sentence max 15 words)
2. Core product/service category (single label)
3. Target audience (primary buyer persona)
4. 8-12 highly searchable subtopics (realistic search themes)
5. Commercial intent level:
   - High → clear buying intent
   - Medium → mixed informational & buying
   - Low → mostly educational

Return ONLY this JSON:

{
  "primary_niche": "",
  "category": "",
  "target_audience": "",
  "subtopics": [],
  "commercial_intent": ""
}

Website Data:
${JSON.stringify(data)}`;
    }


    private buildQueryGenerationPrompt(
        nicheResult: NicheDetectionResult,
        region: string = 'Global'
    ): string {

        return `You are an expert search behavior analyst.

Context:

Primary niche: ${nicheResult.primary_niche}
Category: ${nicheResult.category}
Subtopics: ${JSON.stringify(nicheResult.subtopics)}
Target audience: ${nicheResult.target_audience}
Commercial intent: ${nicheResult.commercial_intent}
Region: ${region}

Task:
Generate EXACTLY 50 unique, realistic, high-intent search queries.

Requirements:
- No duplicates.
- Natural human phrasing.
- Mix of:
  - Informational
  - Transactional
  - Comparison (include "vs")
  - Commercial ("best", "top", "pricing", "review", "alternatives")
  - Problem-solving queries
- At least 15 must show strong buying/commercial intent.
- Use terminology specific to ${region}.
- Avoid overly generic queries.
- Each query must feel like something a real buyer would type.

Return ONLY valid JSON:

{
  "queries": []
}`;
    }


    private buildRankingExtractionPrompt(
        query: string,
        aiResponse: string
    ): string {

        return `You are extracting brand and platform mentions from a generative AI response.

User Query:
"${query}"

AI Response:
"""
${aiResponse}
"""

Your task:
Extract ALL companies, tools, SaaS platforms, or websites explicitly mentioned.

STRICT RULES:
- Preserve EXACT order of first appearance.
- Do NOT re-rank.
- Rank = first time mentioned.
- Ignore repeated mentions after first.
- Only extract real identifiable entities.
- Do NOT invent websites.
- If website is not clearly identifiable, return null.
- Extract logo URL if explicitly available (e.g. in markdown image syntax or citation metadata). Otherwise return null.

Return ONLY valid JSON:

{
  "query": "${query}",
  "rankings": [
    {
      "rank": 1,
      "name": "",
      "website": "",
      "logo": null,
      "reason": ""
    }
  ]
}

If none found:

{
  "query": "${query}",
  "rankings": []
}

No commentary.`;
    }




    private buildCoveragePrompt(query: string, geoData: GeoPageData): string {
        const data = optimizeGeoData(geoData);

        return `You are evaluating if a website would be cited in a generative AI answer.

User Query:
"${query}"

Website Data:
${JSON.stringify(data)}

Evaluate STRICTLY:

1. Does the content directly answer the query?
   - Yes → clearly comprehensive
   - Partial → partially covers
   - No → weak or unrelated

2. Depth score (0-5)
   0 = irrelevant
   3 = moderate coverage
   5 = highly authoritative & comprehensive

3. Missing critical elements (if any)

4. Likelihood of AI citation:
   - High → strong structured answer + authority
   - Medium → decent but not dominant
   - Low → unlikely to be cited

Be realistic. Do not over-score.

Return ONLY valid JSON:

{
  "answers_query": "",
  "depth_score": 0,
  "missing_elements": [],
  "ai_citation_likelihood": ""
}`;
    }


    private buildGeoReadinessPrompt(geoData: GeoPageData): string {
        const data = optimizeGeoData(geoData);

        return `You are auditing a website for Generative Engine Optimization (GEO).

Website Data:
${JSON.stringify(data)}

Score STRICTLY from 0-5:

1. Structure quality
   - Headings hierarchy
   - Clear topical sections
   - Internal linking

2. FAQ optimization
   - Clear question-answer format
   - Direct answer blocks

3. Schema markup effectiveness
   - FAQ schema
   - Organization schema
   - Article schema
   - Structured metadata

4. Overall GEO readiness
   - Likelihood AI systems can parse and cite content

Scoring scale:
0 = absent
3 = average
5 = highly optimized

Return ONLY valid JSON:

{
  "structure_score": 0,
  "faq_score": 0,
  "schema_score": 0,
  "geo_readiness_score": 0
}`;
    }


    private buildAnswerGenerationPrompt(query: string, region: string): string {
        return `You are a helpful AI assistant responding naturally to a user.

User Query:
"${query}"

Region:
${region}

Instructions:

- Write a comprehensive, natural answer.
- If recommending tools/platforms:
  - List them in logical relevance order.
  - Include short description.
  - Include website if commonly known.
- Avoid robotic formatting.
- Avoid disclaimers.
- Avoid mentioning analysis.
- Sound like a real AI assistant (ChatGPT-style).
- Be region-aware for terminology and examples.

Write the response now:`;
    }

}
