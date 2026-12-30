alter table public.catalogo_produtos
  add column if not exists categoria text not null default 'Outros',
  add column if not exists tipo_comercial text not null default 'servico';

alter table public.catalogo_produtos
  drop constraint if exists catalogo_produtos_categoria_check,
  drop constraint if exists catalogo_produtos_tipo_comercial_check;

alter table public.catalogo_produtos
  add constraint catalogo_produtos_categoria_check
    check (char_length(btrim(categoria)) between 1 and 80),
  add constraint catalogo_produtos_tipo_comercial_check
    check (tipo_comercial in ('servico', 'combo'));

update public.catalogo_produtos
set tipo_comercial = 'combo'
where cardinality(pacote_itens) > 0;

create index if not exists idx_catalogo_produtos_vitrine_grupos
  on public.catalogo_produtos
  (clinica_id, ativo, tipo_comercial, categoria, destaque desc, ordem, nome);

comment on column public.catalogo_produtos.categoria is
  'Categoria editavel usada nos filtros da vitrine publica.';
comment on column public.catalogo_produtos.tipo_comercial is
  'Classifica a oferta como servico individual ou combo.';
