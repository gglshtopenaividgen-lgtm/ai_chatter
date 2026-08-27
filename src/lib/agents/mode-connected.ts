// src/lib/agents/mode-connected.ts
// DATA INTO FILE: Conversations payloads, Context Boost flag, Quick Mode toggle.
// DATA OUT OF FILE: Orchestrated multi-stage execution engine following a strict DAG state machine.
// AI CONTEXT: Fully implements Context Boost (sliding window = 5) alongside the complete Parallel Worker execution engine.

import getMongoClient from '@/lib/mongodb';
import { calculateIsolatedCost } from '../usage-calculator';
import { executeAtomesusWithRetry } from '../external-connectors';
import { ORCAROUTER_MODELS, OrcaModel } from '../external-connectors';

const QUICK_MODELS = ORCAROUTER_MODELS;

async function processRollingMemory(sessionId: string, messages: any[], onChunk: (t: string) => void, limit: number): Promise<{ summary: string, recentMessages: any[], cost: number }> {
    if (messages.length <= limit) return { summary: "", recentMessages: messages, cost: 0 };
    
    onChunk(`<action>[State: COMPRESS] Context Boost activated. Compressing old history (Window > ${limit})...</action>`);
    const toSummarize = messages.slice(0, messages.length - limit);
    const recentMessages = messages.slice(messages.length - limit);
    
    try {
        const client = await getMongoClient();
        const db = client.db('atomesus');
        const session = await db.collection('sessions').findOne({ session_id: sessionId });
        const currentSummary = session?.summary || "";
        
        const textToSummarize = toSummarize.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n');
        const prompt = `Merge this data into the running summary compactly.\nCURRENT MEMORY:\n${currentSummary}\nNEW DATA TO COMPRESS:\n${textToSummarize}`;

        const sumRes = await executeAtomesusWithRetry([{ role: 'system', content: "Compress context strictly." }, { role: 'user', content: prompt }]);
        const newSummary = sumRes.content;
        
        const calcCost = calculateIsolatedCost('NORMAL_CONNECTED', 'ORCAROUTER_FREE', sumRes.tokens.prompt, sumRes.tokens.completion);
        onChunk(`<action>[Telemetry] Mode: COMPRESS | Model: Atomesus | Time: ${sumRes.time_sec.toFixed(2)}s | Tokens: ${sumRes.tokens.prompt + sumRes.tokens.completion}</action>`);

        onChunk(`<action>[State: SYNC] Aligning database matrices, deleting raw historical bounds...</action>`);
        const idsToDelete = toSummarize.map(m => m._id).filter(id => id);
        if (idsToDelete.length > 0) {
            await db.collection('messages').deleteMany({ _id: { $in: idsToDelete } });
        }
        await db.collection('sessions').updateOne({ session_id: sessionId }, { $set: { summary: newSummary } });
        
        return { summary: newSummary, recentMessages, cost: calcCost };
    } catch (e) { 
        return { summary: "", recentMessages: messages.slice(-limit), cost: 0 }; 
    }
}

