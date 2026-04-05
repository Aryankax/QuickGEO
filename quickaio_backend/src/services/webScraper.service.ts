import puppeteer from "puppeteer";

export interface GeoPageData {
    url: string;
    metadata: any;
    sections: any[];
    faq: any[];
    schema: any[];
    internalLinks: string[];
    contentScore: number;
}

export async function scrapeWebsite(baseUrl: string): Promise<GeoPageData[]> {
    const browser = await puppeteer.launch({
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox"]
    });

    const page = await browser.newPage();

    // SPEED OPTIMIZATION
    await page.setRequestInterception(true);
    page.on("request", (req) => {
        const resourceType = req.resourceType();
        if (["image", "stylesheet", "font"].includes(resourceType)) {
            req.abort();
        } else {
            req.continue();
        }
    });

    const visited = new Set<string>();
    const queue: string[] = [baseUrl];
    const results: GeoPageData[] = [];

    while (queue.length > 0 && visited.size < 8) {
        const url = queue.shift()!;
        if (visited.has(url)) continue;

        visited.add(url);

        try {
            await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });

            const data: GeoPageData = await page.evaluate(() => {

                function extractMetadata() {
                    const getMeta = (selector: string) =>
                        (document.querySelector(selector) as HTMLMetaElement)?.content || "";

                    const ogTags: Record<string, string> = {};
                    document.querySelectorAll("meta[property^='og:']").forEach(tag => {
                        const property = tag.getAttribute("property") || "";
                        ogTags[property] = (tag as HTMLMetaElement).content;
                    });

                    return {
                        title: document.title,
                        description: getMeta('meta[name="description"]'),
                        canonical: (document.querySelector("link[rel='canonical']") as HTMLLinkElement)?.href || "",
                        ogTags
                    };
                }

                function extractSections() {
                    const sections: any[] = [];
                    const headings = document.querySelectorAll("h1, h2, h3");

                    headings.forEach(h => {
                        const level = parseInt(h.tagName.replace("H", ""));
                        let content: string[] = [];
                        let sibling = h.nextElementSibling;

                        while (sibling && !/^H[1-3]$/.test(sibling.tagName)) {
                            if (sibling.tagName === "P") {
                                content.push(sibling.textContent?.trim() || "");
                            }
                            sibling = sibling.nextElementSibling;
                        }

                        sections.push({
                            heading: h.textContent?.trim(),
                            level,
                            content
                        });
                    });

                    return sections.filter(s => s.content.join("").length > 50);
                }

                function extractFAQ() {
                    const faqData: { question: string, answer: string }[] = [];

                    // Helper to clean text
                    const cleanText = (text: string) => text.replace(/\s+/g, ' ').trim();

                    // 1. JSON-LD Extraction
                    document.querySelectorAll('script[type="application/ld+json"]').forEach(script => {
                        try {
                            const json = JSON.parse(script.textContent || "{}");
                            const process = (obj: any) => {
                                if (obj["@type"] === "FAQPage" && Array.isArray(obj.mainEntity)) {
                                    obj.mainEntity.forEach((q: any) => {
                                        if (q.name && q.acceptedAnswer) {
                                            faqData.push({
                                                question: cleanText(q.name),
                                                answer: cleanText(q.acceptedAnswer.text || "")
                                            });
                                        }
                                    });
                                }
                            };
                            if (Array.isArray(json)) json.forEach(process);
                            else process(json);
                        } catch { }
                    });

                    // 2. HTML Heuristic Extraction
                    // Look for H tags and DIVs that look like questions
                    const potentialQuestions = document.querySelectorAll("h1, h2, h3, h4, h5, h6, div, button, span, strong");

                    potentialQuestions.forEach((el) => {
                        const text = cleanText(el.textContent || "");

                        // Filter out short/empty texts
                        if (text.length < 10 || text.length > 200) return;

                        // Check if it looks like a question
                        const isQuestion = text.includes("?") ||
                            /^(what|how|why|when|where|who|which|can|is|are|do|does)/i.test(text);

                        // Check context (parent has 'faq' class?)
                        const parent = el.parentElement;
                        const grandParent = parent?.parentElement;
                        const hasFaqContext = [el, parent, grandParent].some(e =>
                            e && (
                                (e.id && typeof e.id === 'string' && e.id.toLowerCase().includes('faq')) ||
                                (e.className && typeof e.className === 'string' && e.className.toLowerCase().includes('faq'))
                            )
                        );

                        // Only proceed if it looks like a question AND (is explicitly a question OR has FAQ context)
                        if (isQuestion || hasFaqContext) {
                            // Heuristic: If it really looks like a question (ends in ?), we trust it more.
                            // If it just has FAQ context, we need to be careful not to pick up UI elements.
                            if (!isQuestion && !text.includes("?")) return;

                            // Find Answer
                            let answer = "";
                            let sibling = el.nextElementSibling;

                            // Strategy A: Immediate Next Sibling
                            // Look for the first non-empty text sibling that isn't another question/heading
                            let attempts = 0;
                            while (sibling && attempts < 3 && !answer) {
                                const tag = sibling.tagName;
                                if (['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(tag)) break; // Hit next heading

                                const siblingText = cleanText(sibling.textContent || "");
                                if (siblingText.length > 20) {
                                    answer = siblingText;
                                }
                                sibling = sibling.nextElementSibling;
                                attempts++;
                            }

                            // Strategy B: Parent's Sibling (common in accordions where Question is wrapped in a div)
                            if (!answer && parent && ['DIV', 'BUTTON', 'SPAN'].includes(el.tagName)) {
                                const parentSibling = parent.nextElementSibling;
                                if (parentSibling) {
                                    const psText = cleanText(parentSibling.textContent || "");
                                    if (psText.length > 20) {
                                        answer = psText;
                                    }
                                }
                            }

                            // Strategy C: Grandparent's Sibling (deeper nesting)
                            if (!answer && grandParent && ['DIV', 'BUTTON', 'SPAN'].includes(el.tagName)) {
                                const gpSibling = grandParent.nextElementSibling;
                                if (gpSibling) {
                                    const gpText = cleanText(gpSibling.textContent || "");
                                    if (gpText.length > 20) {
                                        answer = gpText;
                                    }
                                }
                            }

                            if (answer && !faqData.some(f => f.question === text)) {
                                faqData.push({ question: text, answer });
                            }
                        }
                    });

                    return faqData;
                }

                function extractSchema() {
                    return Array.from(
                        document.querySelectorAll('script[type="application/ld+json"]')
                    ).map(s => {
                        try {
                            return JSON.parse(s.textContent || "");
                        } catch {
                            return null;
                        }
                    }).filter(Boolean);
                }

                function extractInternalLinks(base: string) {
                    return Array.from(document.querySelectorAll("a"))
                        .map(a => (a as HTMLAnchorElement).href)
                        .filter(href => href.startsWith(base));
                }

                function calculateContentScore() {
                    const textLength = document.body.innerText.length;
                    const headings = document.querySelectorAll("h1, h2, h3").length;
                    const schema = document.querySelectorAll('script[type="application/ld+json"]').length;
                    return textLength + headings * 200 + schema * 500;
                }

                return {
                    url: location.href,
                    metadata: extractMetadata(),
                    sections: extractSections(),
                    faq: extractFAQ(),
                    schema: extractSchema(),
                    internalLinks: extractInternalLinks(location.origin),
                    contentScore: calculateContentScore()
                };
            });

            results.push(data);

            // PRIORITIZE IMPORTANT PAGES
            const priorityLinks = data.internalLinks.filter(link =>
                /about|service|blog|pricing|faq/i.test(link)
            );

            queue.push(...priorityLinks);

        } catch (err) {
            console.log(`Failed: ${url}`);
        }
    }

    await browser.close();
    console.log(results);
    return results;
}
