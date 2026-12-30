import { Check, ChevronRight, Clock, MessageCircle, Package, Share2 } from 'lucide-react';
import { CatalogoAgendamentoButton } from '@/components/CatalogoAgendamentoButton';
import { CatalogoImagemEnquadrada } from '@/components/CatalogoImagemEnquadrada';
import { CatalogoCardInterativo } from '@/components/CatalogoCardInterativo';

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

type Props = {
  produto: Produto;
  clinicaId: string;
  telefone?: string | null;
  site?: string | null;
  email?: string | null;
  cor: string;
};

export function CatalogoProdutoCard({ produto, clinicaId, telefone, site, email, cor }: Props) {
  const beneficios = lista(produto.beneficios);
  const itens = lista(produto.itens_inclusos);
  const pacote = lista(produto.pacote_itens);
  const sobConsulta = !!produto.preco_sob_consulta;
  const preco = sobConsulta ? 'Sob consulta' : moeda(produto.preco);
  const sinal = sobConsulta ? null : valorSinal(produto);
  const contatoHref = hrefProduto(produto, telefone, site, email);
  const rotulo = produto.selo || (produto.tipo_comercial === 'combo' ? 'Combo' : produto.destaque ? 'Destaque' : null);
  const duracao = formatarDuracao(produto.duracao_minutos);
  const posicao = `${limitar(produto.imagem_posicao_x)}% ${limitar(produto.imagem_posicao_y)}%`;

  const face = (
    <div className="flex h-[7.5rem] overflow-hidden rounded-lg border border-[#D9E0DA] bg-white shadow-[0_6px_18px_rgba(25,58,47,0.07)] transition-[transform,box-shadow,border-color] duration-300 group-hover/card:border-[#9FC8B8] group-hover/card:shadow-[0_16px_36px_rgba(25,58,47,0.14)] md:h-[21rem] md:flex-col md:group-hover/card:-translate-y-1 motion-reduce:transform-none">
      <div className="relative w-[6.75rem] shrink-0 overflow-hidden bg-[#EEF1ED] md:aspect-[16/9] md:w-full md:border-b md:border-[#E4E9E5]">
        {produto.imagem_url ? (
          <>
            <img src={produto.imagem_url} alt="" className="absolute inset-0 h-full w-full object-cover md:hidden" style={{ objectPosition: posicao }} loading="lazy" />
            <div className="absolute inset-0 hidden md:block">
              <CatalogoImagemEnquadrada
                key={produto.imagem_url}
                src={produto.imagem_url}
                alt={`Imagem de ${produto.nome}`}
                posicaoX={produto.imagem_posicao_x}
                posicaoY={produto.imagem_posicao_y}
                zoom={produto.imagem_zoom}
              />
            </div>
          </>
        ) : (
          <div className="grid h-full place-items-center text-[#155C47]/25"><Package className="h-8 w-8 md:h-10 md:w-10" /></div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col px-3.5 py-3 md:px-4 md:py-3.5">
        <p className="truncate text-[0.68rem] font-bold uppercase tracking-[0.08em] text-[#39715F]">{rotulo ?? '\u00a0'}</p>
        <h2 className="mt-0.5 line-clamp-1 font-serif text-[1.05rem] font-semibold leading-snug text-[#111713] md:line-clamp-2 md:min-h-[2.75rem] md:text-[1.15rem]">{produto.nome}</h2>
        <p className="mt-0.5 line-clamp-1 text-[0.8rem] leading-5 text-[#59615C] md:mt-1 md:line-clamp-2 md:min-h-10">{produto.subtitulo || '\u00a0'}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1.5 md:border-t md:border-[#E8EDE9] md:pt-2.5">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="whitespace-nowrap text-sm font-bold text-[#155C47]">{preco ?? 'Sob consulta'}</span>
            {duracao ? <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-[#6A736D]"><Clock className="h-3 w-3" />{duracao}</span> : null}
          </div>
          <span className="hidden items-center gap-1 text-xs font-semibold text-[#155C47] md:inline-flex">Detalhes<ChevronRight className="h-3.5 w-3.5" /></span>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#8AA79B] md:hidden" />
        </div>
      </div>
    </div>
  );

  return (
    <CatalogoCardInterativo id={produto.id} nome={produto.nome} face={face}>
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#EEF1ED]">
        {produto.imagem_url ? (
          <CatalogoImagemEnquadrada
            src={produto.imagem_url}
            alt={`Imagem de ${produto.nome}`}
            posicaoX={produto.imagem_posicao_x}
            posicaoY={produto.imagem_posicao_y}
            zoom={produto.imagem_zoom}
          />
        ) : (
          <div className="grid h-full place-items-center text-[#155C47]/25"><Package className="h-12 w-12" /></div>
        )}
      </div>
      <div className="px-5 pb-2 pt-4 md:px-6">
        {rotulo ? <p className="text-[0.7rem] font-bold uppercase tracking-[0.08em] text-[#39715F]">{rotulo}</p> : null}
        <h2 className="mt-1 font-serif text-2xl font-semibold leading-tight text-[#111713]">{produto.nome}</h2>
        {produto.subtitulo ? <p className="mt-1 text-sm leading-6 text-[#39715F]">{produto.subtitulo}</p> : null}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="rounded-md border border-[#DCEBE4] bg-[#F2F8F5] px-2.5 py-1 text-sm font-bold text-[#155C47]">{preco ?? 'Sob consulta'}</span>
          {duracao ? <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#606963]"><Clock className="h-3.5 w-3.5" />{duracao}</span> : null}
        </div>
        <div className="mt-4 border-t border-[#E8EDE9] pt-4">
          {produto.descricao ? <p className="whitespace-pre-line text-sm leading-6 text-[#59615C]">{produto.descricao}</p> : null}
          {itens.length > 0 ? <ListaRotulos titulo="Inclui" itens={itens} /> : null}
          {pacote.length > 0 ? <ListaChecks titulo="Pacote inclui" itens={pacote} cor={cor} /> : null}
          {beneficios.length > 0 ? <ListaChecks titulo="Benefícios" itens={beneficios} cor={cor} /> : null}
          {sinal != null ? (
            <p className="mt-4 border-l-2 border-[#1D9E75] pl-3 text-sm text-[#39715F]">
              {produto.exigir_data_agendamento !== false ? 'Agendamento mediante sinal de ' : 'Pagamento online de '}
              <b>{moeda(sinal)}</b>
            </p>
          ) : null}
          {!produto.descricao && itens.length === 0 && pacote.length === 0 && beneficios.length === 0 ? (
            <p className="text-sm leading-6 text-[#59615C]">Fale com a equipe para conhecer todos os detalhes deste serviço.</p>
          ) : null}
        </div>
      </div>
      <div className="sticky bottom-0 flex gap-2 border-t border-[#E8E4DD] bg-white px-5 py-3 md:px-6">
        {sobConsulta && contatoHref ? (
          <a
            href={contatoHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md bg-[#155C47] px-4 text-sm font-semibold text-white hover:bg-[#104936]"
          >
            <MessageCircle className="h-4 w-4" /> Consultar
          </a>
        ) : contatoHref ? (
          <CatalogoAgendamentoButton
            clinicaId={clinicaId}
            produtoId={produto.id}
            produtoNome={produto.nome}
            sinal={sinal}
            cor={cor}
            whatsappHref={contatoHref}
            agendaDiasSemana={produto.agenda_dias_semana ?? []}
            agendaPeriodos={produto.agenda_periodos ?? []}
            agendaHorarios={produto.agenda_horarios ?? {}}
            exigirDataAgendamento={produto.exigir_data_agendamento !== false}
            checkoutResumoTexto={produto.checkout_resumo_texto}
            politicaPagamento={produto.politica_pagamento}
            mensagemPosPagamento={produto.mensagem_pos_pagamento}
          />
        ) : null}
        <a
          href={`/catalogo/${clinicaId}?vista=todos#produto-${produto.id}`}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#CFD8D2] text-[#155C47] hover:bg-[#EEF6F1]"
          title="Compartilhar produto"
        >
          <Share2 className="h-4 w-4" />
        </a>
      </div>
    </CatalogoCardInterativo>
  );
}

function formatarDuracao(minutos?: number | null) {
  if (!minutos) return null;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

function limitar(valor?: number | null) {
  const n = Number(valor);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50;
}

function ListaRotulos({ titulo, itens }: { titulo: string; itens: string[] }) {
  return (
    <div className="mt-4">
      <div className="text-xs font-bold uppercase text-[#737A75]">{titulo}</div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {itens.map((item, index) => <span key={`${item}-${index}`} className="rounded-md bg-[#F1F2EF] px-2.5 py-1 text-xs text-[#59615C]">{item}</span>)}
      </div>
    </div>
  );
}

function ListaChecks({ titulo, itens, cor }: { titulo: string; itens: string[]; cor: string }) {
  return (
    <div className="mt-4">
      <div className="text-xs font-bold uppercase text-[#737A75]">{titulo}</div>
      <ul className="mt-2 space-y-2 text-sm text-[#59615C]">
        {itens.map((item, index) => (
          <li key={`${item}-${index}`} className="flex gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: cor }} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function lista(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map(item => String(item).trim()).filter(Boolean);
  } catch {}
  return value.split('\n').map(item => item.trim()).filter(Boolean);
}

function hrefProduto(produto: Produto, telefone?: string | null, site?: string | null, email?: string | null) {
  const digits = String(telefone ?? '').replace(/\D/g, '');
  if (digits) {
    const numero = digits.startsWith('55') ? digits : `55${digits}`;
    const texto = produto.whatsapp_texto?.trim() || `Olá, tenho interesse em agendar: ${produto.nome}.`;
    return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
  }
  if (site) return /^https?:\/\//.test(site) ? site : `https://${site}`;
  return email ? `mailto:${email}` : null;
}

function moeda(valor?: number | string | null) {
  if (valor === null || valor === undefined || valor === '') return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : null;
}

function valorSinal(produto: Produto) {
  const preco = Number(produto.preco);
  const percentual = Number(produto.sinal_percentual);
  if (!Number.isFinite(preco) || !Number.isFinite(percentual) || percentual <= 0) return null;
  return preco * percentual / 100;
}
