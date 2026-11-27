-- Dados fictícios para desenvolvimento local. Não usar em produção.
insert into public.cities (name, state_code, slug) values
  ('São Paulo', 'SP', 'sao-paulo-sp'),
  ('Rio de Janeiro', 'RJ', 'rio-de-janeiro-rj'),
  ('Belo Horizonte', 'MG', 'belo-horizonte-mg'),
  ('Curitiba', 'PR', 'curitiba-pr'),
  ('Porto Alegre', 'RS', 'porto-alegre-rs'),
  ('Salvador', 'BA', 'salvador-ba'),
  ('Recife', 'PE', 'recife-pe'),
  ('Fortaleza', 'CE', 'fortaleza-ce'),
  ('Brasília', 'DF', 'brasilia-df'),
  ('Goiânia', 'GO', 'goiania-go')
on conflict do nothing;
