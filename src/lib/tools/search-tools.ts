// DATA INTO FILE: String queries from the user.
// DATA OUT OF FILE: Formatted string extracts from basic, free-tier external APIs.
// AI CONTEXT: This file holds lightweight, Vercel-safe external tools. Heavy, long-running deep scraping 
// should NOT be placed here to avoid Next.js Serverless Function timeouts; it belongs in Azure via external-connectors.ts.

// Local helper to handle edge timeouts
async function fetchWithTimeout(resource: RequestInfo | URL, options: RequestInit & { timeout: number }) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), options.timeout);
    try {
        const response = await fetch(resource, { ...options, signal: controller.signal });
        clearTimeout(id);
        return response;
    } catch (error) {
        clearTimeout(id);
        throw new Error(`TIMEOUT_${options.timeout}ms`);
    }
}

export async function executeBasicWikiSearch(userPrompt: string): Promise<string> {
    try {
        // [FIX APPLIED]: Added explicit User-Agent header to prevent 403 Forbidden errors from Wikimedia Foundation
        const wiki = await fetchWithTimeout(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(userPrompt)}&utf8=&format=json`, { 
            timeout: 3000,
            headers: {
                'User-Agent': 'AtomesusCore/2.0 (Agent Harvester)'
            }
        });
        const wikiData = await wiki.json();
        if (wikiData.query?.search?.length > 0) {
            return `Archive: ${wikiData.query.search[0].snippet}\n`;
        }
        return "";
    } catch (e) {
        console.warn("[search-tools] Primary archive latency high or blocked. Bypassing...");
        return "";
    }
}
