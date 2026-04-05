import PDFDocument from 'pdfkit';
import fs from 'fs';

interface AnalysisData {
    company_name: string;
    website_url: string;
    region: string;
    created_at: Date;
    niche_detection: any;
    geo_readiness: any;
    query_results: {
        stats: any;
        results: any[];
    };
}

export class ReportService {
    async generatePDF(data: any): Promise<Buffer> {
        return new Promise((resolve, reject) => {
            const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
            const buffers: Buffer[] = [];

            doc.on('data', (chunk) => buffers.push(chunk));
            doc.on('end', () => {
                const pdfData = Buffer.concat(buffers);
                resolve(pdfData);
            });

            doc.on('error', (err) => {
                reject(err);
            });

            // --- Header ---
            doc.fontSize(24).text('GEO Visibility Analysis Report', { align: 'center' });
            doc.moveDown();
            doc.fontSize(16).text(data.company_name, { align: 'center' });
            doc.fontSize(12).fillColor('gray').text(data.website_url, { align: 'center' });
            doc.text(`Region: ${data.region || 'Global'}`, { align: 'center' });
            doc.text(`Date: ${new Date(data.created_at).toLocaleDateString()}`, { align: 'center' });
            doc.moveDown(2);

            // --- Executive Summary / Stats ---
            doc.fillColor('black').fontSize(18).text('Executive Summary');
            doc.moveDown(0.5);

            let stats: any = {};
            let queries: any[] = [];

            if (Array.isArray(data.query_results)) {
                queries = data.query_results;
            } else if (data.query_results) {
                stats = data.query_results.stats || {};
                queries = data.query_results.results || [];
            }

            const readiness = data.geo_readiness || {};

            doc.fontSize(12);
            doc.text(`Visibility Score: ${stats.visibility_score || 0}%`);
            doc.text(`Average Rank: ${stats.avg_rank || 'N/A'}`);
            doc.text(`GEO Readiness Score: ${readiness.geo_readiness_score || 0}/5`);
            if (stats.total_queries) {
                doc.text(`Total Rankings: ${stats.ranked_count || 0} / ${stats.total_queries || 0}`);
            } else {
                doc.text(`Total Rankings: ${queries.filter((q: any) => q.companyRank !== null).length} / ${queries.length}`);
            }
            doc.moveDown();

            // --- Niche Detection ---
            if (data.niche_detection) {
                doc.fontSize(16).text('Market Analysis');
                doc.moveDown(0.5);
                const niche = data.niche_detection;
                doc.fontSize(12);
                doc.text(`Primary Niche: ${niche.primary_niche || 'N/A'}`);
                doc.text(`Target Audience: ${niche.target_audience || 'N/A'}`);
                doc.text(`Commercial Intent: ${niche.commercial_intent || 'N/A'}`);
                doc.moveDown();
            }

            // --- Geo Readiness Breakdown ---
            if (data.geo_readiness) {
                doc.fontSize(16).text('GEO Readiness Breakdown');
                doc.moveDown(0.5);
                const gr = data.geo_readiness;
                doc.fontSize(12);
                doc.text(`Structure Score: ${gr.structure_score}/5`);
                doc.text(`FAQ Score: ${gr.faq_score}/5`);
                doc.text(`Schema Score: ${gr.schema_score}/5`);
                doc.moveDown();
            }

            // --- Query Rankings Table ---
            doc.addPage();
            doc.fontSize(18).text('Detailed Query Rankings');
            doc.moveDown();



            // Simple list format for queries
            queries.forEach((q: any, i: number) => {
                // Check if we need a new page
                if (doc.y > 700) {
                    doc.addPage();
                }

                doc.fontSize(12).fillColor('black').text(`${i + 1}. ${q.query}`, { continued: true });
                const rank = q.companyRank !== null ? `#${q.companyRank}` : 'Not Ranked';
                const rankColor = q.companyRank !== null ? (q.companyRank <= 3 ? 'green' : 'blue') : 'red';

                doc.fillColor(rankColor).text(`  (${rank})`, { align: 'right' });

                // Add AI response snippet or quick stats if needed
                // For now, simple list
                doc.moveDown(0.5);
            });

            // --- Footer ---
            const range = doc.bufferedPageRange(); // { start: 0, count: 2 }
            for (let i = 0; i < range.count; i++) {
                doc.switchToPage(i);
                doc.fontSize(10).fillColor('gray').text(
                    `Page ${i + 1} of ${range.count}`,
                    0,
                    doc.page.height - 50,
                    { align: 'center', width: doc.page.width }
                );
            }

            doc.end();
        });
    }
}
