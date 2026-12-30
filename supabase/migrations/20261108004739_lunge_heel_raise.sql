alter table public.flexibilidade
  add column if not exists lunge_dir_cm numeric(5,1),
  add column if not exists lunge_esq_cm numeric(5,1),
  add column if not exists lunge_dir_classificacao text,
  add column if not exists lunge_esq_classificacao text,
  add column if not exists lunge_assimetria_pct numeric(5,1);

alter table public.rml
  add column if not exists heel_raise_dir_reps integer,
  add column if not exists heel_raise_esq_reps integer,
  add column if not exists heel_raise_dir_classificacao text,
  add column if not exists heel_raise_esq_classificacao text,
  add column if not exists heel_raise_dir_mediana numeric(5,1),
  add column if not exists heel_raise_esq_mediana numeric(5,1),
  add column if not exists heel_raise_assimetria_pct numeric(5,1);

comment on column public.flexibilidade.lunge_dir_cm is 'Weight-Bearing Lunge Test direito, distancia joelho-parede em cm';
comment on column public.flexibilidade.lunge_esq_cm is 'Weight-Bearing Lunge Test esquerdo, distancia joelho-parede em cm';
comment on column public.rml.heel_raise_dir_reps is 'Single Heel Raise Test, repeticoes validas no lado direito';
comment on column public.rml.heel_raise_esq_reps is 'Single Heel Raise Test, repeticoes validas no lado esquerdo';
