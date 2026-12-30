alter table public.antropometria
  add column if not exists massa_muscular numeric,
  add column if not exists relacao_cintura_quadril numeric,
  add column if not exists relacao_cintura_estatura numeric,
  add column if not exists indice_conicidade numeric,
  add column if not exists indice_cormico numeric;

notify pgrst, 'reload schema';
