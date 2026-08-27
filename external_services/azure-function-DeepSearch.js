// external_services/azure-function-DeepSearch.js
// DATA INTO FILE: User query string and search mode ('basic', 'normal', 'deep').
// DATA OUT OF FILE: Formatted markdown string containing scraped research data.
// AI CONTEXT: Azure Serverless Function. Implements the specific cascading and concurrent logic requested.

module.exports = async function (context, req) {
    const query = req.query.q || (req.body && req.body.q);
    const searchMode = req.query.mode || 'normal'; 
    context.log(`[INIT] Search Triggered. Query: "${query}", Mode: "${searchMode}"`);

    if (!query) {
        return context.res = { status: 400, body: { error: "Missing query 'q'." } };
    }

    // ==========================================
    // TIER 1: BASIC (FREE SCRAPERS & APIS)
    // ==========================================
    const runWiki = async () => {
        try {
            const res = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&utf8=&format=json`);
            const data = await res.json();
            return data.query?.search?.slice(0, 2).map(r => `WIKI: ${r.snippet.replace(/<[^>]+>/g, '')}`).join('\n') || '';
        } catch { return ''; }
    };

    const runDDG = async () => {
        try {
            const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
            const html = await res.text();
            const matches = html.match(/<a class="result__snippet[^>]*>(.*?)<\/a>/gi);
            return matches?.slice(0, 2).map(m => `DDG: ${m.replace(/<[^>]+>/g, ' ').trim()}`).join('\n') || '';
        } catch { return ''; }
    };

    const runBasicTier = async () => {
        const [wiki, ddg] = await Promise.all([runWiki(), runDDG()]);
        return [wiki, ddg].filter(Boolean).join('\n\n');
    };

    // ==========================================
    // TIER 2 API CALLS
    // ==========================================
    const callFirecrawl = async () => {
        if (!process.env.FC_API_KEY) throw new Error("No Key");
        const res = await fetch("https://api.firecrawl.dev/v2/search", {
            method: "POST", headers: { "Authorization": `Bearer ${process.env.FC_API_KEY}`, "Content-Type": "application/json" },
            body: JSON.stringify({ query, limit: 2, scrapeOptions: { formats: ["markdown"] } })
        });
        const data = await res.json();
        if (data.data?.web?.length > 0) return data.data.web.map(item => `FIRECRAWL: ${item.markdown || item.description}`).join('\n\n');
        throw new Error("No Data");
    };

    const callTavily = async () => {
        if (!process.env.TAVILY_API_KEY) throw new Error("No Key");
        const res = await fetch("https://api.tavily.com/search", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ api_key: process.env.TAVILY_API_KEY, query, search_depth: "basic" })
        });
        const data = await res.json();
        if (data.results?.length > 0) return data.results.map(r => `TAVILY: ${r.content}`).join('\n');
        throw new Error("No Data");
    };

    const callExa = async () => {
        if (!process.env.EXA_API_KEY) throw new Error("No Key");
        const res = await fetch("https://api.exa.ai/search", {
            method: "POST", headers: { "content-type": "application/json", "x-api-key": process.env.EXA_API_KEY },
            body: JSON.stringify({ query, numResults: 2, contents: { highlights: true } })
        });
        const data = await res.json();
        if (data.results?.length > 0) return data.results.map(r => `EXA: ${r.highlights?.join(' ') || r.title}`).join('\n\n');
        throw new Error("No Data");
    };

    const callJina = async () => {
        if (!process.env.JINA_API_KEY) throw new Error("No Key");
        const res = await fetch(`https://s.jina.ai/${encodeURIComponent(query)}`, { headers: { "Authorization": `Bearer ${process.env.JINA_API_KEY}` } });
        const text = await res.text();
        if (text) return `JINA: ${text.substring(0, 2000)}`;
        throw new Error("No Data");
    };

    let finalOutput = "";

    try {
        if (searchMode === 'basic') {
            finalOutput = await runBasicTier();
        } 
        else if (searchMode === 'normal') {
            // CASCADE: Firecrawl -> Tavily -> Exa -> Jina
            try { finalOutput = await callFirecrawl(); }
            catch (e1) {
                try { finalOutput = await callTavily(); }
                catch (e2) {
                    try { finalOutput = await callExa(); }
                    catch (e3) {
                        try { finalOutput = await callJina(); }
                        catch (e4) { finalOutput = await runBasicTier(); } // Fallback to basic
                    }
                }
            }
        } 
        else if (searchMode === 'deep') {
            // CONCURRENT: Free + Firecrawl + Exa + Jina (Tavily omitted as requested)
            const results = await Promise.allSettled([
                runBasicTier(),
                callFirecrawl(),
                callExa(),
                callJina()
            ]);
            finalOutput = results
                .filter(r => r.status === 'fulfilled' && r.value)
                .map(r => r.value)
                .join('\n\n---\n\n');
        }

        context.res = { 
            status: 200, 
            body: { 
                summary: finalOutput.substring(0, 15000), 
                mode_used: searchMode 
            } 
        };
    } catch (error) {
        context.res = { status: 500, body: { error: error.message } };
    }
};
