-- Leitura pública da Vitrine (usada pela página Serviços do site medfit.med.br).
-- Igual à vitrine_publica, com o zoom da foto (imagem_zoom).
create or replace function public.vitrine_publica_v2(p_clinica uuid)
returns table(id uuid, nome text, subtitulo text, descricao text, selo text, imagem_url text, imagem_posicao_x smallint, imagem_posicao_y smallint, imagem_zoom integer, itens_inclusos text[], beneficios text[], duracao_minutos integer, preco numeric, preco_sob_consulta boolean, destaque boolean, ordem integer, categoria text, tipo_comercial text)
language sql stable security definer set search_path to 'public'
as $$
  select c.id, c.nome, c.subtitulo, c.descricao, c.selo, c.imagem_url,
         c.imagem_posicao_x, c.imagem_posicao_y, c.imagem_zoom::integer, c.itens_inclusos::text[], c.beneficios::text[],
         c.duracao_minutos, c.preco, coalesce(c.preco_sob_consulta,false), coalesce(c.destaque,false),
         c.ordem, c.categoria, c.tipo_comercial
  from catalogo_produtos c
  where c.clinica_id = p_clinica and c.ativo = true
  order by c.destaque desc nulls last, c.ordem nulls last, c.nome;
$$;
revoke all on function public.vitrine_publica_v2(uuid) from public;
grant execute on function public.vitrine_publica_v2(uuid) to anon, authenticated;
