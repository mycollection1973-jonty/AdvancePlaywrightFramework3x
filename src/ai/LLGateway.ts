// 10-11-2026

/**
 * LLGateway — one way to reach whichever LLM your company approves of.
 *
 *   const booking = await askJson<Booking>('Invent a booking for a family of four.');
 *
 * Five providers are wired up. Groq, OpenRouter, OpenAI and DeepSeek all speak the
 * OpenAI chat/completions dialect; Anthropic speaks its own, so each entry below
 * says which one it uses.
 *
 * Which provider gets used, in order:
 *   1. the `provider` argument on the call,
 *   2. `AI_PROVIDER` in .env,
 *   3. when neither is set, the first provider that has a key.
 *
 * A provider named by AI_PROVIDER is never swapped for a different one, even when
 * its key is missing. That setting is a company policy decision, so it fails loudly
 * rather than quietly calling somebody the company has not approved.
 *
 * Model ids change often. Override the default per provider with GROQ_MODEL,
 * OPENROUTER_MODEL, OPENAI_MODEL, ANTHROPIC_MODEL or DEEPSEEK_MODEL.
 */

import { envOr } from '@config/env';

export type ProviderName = 'groq' | 'openrouter' | 'openai' | 'anthropic' | 'deepseek';

interface Provider {
    keyVar : string;
    url : string;
    model : string;
    dialect : 'openai' | 'anthropic';
}

const PROVIDERS : Record<ProviderName, Provider> = {
    groq : {
        keyVar : 'GROQ_API_KEY',
        url : 'https://api.groq.com/openai/v1/chat/completions',
        model : 'llama-3.3-70b-versatile',
        dialect : 'openai',
    },
    openrouter : {
        keyVar : 'OPENROUTER_API_KEY',
        url : 'https://openrouter.ai/api/v1/chat/completions',
        model : 'meta-llama/llama-3.3-70b-instruct:free',
        dialect : 'openai',
    },
    openai : {
        keyVar : 'OPENAI_API_KEY',
        url : 'https://api.openai.com/v1/chat/completions',
        model : 'gpt-4o-mini',
        dialect : 'openai',
    },
    anthropic : {
        keyVar : 'ANTHROPIC_API_KEY',
        url : 'https://api.anthropic.com/v1/messages',
        model : 'claude-3-5-haiku-latest',
        dialect : 'anthropic',
    },
    deepseek : {
        keyVar : 'DEEPSEEK_API_KEY',
        url : 'https://api.deepseek.com/chat/completions',
        model : 'deepseek-chat',
        dialect : 'openai',
    },
};

export const PROVIDER_NAMES = Object.keys(PROVIDERS) as ProviderName[];

/** Reply shapes, only the parts we read. */
type LlmReply = {
    choices? : { message? : { content? : string } }[];
    content? : { text? : string }[];
};

export interface AskOptions {
    provider? : ProviderName;
    system? : string;
}

function keyFor(name : ProviderName) : string {
    return envOr(PROVIDERS[name].keyVar, '');
}

/** The providers that actually have a key set, in registry order. */
export function availableProviders() : ProviderName[] {
    return PROVIDER_NAMES.filter((name) => keyFor(name) !== '');
}

function resolveProvider(explicit? : ProviderName) : ProviderName {
    if (explicit) return explicit;

    const configured = envOr('AI_PROVIDER', '').toLowerCase();
    if (configured !== '') {
        if (!PROVIDER_NAMES.includes(configured as ProviderName)) {
            throw new Error(`[LLGateway] AI_PROVIDER "${configured}" is not one of: ${PROVIDER_NAMES.join(', ')}`);
        }
        return configured as ProviderName;
    }

    const available = availableProviders();
    if (available.length === 0) {
        const wanted = PROVIDER_NAMES.map((name) => PROVIDERS[name].keyVar).join(', ');
        throw new Error(`[LLGateway] no API key set. Set AI_PROVIDER plus one of: ${wanted}`);
    }
    return available[0];
}

/** Send the prompt to one provider and hand back the reply as text. */
async function chat(prompt : string, provider : ProviderName, system? : string) : Promise<string> {
    const config = PROVIDERS[provider];
    const key = keyFor(provider);
    if (key === '') {
        throw new Error(`[LLGateway] provider "${provider}" was selected but ${config.keyVar} is not set.`);
    }

    const model = envOr(`${provider.toUpperCase()}_MODEL`, '') || config.model;
    const isAnthropic = config.dialect === 'anthropic';

    // Anthropic authenticates with a header and needs max_tokens; the OpenAI
    // dialect wants a bearer token and a system message in the messages array.
    const headers : Record<string, string> = isAnthropic
        ? { 'x-api-key' : key, 'anthropic-version' : '2023-06-01' }
        : { Authorization : `Bearer ${key}` };

    const body = isAnthropic
        ? { model, max_tokens : 1024, system, messages : [{ role : 'user', content : prompt }] }
        : {
            model,
            messages : [
                ...(system ? [{ role : 'system', content : system }] : []),
                { role : 'user', content : prompt },
            ],
            response_format : { type : 'json_object' },
        };

    const response = await fetch(config.url, {
        method : 'POST',
        headers : { ...headers, 'Content-Type' : 'application/json' },
        body : JSON.stringify(body),
    });

    const raw = await response.text();
    if (!response.ok) {
        throw new Error(`[LLGateway] ${provider} returned ${response.status}: ${raw.slice(0, 300)}`);
    }

    const reply = JSON.parse(raw) as LlmReply;
    const text = isAnthropic ? reply.content?.[0]?.text : reply.choices?.[0]?.message?.content;
    if (typeof text !== 'string') {
        throw new Error(`[LLGateway] ${provider} returned no text. Raw: ${raw.slice(0, 300)}`);
    }
    return text;
}

function parseJson<T>(raw : string) : T {
    // Models wrap JSON in ``` fences even when told not to.
    const cleaned = raw.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    try {
        return JSON.parse(cleaned) as T;
    } catch {
        throw new Error(`[LLGateway] reply was not JSON. First 300 chars: ${raw.slice(0, 300)}`);
    }
}

/**
 * Ask the model a question, get an object back.
 *
 * The "answer in JSON" instruction is appended here rather than left to the
 * caller: OpenAI rejects `response_format: json_object` unless the word json
 * appears somewhere in the messages.
 */
export async function askJson<T>(prompt : string, options : AskOptions = {}) : Promise<T> {
    const provider = resolveProvider(options.provider);
    const reply = await chat(`${prompt}\n\nReply with a single JSON object and nothing else.`, provider, options.system);
    return parseJson<T>(reply);
}

export default askJson;
