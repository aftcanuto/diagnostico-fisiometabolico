alter table public.flexibilidade
  add column if not exists lunge_dir_graus numeric(5,1),
  add column if not exists lunge_esq_graus numeric(5,1),
  add column if not exists lunge_diferenca_graus numeric(5,1);

comment on column public.flexibilidade.lunge_dir_graus is 'Angulo da tibia em relacao a vertical no Weight-Bearing Lunge Test direito';
comment on column public.flexibilidade.lunge_esq_graus is 'Angulo da tibia em relacao a vertical no Weight-Bearing Lunge Test esquerdo';
comment on column public.flexibilidade.lunge_diferenca_graus is 'Diferenca angular absoluta entre os lados no Weight-Bearing Lunge Test';
