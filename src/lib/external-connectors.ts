// src/lib/external-connectors.ts
// DATA INTO FILE: Search prompts, routing modes, combined code-architecture prompts, payloads.
// DATA OUT OF FILE: Parsed JSON responses, scraped web summaries, robust LLM strings, runtime metrics.
// AI CONTEXT: Isolated connection handlers for external infrastructure. Obfuscated vendor names/URLs from UI errors.

export const ORCAROUTER_MODELS = [
    'orcarouter/free',
    'qwen/qwen3.8-27b-free',
    'deepseek/deepseek-v4-flash-free',
    'tencent/hy3-free',
] as const;

export type OrcaModel = typeof ORCAROUTER_MODELS[number];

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

export async function executeAtomesusWithRetry(
    messages: any[],
    forceJson: boolean = false,
    maxRetries: number = 2,
    model: OrcaModel = 'orcarouter/free'
): Promise<{ content: string, tokens: { prompt: number, completion: number }, time_sec: number }> {
    let lastError = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        const start = performance.now();
        try {
            const payload: any = { model, messages };
            const res = await fetch('https://api.orcarouter.ai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + (process.env.ORCAROUTER_API_KEY || '')
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                if (res.status === 401 || res.status === 402) {
                    throw new Error(`AUTH_CREDITS_ERROR: System configuration invalid or capacity reached.`);
                }
                const safeErrorMessage = errorData?.error?.message ? errorData.error.message : 'Invalid request payload';
                throw new Error(`Secure Core Error (HTTP ${res.status}): ${safeErrorMessage}`);
            }

            const data = await res.json();
            let content = data.choices?.[0]?.message?.content || '';

            const tokens = {
                prompt: data.usage?.prompt_tokens || Math.ceil(JSON.stringify(messages).length / 4),
                completion: data.usage?.completion_tokens || Math.ceil(content.length / 4)
            };

            if (forceJson) {
                const safeRegex = new RegExp('`{3}(?:json)?\\n([\\s\\S]*?)\\n`{3}');
                const jsonMatch = content.match(safeRegex);
                if (jsonMatch) content = jsonMatch[1];
                JSON.parse(content);
            }

            return { content, tokens, time_sec: (performance.now() - start) / 1000 };
        } catch (err: any) {
            lastError = err;
            if (err.message.includes('AUTH_CREDITS_ERROR')) throw err;
            if (attempt < maxRetries) await new Promise(r => setTimeout(r, 1500 * (attempt + 1)));
        }
    }
    throw new Error(`Primary logic engine failed after ${maxRetries} retries. Diagnostic: ${lastError?.message}`);
}

export async function executeAzureDeepSearch(userPrompt: string, mode: 'basic' | 'normal' | 'deep'): Promise<{ summary: string, time_sec: number }> {
    const start = performance.now();
    try {
        const searchUrl = new URL(process.env.AZURE_SEARCH_FUNCTION_URL!);
        searchUrl.searchParams.append("q", userPrompt);
        searchUrl.searchParams.append("mode", mode);
        const searchRes = await fetchWithTimeout(searchUrl, { timeout: 35000 });
        if (!searchRes.ok) throw new Error(`Cloud Processing Error: HTTP ${searchRes.status}`);

        const searchData = await searchRes.json();
        return { summary: searchData.summary || "", time_sec: (performance.now() - start) / 1000 };
    } catch (e: any) {
        throw new Error(`Cloud Extraction Nodes Degraded: Data parsing error.`);
    }
}

export async function executeAwsLambdaCodingSandbox(combinedPrompt: string): Promise<{ reply?: string; task_id?: string; time_sec: number }> {
    const start = performance.now();
    try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (process.env.AWS_LAMBDA_AUTH_TOKEN) {
            headers.Authorization = 'Bearer ' + process.env.AWS_LAMBDA_AUTH_TOKEN;
        }
        const awsRes = await fetchWithTimeout(process.env.AWS_LAMBDA_URL!, {
            method: 'POST',
            headers,
            body: JSON.stringify({ prompt: combinedPrompt, complexity: 'complex' }),
            timeout: 25000
        });
        if (!awsRes.ok) throw new Error(`Sandbox Execution Error: HTTP ${awsRes.status}`);
        const data = await awsRes.json();
        return { ...data, time_sec: (performance.now() - start) / 1000 };
    } catch (e: any) {
        throw new Error(`Isolated Sandbox Error: Sequence timed out or failed to compile.`);
    }
}
