import type { ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Globe2, Instagram, Layers3, LayoutGrid, Mail, MapPin, MessageCircle, Sparkles } from 'lucide-react';
import { createAdminClient } from '@/lib/supabase/server';
import { CatalogoProdutoCard } from '@/components/CatalogoProdutoCard';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type Produto = {
  id: string;
  nome: string;
  subtitulo?: string | null;
  descricao?: string | null;
  selo?: string | null;
  preco?: number | string | null;
  preco_sob_consulta?: boolean | null;
  sinal_percentual?: number | string | null;
  duracao_minutos?: number | null;
  imagem_url?: string | null;
  imagem_posicao_x?: number | null;
  imagem_posicao_y?: number | null;
  imagem_zoom?: number | null;
  itens_inclusos?: unknown;
  beneficios?: unknown;
  pacote_itens?: unknown;
  whatsapp_texto?: string | null;
  destaque?: boolean | null;
  categoria?: string | null;
  tipo_comercial?: 'servico' | 'combo' | null;
  agenda_dias_semana?: number[] | null;
  agenda_periodos?: string[] | null;
  agenda_horarios?: Record<string, string[]> | null;
  exigir_data_agendamento?: boolean | null;
  checkout_resumo_texto?: string | null;
  politica_pagamento?: string | null;
  mensagem_pos_pagamento?: string | null;
};

type Clinica = {
  id: string;
  nome: string;
  logo_url?: string | null;
  telefone?: string | null;
  email?: string | null;
  site?: string | null;
  instagram?: string | null;
  endereco?: string | null;
  cor_primaria?: string | null;
  cor_secundaria?: string | null;
  catalogo_titulo?: string | null;
  catalogo_subtitulo?: string | null;
  catalogo_rodape_titulo?: string | null;
  catalogo_rodape_texto?: string | null;
};

function normalizarUrl(url?: string | null) {
  if (!url) return null;
  const clean = String(url).trim();
  if (!clean) return null;
  if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('mailto:')) return clean;
  return `https://${clean}`;
}

function normalizarInstagram(valor?: string | null, nomeClinica?: string | null) {
  const clean = String(valor ?? '').trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  if (lower.includes('instagram.com/')) return normalizarUrl(clean);
  if (clean.startsWith('@')) return `https://www.instagram.com/${clean.slice(1)}`;
  if (!clean.includes('.') && !clean.includes('/')) return `https://www.instagram.com/${clean}`;
  if (nomeClinica?.toLowerCase().includes('medfit') && lower.includes('medfit')) {
    return 'https://www.instagram.com/medfitsaude';
  }
  return normalizarUrl(clean);
}

function whatsappUrl(telefone?: string | null) {
  const digits = String(telefone ?? '').replace(/\D/g, '');
  if (!digits) return null;
  const numero = digits.startsWith('55') ? digits : `55${digits}`;
  return `https://wa.me/${numero}`;
}

type VistaCatalogo = 'destaques' | 'todos' | 'combos';

function hrefVitrine(clinicaId: string, vista: VistaCatalogo, categoria?: string | null) {
  const query = new URLSearchParams({ vista });
  if (vista === 'todos' && categoria) query.set('categoria', categoria);
  return `/catalogo/${clinicaId}?${query.toString()}`;
}

