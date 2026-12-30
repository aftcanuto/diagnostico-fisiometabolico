/**
 * Cliente de IA unificado. Detecta automaticamente qual provedor usar:
 * - ANTHROPIC_API_KEY usa Claude
 * - OPENAI_API_KEY usa GPT
 */

export interface LLMOptions {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
  jsonSchema?: 'analise' | 'conclusao_global';
}

export interface LLMResponse {
  stopReason: string | null;
  text: string;
  modelo: string;
  tokensIn: number;
  tokensOut: number;
  custoUsd: number;
}

const PRICING = {
  'claude-sonnet-5': { in: 3 / 1e6, out: 15 / 1e6 },
  'claude-sonnet-4-6': { in: 3 / 1e6, out: 15 / 1e6 },
  'claude-haiku-4-5-20251001': { in: 1 / 1e6, out: 5 / 1e6 },
  'claude-haiku-4-5': { in: 1 / 1e6, out: 5 / 1e6 },
  'claude-sonnet-4-20250514': { in: 3 / 1e6, out: 15 / 1e6 },
  'claude-3-7-sonnet-20250219': { in: 3 / 1e6, out: 15 / 1e6 },
  'claude-3-5-sonnet-20241022': { in: 3 / 1e6, out: 15 / 1e6 },
  'claude-3-5-haiku-20241022': { in: 0.8 / 1e6, out: 4 / 1e6 },
  'gpt-4o': { in: 2.5 / 1e6, out: 10 / 1e6 },
  'gpt-4o-mini': { in: 0.15 / 1e6, out: 0.6 / 1e6 },
};

const CLAUDE_DEFAULT = 'claude-sonnet-5';
const CLAUDE_FALLBACKS = [
  CLAUDE_DEFAULT,
  'claude-sonnet-4-6',
  'claude-haiku-4-5',
  'claude-haiku-4-5-20251001',
  'claude-3-7-sonnet-20250219',
  'claude-3-5-sonnet-20241022',
  'claude-3-5-haiku-20241022',
];

const ANALISE_JSON_TOOL = {
  name: 'emitir_analise_json',
  description: 'Retorna a analise clinica em JSON estruturado para o sistema.',
  input_schema: {
    type: 'object',
    additionalProperties: true,
    required: ['interpretacao', 'achados', 'recomendacoes', 'versao_paciente'],
    properties: {
      resumo_clinico: { type: 'string' },
      relatorio_global: { type: 'string' },
      resumo_executivo: { type: 'string' },
      interpretacao: { type: 'string', minLength: 20 },
      achados: { type: 'array', minItems: 1, items: { type: 'string', minLength: 12 } },
      principais_achados: { type: 'array', items: { type: 'string' } },
      pontos_fortes: { type: 'array', items: { type: 'string' } },
      pontos_criticos: { type: 'array', items: { type: 'string' } },
      riscos: { type: 'array', items: { type: 'string' } },
      riscos_atencoes: { type: 'array', items: { type: 'string' } },
      beneficios: { type: 'array', items: { type: 'string' } },
      recomendacoes: { type: 'array', minItems: 1, items: { type: 'string', minLength: 12 } },
      recomendacoes_praticas: { type: 'array', items: { type: 'string' } },
      encaminhamento: { type: 'string' },
      limitacoes: { type: 'string' },
      versao_paciente: { type: 'string', minLength: 20 },
      mensagem_paciente: { type: 'string' },
      alertas: { type: 'array', items: { type: 'string' } },
      prioridades: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: true,
          properties: {
            titulo: { type: 'string' },
            acao: { type: 'string' },
            prazo: { type: 'string' },
          },
        },
      },
      tendencias: { type: 'array', items: { type: 'string' } },
      progressos: { type: 'array', items: { type: 'string' } },
      regressoes: { type: 'array', items: { type: 'string' } },
      proximos_passos: { type: 'array', items: { type: 'string' } },
    },
  },
};

const CONCLUSAO_GLOBAL_JSON_TOOL = {
  name: 'emitir_conclusao_global_json',
  description: 'Retorna os campos estruturados de apoio a conclusao clinica global.',
  input_schema: {
    type: 'object',
    additionalProperties: false,
    required: [
      'mensagem_paciente',
      'resumo_executivo',
      'pontos_fortes',
      'pontos_criticos',
      'prioridades',
    ],
    properties: {
      mensagem_paciente: { type: 'string', maxLength: 600 },
      resumo_executivo: { type: 'string', minLength: 40, maxLength: 700 },
      pontos_fortes: { type: 'array', maxItems: 4, items: { type: 'string', maxLength: 240 } },
      pontos_criticos: { type: 'array', maxItems: 4, items: { type: 'string', maxLength: 240 } },
      prioridades: {
        type: 'array',
        maxItems: 4,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['titulo', 'acao', 'prazo'],
          properties: {
            titulo: { type: 'string', maxLength: 100 },
            acao: { type: 'string', maxLength: 300 },
            prazo: { type: 'string', maxLength: 80 },
          },
        },
      },
    },
  },
};

