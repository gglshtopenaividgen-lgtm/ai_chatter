// src/lib/agents/mode-deep-search.ts
// DATA INTO FILE: Research messages arrays, text query prompts.
// DATA OUT OF FILE: Orchestrated synthesis report compiled from dynamic multi-tier sources.
// AI CONTEXT: RAD Dispatch Engine. Randomized model selection to avoid global rate limits. Atomesus is the absolute last resort.

import { executeAzureDeepSearch, executeAtomesusWithRetry, ORCAROUTER_MODELS, OrcaModel } from '../external-connectors';
import getMongoClient from '@/lib/mongodb';
import { calculateIsolatedCost } from '../usage-calculator';

const FAST_MODELS = ORCAROUTER_MODELS;
const STRONG_MODELS = ORCAROUTER_MODELS;

function getModelKey(model: string): string {
    if (model.includes('orcarouter/free')) return 'ORCAROUTER_FREE';
    if (model.includes('qwen/')) return 'ORCAROUTER_QWEN_FREE';
    if (model.includes('deepseek/')) return 'ORCAROUTER_DEEPSEEK_FREE';
    if (model.includes('tencent/')) return 'ORCAROUTER_TENCENT_FREE';
    return 'DEFAULT';
}

function shuffleArray<T>(array: readonly T[]): T[] {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

async function executeRandomizedPool(modelPool: readonly OrcaModel[], systemPrompt: string, userPrompt: string, onChunk: (t: string) => void): Promise<{ content: string, model: string, time_sec: number, tokens: any }> {
    const shuffled = shuffleArray(modelPool);
    
    for (const model of shuffled) {
        try {
            const res = await executeAtomesusWithRetry(
                [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
                false,
                1,
                model
            );
            return { content: res.content, model, time_sec: res.time_sec, tokens: { p: res.tokens.prompt, c: res.tokens.completion } };
        } catch (err: any) {
            onChunk(`<action>[State: WARN] Node ${model} degraded/rate-limited. Instantly shifting to next...</action>`);
            continue; 
        }
    }
    throw new Error("All primary third-party nodes exhausted.");
}

async function processDeepMemory(sessionId: string, messages: any[], selectedModel: OrcaModel, onChunk: (t: string) => void, limit: number): Promise<{ summary: string, recentMessages: any[], cost: number }> {
    if (messages.length <= limit) return { summary: "", recentMessages: messages, cost: 0 };
    onChunk(`<action>[State: COMPRESS] Context Boost active. Truncating Search History > ${limit} limits...</action>`);
    const toSummarize = messages.slice(0, messages.length - limit);
    const recentMessages = messages.slice(messages.length - limit);
    try {
        const client = await getMongoClient();
        const db = client.db('atomesus');
        const session = await db.collection('sessions').findOne({ session_id: sessionId });
        const currentSummary = session?.summary || "";
        const textToSummarize = toSummarize.map(m => `${m.role}: ${m.content}`).join('\n');
        
        const sumRes = await executeRandomizedPool(selectedModel ? [selectedModel] : FAST_MODELS, "Summarize this research context compactly.", `CURRENT:\n${currentSummary}\nNEW:\n${textToSummarize}`, onChunk);
        const calcCost = calculateIsolatedCost('DEEP_SEARCH', getModelKey(sumRes.model), sumRes.tokens.p, sumRes.tokens.c);
        
        onChunk(`<action>[Telemetry] Memory Compressed | Node: ${sumRes.model} | Time: ${sumRes.time_sec.toFixed(2)}s</action>`);

        const idsToDelete = toSummarize.map(m => m._id).filter(id => id);
        if (idsToDelete.length > 0) await db.collection('messages').deleteMany({ _id: { $in: idsToDelete } });
        await db.collection('sessions').updateOne({ session_id: sessionId }, { $set: { summary: sumRes.content } });
        
        return { summary: sumRes.content, recentMessages, cost: calcCost };
    } catch (e) { return { summary: "", recentMessages: messages.slice(-limit), cost: 0 }; }
}

export async function runDeepSearch(messages: any[], userPrompt: string, sessionId: string, isContextBoost: boolean, isIncognito: boolean, selectedModel: OrcaModel, onChunk: (t: string) => void): Promise<{ answer: string, cost: number }> {
    let searchContext = userPrompt;
    let totalCost = 0; 
    
    if (isContextBoost && sessionId && !isIncognito) {
        const client = await getMongoClient();
        const rawMsgs = await client.db('atomesus').collection('messages').find({ session_id: sessionId }).sort({ timestamp: 1 }).toArray();
        const memData = await processDeepMemory(sessionId, rawMsgs, selectedModel, onChunk, 3); // STRICT LIMIT: 3
        totalCost += memData.cost;
        if (memData.summary) searchContext = `[PREVIOUS RESEARCH CONTEXT: ${memData.summary}]\n\nCURRENT QUERY: ${userPrompt}`;
    }

    onChunk(`<action>[State: ROUTE] Analyzing user query classification vectors...</action>`);
    
    const routerSys = `Classify this user request into JSON format strictly: {"type": "normal_question" | "search", "level": "basic" | "normal" | "deep"}. Normal questions need NO web search. Basic searches are simple facts. Normal searches require current web data. Deep searches require exhaustive financial/historical/technical scraping.`;
    
    let classification = { type: "search", level: "normal" };
    try {
        const routeRes = await executeRandomizedPool(selectedModel ? [selectedModel] : FAST_MODELS, routerSys, userPrompt, onChunk);
        
        // FIXED: Webpack safe regex bypassing literal markdown backticks
        const safeRegex = new RegExp('`{3}(?:json)?\\n([\\s\\S]*?)\\n`{3}');
        const rawJson = routeRes.content.match(safeRegex)?.[1] || routeRes.content;
        
        classification = JSON.parse(rawJson);
        totalCost += calculateIsolatedCost('DEEP_SEARCH', getModelKey(routeRes.model), routeRes.tokens.p, routeRes.tokens.c);
        onChunk(`<action>[Telemetry] Classifier: ${classification.type.toUpperCase()} | LEVEL: ${classification.level.toUpperCase()} | Node: ${routeRes.model}</action>`);
    } catch (e) {
        onChunk(`<action>[State: WARN] Classifier completely failed. Defaulting to NORMAL Search Cascade...</action>`);
    }

    // Path A: Normal Question (Bypass Search)
    if (classification.type === "normal_question") {
        onChunk(`<action>[State: EXECUTE] Normal Question identified. Bypassing Search Infrastructure...</action>`);
        try {
            const finalRes = await executeRandomizedPool(selectedModel ? [selectedModel] : STRONG_MODELS, "Respond concisely to this meta/logic question.", searchContext, onChunk);
            totalCost += calculateIsolatedCost('DEEP_SEARCH', getModelKey(finalRes.model), finalRes.tokens.p, finalRes.tokens.c);
            return { answer: finalRes.content, cost: totalCost };
        } catch (e) {
            // Drop down to Atomesus fallback below
        }
    }

    // Path B: Scraper Matrix
    let collectedPackets = "";
    if (classification.type === "search") {
        onChunk(`<action>[State: SEARCH] Dispatching query to Azure Harvester Tier: ${classification.level.toUpperCase()}</action>`);
        try {
            const az = await executeAzureDeepSearch(userPrompt, classification.level as any);
            collectedPackets += az.summary;
            totalCost += calculateIsolatedCost('DEEP_SEARCH', 'AZURE_SEARCH', 0, 0, { azureSearchTime: az.time_sec });
            onChunk(`<action>[Telemetry] Node: Azure ${classification.level.toUpperCase()} | Time: ${az.time_sec.toFixed(2)}s | Target Vectors Extracted</action>`);
        } catch (e) {
            onChunk(`<action>[State: WARN] External scrapers degraded. Proceeding with baseline hallucination risks.</action>`);
        }
    }

    onChunk(`<action>[State: SYNTHESIS] Dispatching collected data fragments to RAD Synthesis Pool...</action>`);

    try {
        const sys = `Synthesize data logically based on the provided packets. Output a clean, formatted report.\nPackets:\n${collectedPackets}`;
        const finalRes = await executeRandomizedPool(selectedModel ? [selectedModel] : STRONG_MODELS, sys, searchContext, onChunk);
        
        totalCost += calculateIsolatedCost('DEEP_SEARCH', getModelKey(finalRes.model), finalRes.tokens.p, finalRes.tokens.c);
        onChunk(`<action>[Telemetry] Synthesis Complete | Node: ${finalRes.model} | Time: ${finalRes.time_sec.toFixed(2)}s</action>`);
        return { answer: finalRes.content, cost: totalCost };
    } catch (e) {
        // ULTIMATE FAILSAFE: ATOMESUS
        onChunk(`<action>[State: EMERGENCY] All primary AI pools exhausted. Initializing Atomesus Core as absolute failsafe...</action>`);
        try {
            const sys = `Synthesize data logically based on packets:\n${collectedPackets}`;
            const atomRes = await executeAtomesusWithRetry([{ role: 'system', content: sys }, { role: 'user', content: searchContext }], false, 2, selectedModel);
            totalCost += calculateIsolatedCost('DEEP_SEARCH', 'ORCAROUTER_FREE', atomRes.tokens.prompt, atomRes.tokens.completion);
            return { answer: atomRes.content, cost: totalCost };
        } catch (fatalErr: any) {
            return { answer: `[SYS_ERR] FATAL: All synthesis matrices completely degraded. Diagnostic Error: ${fatalErr.message}`, cost: totalCost };
        }
    }
}
