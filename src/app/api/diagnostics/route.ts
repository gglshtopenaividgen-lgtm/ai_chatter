// src/app/api/diagnostics/route.ts
import { NextRequest } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import getMongoClient from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
        async start(controller) {
            const sendLog = (node: string, status: 'PASS' | 'FAIL' | 'TESTING' | 'WARN', details: string) => {
                const msg = JSON.stringify({ timestamp: new Date().toLocaleTimeString(), node, status, details });
                controller.enqueue(encoder.encode(`data: ${msg}\n\n`));
            };

            if (!user) {
                sendLog('AUTH', 'FAIL', 'System Intrusion Detected. Connection Terminated.');
                controller.close();
                return;
            }

            try {
                // 1. Permission Check
                const { data: limits } = await supabase.from('user_usage_limits').select('access_diagnostics').eq('id', user.id).single();
                if (!limits?.access_diagnostics) {
                    sendLog('SECURITY', 'FAIL', 'Diagnostic Execution Locked by Administrator.');
                    controller.close();
                    return;
                }

                sendLog('SYSTEM', 'TESTING', 'Initiating full diagnostic sweep...');
                
                // 2. Database Nodes
                let start = Date.now();
                const client = await getMongoClient();
                await client.db('atomesus').command({ ping: 1 });
                sendLog('DB_CLUSTER', 'PASS', `Atlas Mainframe connected. Latency: ${Date.now() - start}ms`);

                // 3. Obfuscated AI Nodes
                const nodes = [
                    {
                        name: 'EDGE_ROUTER',
                        url: 'https://api.orcarouter.ai/v1/chat/completions',
                        key: process.env.ORCAROUTER_API_KEY,
                        body: { model: "orcarouter/free", messages: [{ role: 'user', content: 'Ping' }], max_tokens: 5 }
                    }
                ];

                for (const n of nodes) {
                    start = Date.now();
                    sendLog(n.name, 'TESTING', `Handshaking with ${n.name}...`);
                    try {
                        const headers: any = { 'Content-Type': 'application/json' };
                        if (n.key) headers['Authorization'] = `Bearer ${n.key}`;
                        const res = await fetch(n.url, { method: 'POST', headers, body: JSON.stringify(n.body) });
                        if (!res.ok) throw new Error(`Node rejected payload (${res.status})`);
                        sendLog(n.name, 'PASS', `Connection established. Ping: ${Date.now() - start}ms`);
                    } catch (e: any) { sendLog(n.name, 'FAIL', e.message); }
                }

                // 4. Cloud Functions
                start = Date.now();
                sendLog('HARVESTER', 'TESTING', 'Testing data extraction nodes...');
                try {
                    const url = new URL(process.env.AZURE_SEARCH_FUNCTION_URL!);
                    url.searchParams.append("q", "test");
                    url.searchParams.append("mode", "basic");
                    const res = await fetch(url);
                    if (!res.ok) throw new Error(`Harvester offline`);
                    sendLog('HARVESTER', 'PASS', `Data retrieval nominal. Ping: ${Date.now() - start}ms`);
                } catch (e: any) { sendLog('HARVESTER', 'WARN', e.message); }

                sendLog('SYSTEM', 'PASS', 'Sweep complete. All reporting systems logged.');
                controller.close();
            } catch (e: any) {
                sendLog('FATAL', 'FAIL', e.message);
                controller.close();
            }
        }
    });

    return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } });
}
