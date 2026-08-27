// src/lib/chat-orchestrator.ts
// DATA INTO FILE: User request metadata, context toggles, message arrays.
// DATA OUT OF FILE: Dispatches to target agent silo, handles DB writes.
// AI CONTEXT: Traffic Controller. All Supabase multiplier DB calls have been completely removed. It now relies entirely on the agents returning their internal computed cost.

import getMongoClient from '@/lib/mongodb';
import { createClient } from '@/utils/supabase/server';

import { runNormalLocal } from './agents/mode-local';
import { runNormalConnected } from './agents/mode-connected';
import { runDeepSearch } from './agents/mode-deep-search';
import { runCodingAgent } from './agents/mode-code';
import { OrcaModel } from './external-connectors';

export async function processAgent(
    user: any, 
    messages: any[], 
    mode: string, 
    isIncognito: boolean, 
    sessionId: string, 
    isContextBoost: boolean, 
    isQuickMode: boolean, 
    selectedModel: OrcaModel,
    onChunk: (text: string) => void
): Promise<string> {
    
    const supabase = createClient();
    
    // 1. Fetch only the core limits and spends. Multipliers are no longer queried.
    const { data: limits, error: limitsError } = await supabase
        .from('user_usage_limits')
        .select('*')
        .eq('id', user.id)
        .single();
    
    if (limitsError || !limits) throw new Error("Database offline or profile missing.");

    const modeKey = mode.toLowerCase();
    const limitKey = `limit_${modeKey}`;
    const spendKey = `spend_${modeKey}`;

    if (limits[limitKey] === undefined || limits[spendKey] === undefined) {
        throw new Error(`System Error: Unrecognized operational mode mapping.`);
    }

    if (parseFloat(limits[spendKey]) >= parseFloat(limits[limitKey])) {
        throw new Error(`System Locked: Allocation Budget Exceeded for ${mode.replace('_', ' ')}.`);
    }

    let result: { answer: string; cost: number } = { answer: "", cost: 0 };
    const userPrompt = messages[messages.length - 1].content;

    try {
        // 2. Dispatch to the specific Mode Agent
        switch (mode) {
            case 'NORMAL_LOCAL': 
                result = await runNormalLocal(messages, sessionId, isContextBoost, isIncognito, isQuickMode, selectedModel, onChunk); 
                break;
            case 'NORMAL_CONNECTED': 
                result = await runNormalConnected(messages, userPrompt, sessionId, isContextBoost, isIncognito, isQuickMode, selectedModel, onChunk); 
                break;
            case 'DEEP_SEARCH': 
                // Quick mode is ignored for deep/code logic natively, so we just pass standard parameters
                result = await runDeepSearch(messages, userPrompt, sessionId, isContextBoost, isIncognito, selectedModel, onChunk); 
                break;
            case 'CODE_LEVEL_1': 
                result = await runCodingAgent(messages, userPrompt, sessionId, isContextBoost, isIncognito, selectedModel, onChunk); 
                break;
            default: 
                result = await runNormalLocal(messages, sessionId, isContextBoost, isIncognito, isQuickMode, selectedModel, onChunk); 
                break;
        }

        // 3. Output Streaming Delay Simulation (for smooth UI rendering)
        for (let i = 0; i < result.answer.length; i += 20) {
            onChunk(result.answer.slice(i, i + 20));
            await new Promise(r => setTimeout(r, 2));
        }

        // 4. MongoDB Persistence Writing (Ignored if Local or Incognito)
        if (mode !== 'NORMAL_LOCAL' && !isIncognito && result.answer) {
            const client = await getMongoClient();
            const db = client.db('atomesus');
            
            await db.collection('messages').insertOne({ session_id: sessionId, user_id: user.id, role: 'user', content: userPrompt, timestamp: new Date() });
            await db.collection('messages').insertOne({ session_id: sessionId, user_id: user.id, role: 'assistant', content: result.answer, timestamp: new Date() });
            await db.collection('sessions').updateOne({ session_id: sessionId }, { $set: { updated_at: new Date() } });
        }

        // 5. Supabase Billing Sync (Uses the hardcoded cost generated securely by the agent)
        if (result.cost > 0) {
            const { error: billingErr } = await supabase.rpc('log_agent_usage', { 
                p_user_id: user.id, 
                p_mode: mode, 
                p_cost: result.cost 
            });
            if (billingErr) console.error("[SUPABASE_ERR] Billing sync failed:", billingErr);
        }

        return result.answer;

    } catch (error: any) {
        const errorMsg = `[SYS_ERR] Fatal Exception: ${error.message}`;
        onChunk(errorMsg);
        return errorMsg;
    }
}