function jsonTool(opts: LLMOptions) {
  return opts.jsonSchema === 'conclusao_global'
    ? CONCLUSAO_GLOBAL_JSON_TOOL
    : ANALISE_JSON_TOOL;
}

function claudeOutputSchema(schema: Record<string, any>): Record<string, any> {
  const { minLength, maxLength, maxItems, properties, items, ...rest } = schema;
  return {
    ...rest,
    ...(properties ? {
      additionalProperties: false,
      properties: Object.fromEntries(Object.entries(properties).map(([key, value]) =>
        [key, claudeOutputSchema(value as Record<string, any>)])),
    } : {}),
    ...(items ? { items: claudeOutputSchema(items) } : {}),
  };
}

function normalizarModeloClaude(modelo?: string) {
  if (!modelo) return CLAUDE_DEFAULT;
  return modelo;
}

let modelosClaudeCache: string[] | null = null;

async function listarModelosClaudeDisponiveis(): Promise<string[]> {
  if (modelosClaudeCache) return modelosClaudeCache;
  try {
    const res = await fetch('https://api.anthropic.com/v1/models?limit=100', {
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01',
      },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const body = await res.json();
    const modelos = (body.data ?? [])
      .map((item: any) => item?.id)
      .filter((id: any): id is string => typeof id === 'string' && id.startsWith('claude-'));
    modelosClaudeCache = modelos;
    return modelos;
  } catch {
    return [];
  }
}

export async function llmCall(opts: LLMOptions): Promise<LLMResponse> {
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      return await callClaude(opts);
    } catch (error: any) {
      if (process.env.OPENAI_API_KEY && error?.code === 'CLAUDE_MODEL_UNAVAILABLE') {
        return callOpenAI(opts);
      }
      throw error;
    }
  }
  if (process.env.OPENAI_API_KEY) {
    return callOpenAI(opts);
  }
  throw new Error(
    'Nenhuma chave de IA configurada. Preencha ANTHROPIC_API_KEY no .env.local para usar Claude ou OPENAI_API_KEY para usar OpenAI.'
  );
}

async function callClaude(opts: LLMOptions): Promise<LLMResponse> {
  const preferido = normalizarModeloClaude(process.env.ANTHROPIC_MODEL);
  const disponiveis = await listarModelosClaudeDisponiveis();
  const candidatos = [preferido, ...CLAUDE_FALLBACKS, ...disponiveis]
    .filter((m, i, arr) => arr.indexOf(m) === i);
  const modelos = disponiveis.length
    ? candidatos.filter(modelo =>
        disponiveis.includes(modelo) ||
        modelo === process.env.ANTHROPIC_MODEL
      )
    : candidatos;
  const erros: string[] = [];

  for (const modelo of modelos) {
    try {
      return await callClaudeComModelo(opts, modelo);
    } catch (error: any) {
      if (error?.code !== 'CLAUDE_MODEL_UNAVAILABLE') throw error;
      erros.push(`${modelo}: ${error.message}`);
    }
  }

  const error: any = new Error(
    'Nenhum modelo Claude disponivel para esta chave Anthropic aceitou a solicitacao. ' +
    'Verifique a chave, os creditos e as permissoes da conta Anthropic. ' +
    'Tambem e possivel configurar OPENAI_API_KEY para usar OpenAI como fallback.'
  );
  error.code = 'CLAUDE_MODEL_UNAVAILABLE';
  error.details = erros;
  throw error;
}