export default async function CatalogoPage(props: {
  params: Promise<{ clinicaId: string }>;
  searchParams: Promise<{ vista?: string; categoria?: string }>;
}) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const admin = createAdminClient();
  const { data: clinica } = await admin
    .from('clinicas')
    .select('id,nome,logo_url,telefone,email,site,instagram,endereco,cor_primaria,cor_secundaria,catalogo_titulo,catalogo_subtitulo,catalogo_rodape_titulo,catalogo_rodape_texto')
    .eq('id', params.clinicaId)
    .maybeSingle();

  if (!clinica) notFound();

  const { data: produtos } = await admin
    .from('catalogo_produtos')
    .select('id,nome,subtitulo,descricao,selo,preco,preco_sob_consulta,sinal_percentual,duracao_minutos,imagem_url,imagem_posicao_x,imagem_posicao_y,imagem_zoom,itens_inclusos,beneficios,pacote_itens,whatsapp_texto,destaque,categoria,tipo_comercial,ativo,ordem,agenda_dias_semana,agenda_periodos,agenda_horarios,exigir_data_agendamento,checkout_resumo_texto,politica_pagamento,mensagem_pos_pagamento')
    .eq('clinica_id', params.clinicaId)
    .eq('ativo', true)
    .order('destaque', { ascending: false })
    .order('ordem')
    .order('nome');

  const pri = '#1D9E75';
  const site = normalizarUrl(clinica.site);
  const whatsapp = whatsappUrl(clinica.telefone);
  const instagram = normalizarInstagram(clinica.instagram, clinica.nome);
  const tituloCatalogo = clinica.catalogo_titulo?.trim() || 'Escolha o produto ideal para sua avaliação';
  const subtituloCatalogo = clinica.catalogo_subtitulo?.trim()
    || 'Conheca os servicos disponiveis, veja beneficios, valores e fale com a equipe para agendar ou tirar duvidas.';
  const rodapeTitulo = clinica.catalogo_rodape_titulo?.trim() || clinica.nome;
  const rodapeTexto = clinica.catalogo_rodape_texto?.trim() || clinica.endereco;
  const todosProdutos = (produtos ?? []) as Produto[];
  const categorias = [...new Set(todosProdutos.map(produto => produto.categoria?.trim() || 'Outros'))]
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const totalDestaques = todosProdutos.filter(produto => produto.destaque).length;
  const totalCombos = todosProdutos.filter(produto => produto.tipo_comercial === 'combo').length;
  const vistaSolicitada = ['destaques', 'todos', 'combos'].includes(searchParams.vista ?? '')
    ? searchParams.vista as VistaCatalogo
    : null;
  const vista: VistaCatalogo = vistaSolicitada ?? (totalDestaques ? 'destaques' : 'todos');
  const categoriaAtiva = vista === 'todos' && categorias.includes(searchParams.categoria ?? '')
    ? searchParams.categoria ?? null
    : null;
  const produtosVisiveis = todosProdutos.filter(produto => {
    if (vista === 'destaques') return !!produto.destaque;
    if (vista === 'combos') return produto.tipo_comercial === 'combo';
    return !categoriaAtiva || (produto.categoria?.trim() || 'Outros') === categoriaAtiva;
  });
  const tituloSecao = vista === 'destaques'
    ? 'Serviços em destaque'
    : vista === 'combos'
      ? 'Combos e experiências completas'
      : categoriaAtiva || 'Todos os serviços';

  return (
    <main className="min-h-screen bg-[#F5F6F3] text-[#0C0C0C]">
      <section className="border-b border-[#DFE4DF] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            {clinica.logo_url ? (
              <img src={clinica.logo_url} alt="" className="h-12 w-12 rounded-2xl border border-[#E5DDD2] bg-white object-contain shadow-sm" />
            ) : (
              <div className="grid h-12 w-12 place-items-center rounded-2xl text-white shadow-sm" style={{ background: pri }}>
                {clinica.nome?.charAt(0) || 'D'}
              </div>
            )}
            <div>
              <div className="font-semibold tracking-[-0.02em]">{clinica.nome}</div>
              <div className="text-xs text-[#5A5A5A]">Produtos e serviços</div>
            </div>
          </div>
          <div className="hidden items-center gap-2 md:flex">
            {whatsapp && <a className="rounded-full border border-[#155C47]/15 bg-[#FFFAF5] px-4 py-2 text-sm font-semibold text-[#155C47] shadow-sm hover:bg-[#E8F7F1]" href={whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>}
            {site && <a className="rounded-full border border-[#155C47]/15 bg-[#FFFAF5] px-4 py-2 text-sm font-semibold text-[#155C47] shadow-sm hover:bg-[#E8F7F1]" href={site} target="_blank" rel="noreferrer">Site</a>}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10 md:py-14">
        <div className="max-w-3xl border-l-4 border-[#1D9E75] pl-5 md:pl-7">
            <p className="mb-3 text-xs font-bold uppercase text-[#155C47]">Catálogo da clínica</p>
            <h1 className="font-serif text-4xl font-semibold leading-tight text-[#111713] md:text-5xl">{tituloCatalogo}</h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-[#5A5A5A] md:text-base">
              {subtituloCatalogo}
            </p>
        </div>

        {!todosProdutos.length ? (
          <div className="mt-8 rounded-lg border border-[#DFE4DF] bg-white p-10 text-center text-[#5A5A5A]">
            Nenhum produto ativo cadastrado no momento.
          </div>
        ) : (
          <div className="mt-10">
            <nav aria-label="Seções da vitrine" className="flex gap-2 overflow-x-auto border-b border-[#DCE4DE] pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <VitrineTab
                href={hrefVitrine(params.clinicaId, 'destaques')}
                ativo={vista === 'destaques'}
                label="Destaques"
                quantidade={totalDestaques}
                icon={<Sparkles className="h-4 w-4" />}
              />
              <VitrineTab
                href={hrefVitrine(params.clinicaId, 'todos')}
                ativo={vista === 'todos'}
                label="Todos"
                quantidade={todosProdutos.length}
                icon={<LayoutGrid className="h-4 w-4" />}
              />
              <VitrineTab
                href={hrefVitrine(params.clinicaId, 'combos')}
                ativo={vista === 'combos'}
                label="Combos"
                quantidade={totalCombos}
                icon={<Layers3 className="h-4 w-4" />}
              />
            </nav>

            {vista === 'todos' && categorias.length > 1 ? (
              <nav aria-label="Filtrar serviços por categoria" className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <CategoriaLink
                  href={hrefVitrine(params.clinicaId, 'todos')}
                  ativo={!categoriaAtiva}
                  label="Todas as categorias"
                />
                {categorias.map(categoria => (
                  <CategoriaLink
                    key={categoria}
                    href={hrefVitrine(params.clinicaId, 'todos', categoria)}
                    ativo={categoriaAtiva === categoria}
                    label={categoria}
                  />
                ))}
              </nav>
            ) : null}

            <div className="mt-7 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#39715F]">Vitrine MedFit</p>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-[#111713]">{tituloSecao}</h2>
              </div>
              <span className="shrink-0 text-sm text-[#68716B]">{produtosVisiveis.length} {produtosVisiveis.length === 1 ? 'opção' : 'opções'}</span>
            </div>

            {produtosVisiveis.length ? (
              <div className="mt-5 grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
                {produtosVisiveis.map((produto: Produto) => (
                  <CatalogoProdutoCard
                    key={produto.id}
                    produto={produto}
                    clinicaId={params.clinicaId}
                    telefone={clinica.telefone}
                    site={clinica.site}
                    email={clinica.email}
                    cor={pri}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-5 border-y border-[#DFE4DF] py-12 text-center">
                <p className="text-[#5A5A5A]">Nenhuma opção foi cadastrada nesta seção.</p>
                <Link href={hrefVitrine(params.clinicaId, 'todos')} className="mt-3 inline-flex text-sm font-semibold text-[#155C47] hover:underline">
                  Ver todos os serviços
                </Link>
              </div>
            )}
          </div>
        )}

      </section>

      <footer className="mt-10 border-t-2 border-[#29A77D] bg-[#153B31] text-white">
        <div className="mx-auto max-w-6xl px-5 py-5 md:py-6">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div>
              <p className="text-[10px] font-bold uppercase text-[#9DDBC3]">MedFit Saúde e Bem-estar</p>
              <h2 className="mt-1 max-w-xl font-serif text-xl font-semibold leading-tight md:text-2xl">{rodapeTitulo}</h2>
              {rodapeTexto && <p className="mt-1 max-w-2xl text-xs leading-5 text-white/70">{rodapeTexto}</p>}
            </div>
            <nav aria-label="Contatos da clínica" className="flex flex-nowrap items-center gap-0.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-1 md:max-w-xl md:justify-end md:overflow-visible md:pb-0">
              {whatsapp && <FooterLink href={whatsapp} label="WhatsApp" icon={<MessageCircle className="h-2.5 w-2.5 sm:h-3 sm:w-3" />} />}
              {clinica.email && <FooterLink href={`mailto:${clinica.email}`} label="E-mail" icon={<Mail className="h-2.5 w-2.5 sm:h-3 sm:w-3" />} external={false} />}
              {site && <FooterLink href={site} label="Site" icon={<Globe2 className="h-2.5 w-2.5 sm:h-3 sm:w-3" />} />}
              {instagram && <FooterLink href={instagram} label="Instagram" icon={<Instagram className="h-2.5 w-2.5 sm:h-3 sm:w-3" />} />}
              {clinica.endereco && <FooterLink href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clinica.endereco)}`} label="Como chegar" mobileLabel="Mapa" icon={<MapPin className="h-2.5 w-2.5 sm:h-3 sm:w-3" />} />}
            </nav>
          </div>
          <div className="mt-4 flex flex-row flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-white/15 pt-2.5 text-[9px] text-white/55">
            <span>{clinica.nome} · Produtos e serviços</span>
            <span>Avaliar. Entender. Evoluir.</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

function VitrineTab({ href, ativo, label, quantidade, icon }: {
  href: string;
  ativo: boolean;
  label: string;
  quantidade: number;
  icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={ativo ? 'page' : undefined}
      className={`inline-flex h-10 flex-none items-center gap-2 rounded-md border px-4 text-sm font-semibold transition-colors ${ativo ? 'border-[#155C47] bg-[#155C47] text-white' : 'border-[#D6DED8] bg-white text-[#3F4A44] hover:border-[#9FC8B8] hover:bg-[#F1F7F4]'}`}
    >
      {icon}<span>{label}</span><span className={`text-xs ${ativo ? 'text-white/70' : 'text-[#7A837D]'}`}>{quantidade}</span>
    </Link>
  );
}

function CategoriaLink({ href, ativo, label }: { href: string; ativo: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={ativo ? 'page' : undefined}
      className={`inline-flex h-8 flex-none items-center rounded-md border px-3 text-xs font-semibold transition-colors ${ativo ? 'border-[#8CB7A6] bg-[#E8F4EF] text-[#155C47]' : 'border-[#E0E5E1] bg-white text-[#626B65] hover:bg-[#F4F7F5]'}`}
    >
      {label}
    </Link>
  );
}

function FooterLink({ href, label, mobileLabel, icon, external = true }: { href: string; label: string; mobileLabel?: string; icon: ReactNode; external?: boolean }) {
  return (
    <a
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noreferrer' : undefined}
      className="inline-flex min-h-7 flex-none items-center gap-1 rounded-md border border-white/12 bg-white/[0.04] px-1 py-1 text-[9px] font-medium text-white/90 transition-[transform,background-color,border-color] hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.09] motion-reduce:transform-none max-[359px]:gap-0.5 max-[359px]:px-0.5 sm:min-h-8 sm:gap-1.5 sm:px-2.5 sm:py-1.5 sm:text-[11px]"
    >
      <span className="inline-flex items-center gap-1 sm:gap-1.5">
        {icon}
        {mobileLabel ? <><span className="sm:hidden">{mobileLabel}</span><span className="hidden sm:inline">{label}</span></> : label}
      </span>
    </a>
  );
}
