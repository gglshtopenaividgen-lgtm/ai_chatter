// src/lib/agents/mode-local.ts
// DATA INTO FILE: User message data array, isolated operational parameters, quick mode toggle.
// DATA OUT OF FILE: Local state machine executing atomesus_idea.txt DAG logic without persistent database history.
// AI CONTEXT: Completely restored state machine logic combined with the new Quick Mode fallback pool.

import { executeAtomesusWithRetry } from '../external-connectors';
import { calculateIsolatedCost } from '../usage-calculator';
import { ORCAROUTER_MODELS, OrcaModel } from '../external-connectors';

const QUICK_MODELS = ORCAROUTER_MODELS;

export async function runNormalLocal(
    messages: any[], 
    sessionId: string, 
    isMemoryBoost: boolean, 
    isIncognito: boolean, 
    isQuickMode: boolean, 
    selectedModel: OrcaModel,
    onChunk: (t: string) => void
): Promise<{ answer: string, cost: number }> {
    
    let totalCost = 0;
    
    try {
        onChunk(`<action>[State: IDLE] Local edge sandbox provisioned.</action>`);

        // ==========================================
        // QUICK MODE INTERCEPT (Bypasses State Machine)
        // ==========================================
        if (isQuickMode) {
            onChunk(`<action>[State: QUICK] Bypassing Atomesus. Dispatching to rapid fallback pool...</action>`);
            const targetModel = selectedModel || QUICK_MODELS[Math.floor(Math.random() * QUICK_MODELS.length)];
            const sysPrompt = "You are a fast local assistant responding concisely.";
            const quickRes = await executeAtomesusWithRetry([{ role: 'system', content: sysPrompt }, ...messages], false, 2, targetModel);
            totalCost += calculateIsolatedCost('NORMAL_LOCAL', 'ORCAROUTER_FREE', quickRes.tokens.prompt, quickRes.tokens.completion);
            onChunk(`<action>[Telemetry] Quick Mode Extracted via ${targetModel}</action>`);
            return { answer: quickRes.content, cost: totalCost };
        }

        // ==========================================
        // FULL ATOMESUS DAG STATE MACHINE LOGIC
        // ==========================================
        onChunk(`<action>[State: ROUTE] Evaluating request complexity in secure bounds...</action>`);
        
        const routeRes = await executeAtomesusWithRetry([...messages, { role: 'system', content: "Classify request complexity from 1 to 10. Return ONLY JSON like { \"complexity\": 2, \"category\": \"local_task\" }" }], true);
        const complexity = JSON.parse(routeRes.content).complexity || 2;
        
        totalCost += calculateIsolatedCost('NORMAL_LOCAL', 'ORCAROUTER_FREE', routeRes.tokens.prompt, routeRes.tokens.completion);

        if (complexity <= 2) {
            onChunk(`<action>[State: EXECUTE] Complexity ${complexity}. Routing to direct inference engine.</action>`);
            const finalRes = await executeAtomesusWithRetry([{ role: 'system', content: "You are a local sandboxed assistant. Respond concisely." }, ...messages], false, 2, selectedModel);
            totalCost += calculateIsolatedCost('NORMAL_LOCAL', 'ORCAROUTER_FREE', finalRes.tokens.prompt, finalRes.tokens.completion);
            return { answer: finalRes.content, cost: totalCost };
            
        } else if (complexity <= 5) {
            onChunk(`<action>[State: PLAN] Complexity ${complexity}. Generating isolated sequence outline...</action>`);
            const outlineRes = await executeAtomesusWithRetry([...messages, { role: 'system', content: "Return a brief JSON outline for this query: { \"outline\": [] }" }], true, 2, selectedModel);
            const outline = JSON.parse(outlineRes.content).outline || [];
            totalCost += calculateIsolatedCost('NORMAL_LOCAL', 'ORCAROUTER_FREE', outlineRes.tokens.prompt, outlineRes.tokens.completion);

            onChunk(`<action>[State: EXECUTE] Fulfilling sequence outline requirements...</action>`);
            const draftRes = await executeAtomesusWithRetry([...messages, { role: 'system', content: `Respond strictly based on this outline: ${JSON.stringify(outline)}` }], false, 2, selectedModel);
            totalCost += calculateIsolatedCost('NORMAL_LOCAL', 'ORCAROUTER_FREE', draftRes.tokens.prompt, draftRes.tokens.completion);
            
            onChunk(`<action>[State: FINALIZE] Standardizing final output format...</action>`);
            return { answer: draftRes.content, cost: totalCost };
            
        } else {
            onChunk(`<action>[State: PLAN] Complexity ${complexity}. Building isolated task graph...</action>`);
            const planRes = await executeAtomesusWithRetry([...messages, { role: 'system', content: `Break this into sub-tasks. Return ONLY JSON: {"tasks": [{"id": "t1", "desc": "..."}]}` }], true, 2, selectedModel);
            const tasks = JSON.parse(planRes.content).tasks || [];
            totalCost += calculateIsolatedCost('NORMAL_LOCAL', 'ORCAROUTER_FREE', planRes.tokens.prompt, planRes.tokens.completion);

            onChunk(`<action>[State: EXECUTE] Processing ${tasks.length} parallel logical blocks...</action>`);
            const workerPromises = tasks.map((t: any) => 
                executeAtomesusWithRetry([{ role: 'system', content: `Execute sub-task: ${t.desc}. Return ONLY JSON: {"output": "..."}` }], true, 2, selectedModel)
            );
            const workerResults = await Promise.all(workerPromises);
            
            workerResults.forEach(r => {
                totalCost += calculateIsolatedCost('NORMAL_LOCAL', 'ORCAROUTER_FREE', r.tokens.prompt, r.tokens.completion);
            });
            
            onChunk(`<action>[State: MERGE] Fusing block outputs...</action>`);
            const mergedInputs = workerResults.map(r => JSON.parse(r.content).output).join('\n\n');
            const mergeRes = await executeAtomesusWithRetry([{ role: 'system', content: `Format these segments into a final cohesive response.\n${mergedInputs}` }], false, 2, selectedModel);
            totalCost += calculateIsolatedCost('NORMAL_LOCAL', 'ORCAROUTER_FREE', mergeRes.tokens.prompt, mergeRes.tokens.completion);

            onChunk(`<action>[State: FINALIZE] Local DAG pipeline completed.</action>`);
            return { answer: mergeRes.content, cost: totalCost };
        }
    } catch (e: any) { 
        throw new Error(`Local computing allocation framework degradation: ${e.message}`); 
    }
}