export async function runNormalConnected(messages: any[], userPrompt: string, sessionId: string, isContextBoost: boolean, isIncognito: boolean, isQuickMode: boolean, selectedModel: OrcaModel, onChunk: (t: string) => void): Promise<{ answer: string, cost: number }> {
    let activeMessages = messages;
    let totalCost = 0;
    
    // ==========================================
    // ROLLING MEMORY CONTEXT BOOST
    // ==========================================
    if (isContextBoost && sessionId && !isIncognito) {
        const client = await getMongoClient();
        const rawMsgs = await client.db('atomesus').collection('messages').find({ session_id: sessionId }).sort({ timestamp: 1 }).toArray();
        const contextData = await processRollingMemory(sessionId, rawMsgs, onChunk, 5); // STRICT LIMIT: 5
        
        totalCost += contextData.cost;
        activeMessages = [];
        if (contextData.summary) activeMessages.push({ role: 'system', content: `[COMPRESSED_MEMORY]: ${contextData.summary}` });
        activeMessages.push(...contextData.recentMessages);
        activeMessages.push({ role: 'user', content: userPrompt }); 
    } else if (!isIncognito) { 
        activeMessages = messages.slice(-5); 
    }

    try {
        // ==========================================
        // QUICK MODE INTERCEPT (Bypasses State Machine)
        // ==========================================
        if (isQuickMode) {
            onChunk(`<action>[State: QUICK] Bypassing state machine. Dispatching to rapid fallback pool...</action>`);
            const targetModel = selectedModel || QUICK_MODELS[Math.floor(Math.random() * QUICK_MODELS.length)];
            const sysPrompt = "You are a fast connected assistant responding dynamically.";
            const quickRes = await executeAtomesusWithRetry([{ role: 'system', content: sysPrompt }, ...activeMessages], false, 2, targetModel);
            totalCost += calculateIsolatedCost('NORMAL_CONNECTED', 'ORCAROUTER_FREE', quickRes.tokens.prompt, quickRes.tokens.completion);
            
            onChunk(`<action>[Telemetry] Quick Mode Extracted via ${targetModel}</action>`);
            return { answer: quickRes.content, cost: totalCost };
        }

        // ==========================================
        // FULL ATOMESUS DAG STATE MACHINE LOGIC
        // ==========================================
        onChunk(`<action>[State: ROUTE] Determining task classification and complexity...</action>`);
        const routerSys = "You are an intent classifier. Classify request complexity from 1 to 10. Return ONLY JSON like { \"complexity\": 2, \"category\": \"simple_chat\" }";
        const routeRes = await executeAtomesusWithRetry([...activeMessages, { role: 'system', content: routerSys }], true, 2, selectedModel);
        const routeData = JSON.parse(routeRes.content);
        const complexity = routeData.complexity || 2;
        
        totalCost += calculateIsolatedCost('NORMAL_CONNECTED', 'ORCAROUTER_FREE', routeRes.tokens.prompt, routeRes.tokens.completion);
        onChunk(`<action>[Telemetry] Mode: ROUTE | Model: Atomesus | Time: ${routeRes.time_sec.toFixed(2)}s | Tokens: ${routeRes.tokens.prompt + routeRes.tokens.completion}</action>`);

        if (complexity <= 2) {
            onChunk(`<action>[State: SELECT_PIPELINE] Complexity ${complexity}. Engaging rapid single-call architecture.</action>`);
            const finalRes = await executeAtomesusWithRetry([{ role: 'system', content: "Respond concisely to the user." }, ...activeMessages], false, 2, selectedModel);
            totalCost += calculateIsolatedCost('NORMAL_CONNECTED', 'ORCAROUTER_FREE', finalRes.tokens.prompt, finalRes.tokens.completion);
            onChunk(`<action>[Telemetry] Mode: EXECUTE | Model: Atomesus | Time: ${finalRes.time_sec.toFixed(2)}s</action>`);
            return { answer: finalRes.content, cost: totalCost };
            
        } else if (complexity <= 5) {
            onChunk(`<action>[State: SELECT_PIPELINE] Complexity ${complexity}. Engaging sequential small pipeline.</action>`);
            const outlineRes = await executeAtomesusWithRetry([...activeMessages, { role: 'system', content: "Generate a brief outline for answering this query. Return ONLY JSON like { \"outline\": [\"point 1\"] }" }], true, 2, selectedModel);
            const outline = JSON.parse(outlineRes.content).outline || [];
            totalCost += calculateIsolatedCost('NORMAL_CONNECTED', 'ORCAROUTER_FREE', outlineRes.tokens.prompt, outlineRes.tokens.completion);

            const draftRes = await executeAtomesusWithRetry([...activeMessages, { role: 'system', content: `Write a complete response based strictly on this outline: ${JSON.stringify(outline)}` }], false, 2, selectedModel);
            totalCost += calculateIsolatedCost('NORMAL_CONNECTED', 'ORCAROUTER_FREE', draftRes.tokens.prompt, draftRes.tokens.completion);
            
            onChunk(`<action>[State: VERIFY] Executing self-correction review loop...</action>`);
            const finalRes = await executeAtomesusWithRetry([...activeMessages, { role: 'assistant', content: draftRes.content }, { role: 'system', content: "Review your previous response for accuracy. Output ONLY the finalized string." }], false, 2, selectedModel);
            totalCost += calculateIsolatedCost('NORMAL_CONNECTED', 'ORCAROUTER_FREE', finalRes.tokens.prompt, finalRes.tokens.completion);
            
            onChunk(`<action>[Telemetry] Pipeline Finished | Total Ops: 3 | Total Model Ops Time: ${(outlineRes.time_sec + draftRes.time_sec + finalRes.time_sec).toFixed(2)}s</action>`);
            return { answer: finalRes.content, cost: totalCost };

        } else {
            onChunk(`<action>[State: SELECT_PIPELINE] Complexity ${complexity}. Engaging full parallel DAG orchestration.</action>`);
            const reqRes = await executeAtomesusWithRetry([...activeMessages, { role: 'system', content: "Extract requirements. Return ONLY JSON: {\"objectives\": [], \"constraints\": []}" }], true, 2, selectedModel);
            const reqs = reqRes.content;
            totalCost += calculateIsolatedCost('NORMAL_CONNECTED', 'ORCAROUTER_FREE', reqRes.tokens.prompt, reqRes.tokens.completion);

            const planRes = await executeAtomesusWithRetry([{ role: 'system', content: `Break this into independent tasks: ${reqs}. Return ONLY JSON: {"tasks": [{"id": "t1", "desc": "..."}]}` }], true, 2, selectedModel);
            const tasks = JSON.parse(planRes.content).tasks || [];
            totalCost += calculateIsolatedCost('NORMAL_CONNECTED', 'ORCAROUTER_FREE', planRes.tokens.prompt, planRes.tokens.completion);

            onChunk(`<action>[State: EXECUTE] Booting ${tasks.length} independent sub-workers...</action>`);
            const workerPromises = tasks.map((t: any) => 
                executeAtomesusWithRetry([{ role: 'system', content: `Complete ONLY this task: ${t.desc}. Context: ${reqs}. Return ONLY JSON: {"task_id": "${t.id}", "output": "..."}` }], true, 2, selectedModel)
            );
            const workerResults = await Promise.all(workerPromises);
            
            let workerTimeAccumulator = 0;
            workerResults.forEach(r => {
                totalCost += calculateIsolatedCost('NORMAL_CONNECTED', 'ORCAROUTER_FREE', r.tokens.prompt, r.tokens.completion);
                workerTimeAccumulator += r.time_sec;
            });
            
            onChunk(`<action>[State: MERGE] Fusing multi-worker outputs into unified construct...</action>`);
            const mergedInputs = workerResults.map(r => JSON.parse(r.content).output).join('\n\n');
            const mergeRes = await executeAtomesusWithRetry([{ role: 'system', content: `Merge these segments into a single cohesive output. Format nicely.\nSegments:\n${mergedInputs}` }], false, 2, selectedModel);
            totalCost += calculateIsolatedCost('NORMAL_CONNECTED', 'ORCAROUTER_FREE', mergeRes.tokens.prompt, mergeRes.tokens.completion);

            onChunk(`<action>[Telemetry] DAG Pipeline Finished | Workers: ${tasks.length} | Merged Time: ${mergeRes.time_sec.toFixed(2)}s</action>`);
            return { answer: mergeRes.content, cost: totalCost };
        }
    } catch (e: any) {
        throw new Error(`Pipeline Execution Fault: ${e.message}`);
    }
}
