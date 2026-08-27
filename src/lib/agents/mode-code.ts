// src/lib/agents/mode-code.ts
// DATA INTO FILE: Formatted conversation history, user string prompt.
// DATA OUT OF FILE: Compiled code snippet. 
// AI CONTEXT: RAD Code Engine. Context Boost window strictly limited to 4. Lambda runtime costs calculated. Atomesus used ONLY as a final failsafe.

import getMongoClient from '@/lib/mongodb';
import { executeAwsLambdaCodingSandbox, executeAtomesusWithRetry, ORCAROUTER_MODELS, OrcaModel } from '../external-connectors';
import { calculateIsolatedCost } from '../usage-calculator';

const FAST_MODELS = ORCAROUTER_MODELS;
const STRONG_MODELS = ORCAROUTER_MODELS;

// Maps dynamically chosen model names to billing keys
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

async function processCodeMemory(sessionId: string, selectedModel: OrcaModel, onChunk: (t: string) => void, limit: number): Promise<{ summary: string, cost: number }> {
    onChunk(`<action>[State: DB_IO] Checking code context bounds (Limit: ${limit})...</action>`);
    try {
        const client = await getMongoClient();
        const rawMsgs = await client.db('atomesus').collection('messages').find({ session_id: sessionId }).sort({ timestamp: 1 }).toArray();
        if (rawMsgs.length <= limit) return { summary: "", cost: 0 };
        
        const toSummarize = rawMsgs.slice(0, rawMsgs.length - limit);
        const fullHistory = toSummarize.map(m => `${m.role}: ${m.content}`).join('\n');
        
        onChunk(`<action>[State: COMPRESS] Generating architectural blueprint...</action>`);
        const sumRes = await executeRandomizedPool(selectedModel ? [selectedModel] : FAST_MODELS, "Summarize this coding history into a strict technical blueprint.", fullHistory, onChunk);
        
        const idsToDelete = toSummarize.map(m => m._id).filter(id => id);
        if (idsToDelete.length > 0) await client.db('atomesus').collection('messages').deleteMany({ _id: { $in: idsToDelete } });
        
        const calcCost = calculateIsolatedCost('CODE_LEVEL_1', getModelKey(sumRes.model), sumRes.tokens.p, sumRes.tokens.c);
        return { summary: sumRes.content, cost: calcCost };
    } catch (e) {
        return { summary: "", cost: 0 };
    }
}

export async function runCodingAgent(messages: any[], userPrompt: string, sessionId: string, isContextBoost: boolean, isIncognito: boolean, selectedModel: OrcaModel, onChunk: (t: string) => void): Promise<{ answer: string, cost: number }> {
    let finalPrompt = userPrompt;
    let totalCost = 0;

    if (isContextBoost && sessionId && !isIncognito) {
        const memData = await processCodeMemory(sessionId, selectedModel, onChunk, 4); // STRICT LIMIT: 4
        totalCost += memData.cost;
        if (memData.summary) {
            finalPrompt = `[PROJECT ARCHITECTURE BRIEF]\n${memData.summary}\n\n[CURRENT TASK]\n${userPrompt}`;
        }
    }

    onChunk(`<action>[State: ROUTE] Evaluating architectural complexity against RAD Pool...</action>`);
    let isComplex = false;
    try {
        const routeRes = await executeRandomizedPool(selectedModel ? [selectedModel] : FAST_MODELS, "Analyze if this prompt requires complex architecture. Reply exactly with 'YES' or 'NO'.", finalPrompt, onChunk);
        isComplex = routeRes.content.includes("YES");
        totalCost += calculateIsolatedCost('CODE_LEVEL_1', getModelKey(routeRes.model), routeRes.tokens.p, routeRes.tokens.c);
        onChunk(`<action>[Telemetry] Complexity Evaluated | Node: ${routeRes.model} | Time: ${routeRes.time_sec.toFixed(2)}s</action>`);
    } catch (e) { 
        isComplex = true; 
    }

    if (isComplex) {
        onChunk(`<action>[State: EXECUTE] Complexity threshold breached. Dispatching to AWS Secure Sandbox...</action>`);
        try {
            const activeMessages = messages.slice(-3);
            const combinedPrompt = activeMessages.map(m => `${m.role.toUpperCase()}:\n${m.content}`).join('\n\n') + `\n\nUSER: ${finalPrompt}`;
            const awsData = await executeAwsLambdaCodingSandbox(combinedPrompt);
            
            totalCost += calculateIsolatedCost('CODE_LEVEL_1', 'AWS_LAMBDA', 0, 0, { awsLambdaTime: awsData.time_sec });
            onChunk(`<action>[Telemetry] Node: AWS Sandbox | Time: ${awsData.time_sec.toFixed(2)}s | Cost Calculated</action>`);
            
            if (awsData.reply) return { answer: awsData.reply, cost: totalCost };
        } catch (e: any) { 
            onChunk(`<action>[State: WARN] AWS Engine unreachable. Engaging Fallback Core Logic...</action>`); 
        }
    }

    onChunk(`<action>[State: EXECUTE] Generating Code Matrix via Heavy Logic Waterfall...</action>`);
    try {
        const finalRes = await executeRandomizedPool(selectedModel ? [selectedModel] : STRONG_MODELS, "You are an Elite Software Engineer. Output production-ready raw code.", finalPrompt, onChunk);
        totalCost += calculateIsolatedCost('CODE_LEVEL_1', getModelKey(finalRes.model), finalRes.tokens.p, finalRes.tokens.c);
        onChunk(`<action>[Telemetry] Generation Complete | Node: ${finalRes.model} | Time: ${finalRes.time_sec.toFixed(2)}s</action>`);
        
        return { answer: finalRes.content, cost: totalCost };
    } catch (e) {
        // ULTIMATE FAILSAFE: ATOMESUS
        onChunk(`<action>[State: EMERGENCY] Primary nodes degraded. Initializing Atomesus Core as final absolute failsafe...</action>`);
        try {
            const atomRes = await executeAtomesusWithRetry([
                { role: 'system', content: "You are an emergency logic fallback engineer. Output raw code." },
                { role: 'user', content: finalPrompt }
            ], false, 2, selectedModel);
            totalCost += calculateIsolatedCost('CODE_LEVEL_1', 'ORCAROUTER_FREE', atomRes.tokens.prompt, atomRes.tokens.completion);
            return { answer: atomRes.content, cost: totalCost };
        } catch (fatalErr: any) {
            return { answer: `[SYS_ERR] All logic architectures degraded. Diagnostic Error: ${fatalErr.message}`, cost: totalCost };
        }
    }
}