async function callClaudeComModelo(opts: LLMOptions, modelo: string): Promise<LLMResponse> {
  const tool = jsonTool(opts);
  const structuredOutput = opts.json && opts.jsonSchema;
  const outputSchema = opts.jsonSchema === 'analise'
    ? {
        type: 'object',
        required: ANALISE_JSON_TOOL.input_schema.required,
        properties: {
          interpretacao: { type: 'string' },
          achados: { type: 'array', minItems: 1, items: { type: 'string' } },
          recomendacoes: { type: 'array', minItems: 1, items: { type: 'string' } },
          versao_paciente: { type: 'string' },
        },
      }
    : tool.input_schema;
  const system = opts.system + (structuredOutput
    ? '\n\nSiga apenas os campos do schema de saida da API. Inclua limitacoes e alertas relevantes na interpretacao.'
    : opts.json
    ? '\n\nResponda APENAS com um objeto JSON valido. Nao use markdown, nao use ``` e nao escreva texto antes ou depois do JSON.'
    : '');

  const aceitaTemperature = !(
    modelo === 'claude-sonnet-5' ||
    /^claude-opus-(4-[7-9]|[5-9])(?:-|$)/.test(modelo)
  );
  const body: any = {
    model: modelo,
    max_tokens: opts.maxTokens ?? 1500,
    ...(modelo === 'claude-sonnet-5' ? { thinking: { type: 'disabled' } } : {}),
    ...(aceitaTemperature ? { temperature: opts.temperature ?? 0.4 } : {}),
    system,
    messages: [{ role: 'user', content: opts.user }],
    ...(structuredOutput
      ? { output_config: { format: { type: 'json_schema', schema: claudeOutputSchema(outputSchema) } } }
      : opts.json
      ? {
          tools: [tool],
          tool_choice: { type: 'tool', name: tool.name },
        }
      : {}),
  };

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const erro = await res.text();
    if (res.status === 404) {
      const error: any = new Error(`modelo indisponivel (${res.status})`);
      error.code = 'CLAUDE_MODEL_UNAVAILABLE';
      error.raw = erro;
      throw error;
    }
    throw new Error(`Claude API: ${res.status} ${erro}`);
  }
  const data = await res.json();

  const toolUse = Array.isArray(data.content)
    ? data.content.find((item: any) => item?.type === 'tool_use' && item?.name === tool.name)
    : null;
  const textBlock = Array.isArray(data.content)
    ? data.content.find((item: any) => item?.type === 'text' && item?.text)
    : null;
  const text = structuredOutput && data.stop_reason === 'max_tokens' ? ''
    : toolUse?.input ? JSON.stringify(toolUse.input) : (textBlock?.text ?? '');
  const tokensIn = data.usage?.input_tokens ?? 0;
  const tokensOut = data.usage?.output_tokens ?? 0;
  const price = (PRICING as any)[modelo] ?? PRICING[CLAUDE_DEFAULT];
  const custoUsd = tokensIn * price.in + tokensOut * price.out;

  return { text, modelo, tokensIn, tokensOut, custoUsd, stopReason: data.stop_reason ?? null };
}

async function callOpenAI(opts: LLMOptions): Promise<LLMResponse> {
  const modelo = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const tool = jsonTool(opts);
  const body: any = {
    model: modelo,
    max_tokens: opts.maxTokens ?? 1500,
    temperature: opts.temperature ?? 0.4,
    messages: [
      { role: 'system', content: opts.system + (opts.json ? '\n\nResponda APENAS com JSON valido.' : '') },
      { role: 'user', content: opts.user },
    ],
    ...(opts.jsonSchema === 'conclusao_global'
      ? {
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: tool.name,
              strict: true,
              schema: tool.input_schema,
            },
          },
        }
      : opts.json ? { response_format: { type: 'json_object' } } : {}),
  };

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY!}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`OpenAI API: ${res.status} ${await res.text()}`);
  const data = await res.json();

  const text = data.choices?.[0]?.message?.content ?? '';
  const tokensIn = data.usage?.prompt_tokens ?? 0;
  const tokensOut = data.usage?.completion_tokens ?? 0;
  const price = (PRICING as any)[modelo] ?? PRICING['gpt-4o-mini'];
  const custoUsd = tokensIn * price.in + tokensOut * price.out;

  return { text, modelo, tokensIn, tokensOut, custoUsd, stopReason: data.choices?.[0]?.finish_reason ?? null };
}

export function parseJSON(txt: string): any {
  const clean = txt.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
  if (!clean) throw new Error('Resposta da IA vazia');

  try { return JSON.parse(clean); }
  catch {
    const bloco = extrairBlocoJson(clean);
    if (bloco) {
      try { return JSON.parse(bloco); } catch {}
    }

    return {
      resumo_clinico: 'A IA retornou uma analise em texto livre. Revise o conteudo antes de liberar ao paciente.',
      achados: [],
      principais_achados: [],
      interpretacao: clean,
      riscos: [],
      riscos_atencoes: [],
      beneficios: [],
      recomendacoes: [],
      recomendacoes_praticas: [],
      encaminhamento: '',
      limitacoes: 'Resposta convertida automaticamente porque o modelo nao retornou JSON estruturado.',
      versao_paciente: 'A analise foi gerada e deve ser revisada pelo avaliador antes da liberacao.',
      alertas: ['Revisar e salvar a analise antes de finalizar o laudo.'],
    };
  }
}

function extrairBlocoJson(txt: string) {
  const inicio = txt.search(/[\{\[]/);
  if (inicio < 0) return null;

  const abre = txt[inicio];
  const fecha = abre === '{' ? '}' : ']';
  let profundidade = 0;
  let emString = false;
  let escape = false;

  for (let i = inicio; i < txt.length; i += 1) {
    const ch = txt[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === '\\') {
      escape = true;
      continue;
    }
    if (ch === '"') {
      emString = !emString;
      continue;
    }
    if (emString) continue;
    if (ch === abre) profundidade += 1;
    if (ch === fecha) profundidade -= 1;
    if (profundidade === 0) return txt.slice(inicio, i + 1);
  }

  return null;
}
