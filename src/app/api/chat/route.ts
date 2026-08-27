// src/app/api/chat/route.ts
// DATA INTO FILE: User request payload containing messages, session metadata, memory boost, and quick mode toggles.
// DATA OUT OF FILE: SSE stream of the agent response, including Server-Sent-Events keep-alive chunks to prevent Edge timeouts.
// AI CONTEXT: Added Payload Sanitization to strip React 'id' properties to prevent 400 Bad Request errors from strict APIs.

import { createClient } from '@/utils/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { processAgent } from '@/lib/chat-orchestrator';
import { OrcaModel } from '@/lib/external-connectors';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { 
    messages, 
    mode = 'NORMAL_LOCAL', 
    isIncognito = false, 
    sessionId, 
    isMemoryBoost = false, 
    isQuickMode = false,
    selectedModel = 'orcarouter/free'
  } = body;

  // FIX: Sanitize messages to ONLY include role and content (removes 'id', 'isHidden' which crashes LLM APIs)
  const sanitizedMessages = messages.map((m: any) => ({
      role: m.role,
      content: m.content
  }));

  const safeSessionId = sessionId || crypto.randomUUID();

  try {
      const encoder = new TextEncoder();
      const readableStream = new ReadableStream({
          async start(controller) {
              const sendChunk = (text: string) => {
                  try { controller.enqueue(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`)); } catch(e){}
              };
              
              // Keep-Alive interval prevents Vercel 504 Gateway Timeout during heavy compute.
              const keepAlive = setInterval(() => {
                  try { controller.enqueue(encoder.encode(`: keep-alive\n\n`)); } catch(e){}
              }, 4000);

              try {
                  sendChunk(" "); 
                  // Pass the sanitized messages here instead of the raw frontend messages
                  await processAgent(user, sanitizedMessages, mode, isIncognito, safeSessionId, isMemoryBoost, isQuickMode, selectedModel as OrcaModel, sendChunk);
              } catch (error: any) {
                  sendChunk(`\n\n[SYS_ERR] Core matrix destabilized: ${error.message}`);
              } finally {
                  clearInterval(keepAlive);
                  try {
                      controller.enqueue(encoder.encode('data: [DONE]\n\n'));
                      controller.close();
                  } catch(e){}
              }
          }
      });
      return new Response(readableStream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' } });
  } catch (error: any) { 
      return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
