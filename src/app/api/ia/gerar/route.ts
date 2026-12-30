import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { usuarioPodeAcessarAvaliacao } from '@/lib/api/permissions';
import { gerarAnaliseModulo, gerarConclusaoGlobal, gerarAnaliseEvolucao, type TipoAnalise } from '@/lib/ai/service';
import { CONTEXTO_AVALIADOR_MAX } from '@/lib/ai/evidence';

export const runtime = 'nodejs';
export const maxDuration = 180;

const TIPOS_IA = new Set([
  'anamnese',
  'sinais_vitais',
  'posturografia',
  'termografia',
  'jump_test',
  'bioimpedancia',
  'antropometria',
  'flexibilidade',
  'forca',
  'rml',
  'cardiorrespiratorio',
  'biomecanica_corrida',
  'conclusao_global',
  'evolucao',
]);

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json();
  const { avaliacaoId } = body;
  const contexto = body.contextoAvaliador ?? '';
  if (typeof contexto !== 'string' || contexto.length > CONTEXTO_AVALIADOR_MAX) {
    return NextResponse.json({ error: 'Contexto do avaliador inválido.' }, { status: 400 });
  }
  const tipo = body.tipo ?? body.modulo;
  if (!avaliacaoId || !tipo || !TIPOS_IA.has(tipo)) {
    return NextResponse.json({ error: 'parametros invalidos' }, { status: 400 });
  }

  const permitido = await usuarioPodeAcessarAvaliacao(user.id, avaliacaoId);
  if (!permitido) {
    return NextResponse.json({ error: 'sem permissao para esta avaliacao' }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data: avaliacao, error: avaliacaoError } = await admin
    .from('avaliacoes')
    .select('id, clinica_id')
    .eq('id', avaliacaoId)
    .maybeSingle();

  if (avaliacaoError || !avaliacao?.clinica_id) {
    return NextResponse.json({ error: 'avaliacao nao encontrada' }, { status: 404 });
  }

  const { data: clinica } = await admin
    .from('clinicas')
    .select('ia_habilitada, ativa')
    .eq('id', avaliacao.clinica_id)
    .maybeSingle();

  if (!clinica?.ia_habilitada || !clinica?.ativa) {
    return NextResponse.json({ error: 'IA nao habilitada para sua clinica' }, { status: 403 });
  }

  try {
    let conteudo: any;
    if (tipo === 'conclusao_global') conteudo = await gerarConclusaoGlobal(avaliacaoId, contexto);
    else if (tipo === 'evolucao') conteudo = await gerarAnaliseEvolucao(avaliacaoId, contexto);
    else conteudo = await gerarAnaliseModulo(avaliacaoId, tipo as TipoAnalise, contexto);
    return NextResponse.json({ ok: true, conteudo });
  } catch (err: any) {
    console.error('Erro IA:', err);
    const status = err?.code === 'CLAUDE_MODEL_UNAVAILABLE' ? 400 : 500;
    return NextResponse.json({ error: err.message ?? 'Erro ao gerar analise' }, { status });
  }
}
