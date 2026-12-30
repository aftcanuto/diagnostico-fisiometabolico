import { notFound } from 'next/navigation';
import { jumpAnalysisUsable } from '@/lib/jump-test';
import { anthropometryAnalysisUsable } from '@/lib/anthropometry-record';
import { unstable_noStore as noStore } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/server';
import { PortalPaciente } from '@/components/PortalPaciente';
const portalStyles = {
  portalPage:'portalPage', topHeader:'topHeader', topHeaderInner:'topHeaderInner',
  brandLogo:'brandLogo', topDivider:'topDivider', topEyebrow:'topEyebrow', topTitle:'topTitle',
  clinicName:'clinicName', content:'content',
} as const;

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

export default async function PortalPacientePage(props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  noStore();
  const supabase = createAdminClient();
  const { data: tok, error: tokenError } = await supabase
    .from('paciente_tokens')
    .select('token, paciente_id, avaliador_id, expira_em, revogado')
    .eq('token', params.token)
    .maybeSingle();

  if (tokenError || !tok || tok.revogado || new Date(tok.expira_em).getTime() < Date.now()) return notFound();

  const [{ data: paciente }, { data: avaliador }, { data: avaliacoes }] = await Promise.all([
    supabase.from('pacientes').select('*').eq('id', tok.paciente_id).single(),
    supabase.from('avaliadores').select('nome, crefito_crm, especialidade').eq('id', tok.avaliador_id).maybeSingle(),
    supabase
      .from('avaliacoes')
      .select(`
        id, clinica_id, avaliador_id, data, tipo, status, modulos_selecionados,
        scores(*),
        antropometria(*),
        bioimpedancia(*),
        forca(*),
        flexibilidade(*),
        rml(*),
        cardiorrespiratorio(*),
        posturografia(*),
        termografia(*),
        jump_test(*),
        sinais_vitais(*),
        biomecanica_corrida(*),
        analises_ia(tipo, conteudo, texto_editado, conteudo_paciente, texto_paciente_editado, plano_acao, gerado_em)
      `)
      .eq('paciente_id', tok.paciente_id)
      .eq('status', 'finalizada')
      .order('data', { ascending: true }),
  ]);

  if (!paciente) return notFound();

  const clinicaId = paciente.clinica_id ?? (avaliacoes ?? []).find((a: any) => a.clinica_id)?.clinica_id ?? null;
  const { data: clinica } = clinicaId
    ? await supabase
      .from('clinicas')
      .select('nome, logo_url, telefone, email, endereco, site, instagram')
      .eq('id', clinicaId)
      .maybeSingle()
    : { data: null };

  const avaliacaoIds = (avaliacoes ?? []).map((a: any) => a.id);
  const { data: planosAlimentares } = avaliacaoIds.length
    ? await supabase
      .from('plano_alimentar_avaliacoes')
      .select('*')
      .in('avaliacao_id', avaliacaoIds)
    : { data: [] };
  const planoAlimentarMap = Object.fromEntries((planosAlimentares ?? []).map((p: any) => [p.avaliacao_id, p]));

  const normalizadas = (avaliacoes ?? []).map((a: any) => {
    const um = (v: any) => Array.isArray(v) ? (v[0] ?? null) : v;
    const analises = Array.isArray(a.analises_ia)
      ? Object.fromEntries(a.analises_ia.filter((ia: any) => ia.tipo !== 'anamnese' && jumpAnalysisUsable(ia, um(a.jump_test)) && anthropometryAnalysisUsable(ia, um(a.antropometria))).map((ia: any) => [
          ia.tipo,
          {
            conteudo: ia.conteudo,
            texto_editado: ia.texto_editado,
            conteudo_paciente: ia.conteudo_paciente,
            texto_paciente_editado: ia.texto_paciente_editado,
            plano_acao: ia.plano_acao,
            gerado_em: ia.gerado_em,
          },
        ]))
      : {};

    return {
      ...a,
      scores: um(a.scores),
      antropometria: um(a.antropometria),
      bioimpedancia: um(a.bioimpedancia),
      forca: um(a.forca),
      flexibilidade: um(a.flexibilidade),
      rml: um(a.rml),
      cardiorrespiratorio: um(a.cardiorrespiratorio),
      posturografia: um(a.posturografia),
      termografia: um(a.termografia),
      jump_test: um(a.jump_test),
      sinais_vitais: um(a.sinais_vitais),
      biomecanica_corrida: um(a.biomecanica_corrida),
      plano_alimentar: planoAlimentarMap[a.id] ?? null,
      analises_ia: analises,
    };
  });

  return (
    <div className={portalStyles.portalPage}>
      <header className={portalStyles.topHeader}>
        <div className={portalStyles.topHeaderInner}>
          <img className={portalStyles.brandLogo} src={clinica?.logo_url || '/assets/report-v5/logo.png'} alt={clinica?.nome ?? 'MedFit Saúde e Bem-estar'} />
          <div className={portalStyles.topDivider}/>
          <div>
            <div className={portalStyles.topEyebrow}>Portal do paciente</div>
            <div className={portalStyles.topTitle}>Relatório de avaliação fisiometabólica</div>
          </div>
          <div className={portalStyles.clinicName}>{clinica?.nome ?? 'MedFit Saúde e Bem-estar'}</div>
        </div>
      </header>

      <main className={portalStyles.content}>
        <PortalPaciente
          paciente={paciente}
          avaliador={avaliador ? { nome: avaliador.nome, conselho: avaliador.crefito_crm, especialidade: avaliador.especialidade } : null}
          clinica={clinica}
          avaliacoes={normalizadas}
        />
      </main>
    </div>
  );
}
