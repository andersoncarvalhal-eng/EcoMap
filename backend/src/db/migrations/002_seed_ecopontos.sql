-- Seed dos 23 ecopontos já exibidos pelo mapa do frontend.
-- Os dados são preservados exatamente como estavam no código da aplicação.
-- A migração não certifica a atualidade dos endereços/horários; a validação
-- operacional desses dados deve ser feita antes da divulgação pública.

CREATE UNIQUE INDEX IF NOT EXISTS ux_ecopontos_nome_lower
    ON ecopontos (LOWER(nome));

WITH dados (nome, endereco, latitude, longitude, horario_funcionamento) AS (
  VALUES
    ('Ecoponto Vila Isabel', 'Rua Dom Luis, 0, Vila Isabel', -2.562056, -44.317597, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Centro', 'Anel Viário, Centro', -2.538522, -44.303649, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Parque Amazonas', 'Rua A8, S/N, Parque Amazonas', -2.550087, -44.283697, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Sacavém', 'Avenida dos Africanos S/N', -2.544458, -44.276332, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Parque dos Nobres', 'Rua dos Imperadores', -2.558026, -44.276895, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Barreto', 'Rua Cinco de Janeiro, Vila Ivar Saldanha', -2.544544, -44.265465, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Anil', 'Rua 02, Conjunto Rancho Dom Luiz, Anil', -2.551205, -44.23597, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto São Cristóvão', 'R. Haroldo Paiva, 17, São Cristóvão', -2.570882, -44.223548, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Cidade Operária', 'Avenida Esteban 203, Cidade Operária', -2.564524, -44.199934, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Jardim América', 'Av. Três, Jardim América', -2.58185, -44.192744, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Mata Roma', 'Avenida Leste 103', -2.583517, -44.198661, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto São Raimundo', 'Rua 03, Quadra 50, São Raimundo', -2.593877, -44.231921, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Primavera', 'Av. Contorno Sul, Residencial Primavera', -2.540161, -44.195727, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Itapiracó', 'Avenida Joaquim Mochel, Cohatrac IV', -2.532324, -44.20287, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Angelim', 'Rua 27, S/N, Angelim', -2.531504, -44.233297, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Res. Esperança', 'Rua Doutor Ribeiro, s/nº', -2.520644, -44.240738, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Recanto dos Vinhais', 'Rua Rio Anil, S/N', -2.520486, -44.260233, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Cohaserma', 'Rua 14, S/N, Cohaserma', -2.507279, -44.248497, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Turu', 'Travessa G, S/N, Habitacional Turu', -2.502635, -44.227143, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto São Francisco', 'Avenida Ferreira Gullar, São Francisco', -2.51152, -44.309319, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Jardim Renascença', 'Rua Netuno, Jardim Renascença', -2.494579, -44.288446, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Calhau Borborema', 'Av. Borborema, S/N, Calhau', -2.48972, -44.269694, 'Seg a Sáb - 07h às 19h'),
    ('Ecoponto Av. dos Holandeses', 'Avenida dos Holandeses, S/N, Calhau', -2.48773, -44.245396, 'Seg a Sáb - 07h às 19h')
)
INSERT INTO ecopontos (
    nome, endereco, latitude, longitude, horario_funcionamento, ativo
)
SELECT nome, endereco, latitude, longitude, horario_funcionamento, TRUE
FROM dados
ON CONFLICT (LOWER(nome)) DO NOTHING;

WITH associacoes (nome_ecoponto, codigo_material) AS (
  VALUES
    ('Ecoponto Vila Isabel', 'entulho'),
    ('Ecoponto Vila Isabel', 'poda'),
    ('Ecoponto Vila Isabel', 'reciclaveis'),
    ('Ecoponto Centro', 'entulho'),
    ('Ecoponto Centro', 'poda'),
    ('Ecoponto Centro', 'reciclaveis'),
    ('Ecoponto Parque Amazonas', 'entulho'),
    ('Ecoponto Parque Amazonas', 'poda'),
    ('Ecoponto Parque Amazonas', 'reciclaveis'),
    ('Ecoponto Sacavém', 'entulho'),
    ('Ecoponto Sacavém', 'poda'),
    ('Ecoponto Sacavém', 'reciclaveis'),
    ('Ecoponto Parque dos Nobres', 'entulho'),
    ('Ecoponto Parque dos Nobres', 'poda'),
    ('Ecoponto Parque dos Nobres', 'reciclaveis'),
    ('Ecoponto Parque dos Nobres', 'eletronicos'),
    ('Ecoponto Barreto', 'entulho'),
    ('Ecoponto Barreto', 'poda'),
    ('Ecoponto Barreto', 'reciclaveis'),
    ('Ecoponto Anil', 'entulho'),
    ('Ecoponto Anil', 'poda'),
    ('Ecoponto Anil', 'reciclaveis'),
    ('Ecoponto São Cristóvão', 'entulho'),
    ('Ecoponto São Cristóvão', 'poda'),
    ('Ecoponto São Cristóvão', 'reciclaveis'),
    ('Ecoponto São Cristóvão', 'eletronicos'),
    ('Ecoponto Cidade Operária', 'entulho'),
    ('Ecoponto Cidade Operária', 'poda'),
    ('Ecoponto Cidade Operária', 'reciclaveis'),
    ('Ecoponto Jardim América', 'entulho'),
    ('Ecoponto Jardim América', 'poda'),
    ('Ecoponto Jardim América', 'reciclaveis'),
    ('Ecoponto Mata Roma', 'entulho'),
    ('Ecoponto Mata Roma', 'poda'),
    ('Ecoponto Mata Roma', 'reciclaveis'),
    ('Ecoponto Mata Roma', 'eletronicos'),
    ('Ecoponto São Raimundo', 'entulho'),
    ('Ecoponto São Raimundo', 'poda'),
    ('Ecoponto São Raimundo', 'reciclaveis'),
    ('Ecoponto Primavera', 'entulho'),
    ('Ecoponto Primavera', 'poda'),
    ('Ecoponto Primavera', 'reciclaveis'),
    ('Ecoponto Itapiracó', 'entulho'),
    ('Ecoponto Itapiracó', 'poda'),
    ('Ecoponto Itapiracó', 'reciclaveis'),
    ('Ecoponto Angelim', 'entulho'),
    ('Ecoponto Angelim', 'poda'),
    ('Ecoponto Angelim', 'reciclaveis'),
    ('Ecoponto Res. Esperança', 'entulho'),
    ('Ecoponto Res. Esperança', 'poda'),
    ('Ecoponto Res. Esperança', 'reciclaveis'),
    ('Ecoponto Recanto dos Vinhais', 'entulho'),
    ('Ecoponto Recanto dos Vinhais', 'poda'),
    ('Ecoponto Recanto dos Vinhais', 'reciclaveis'),
    ('Ecoponto Cohaserma', 'entulho'),
    ('Ecoponto Cohaserma', 'poda'),
    ('Ecoponto Cohaserma', 'reciclaveis'),
    ('Ecoponto Turu', 'entulho'),
    ('Ecoponto Turu', 'poda'),
    ('Ecoponto Turu', 'reciclaveis'),
    ('Ecoponto Turu', 'eletronicos'),
    ('Ecoponto São Francisco', 'entulho'),
    ('Ecoponto São Francisco', 'poda'),
    ('Ecoponto São Francisco', 'reciclaveis'),
    ('Ecoponto Jardim Renascença', 'entulho'),
    ('Ecoponto Jardim Renascença', 'poda'),
    ('Ecoponto Jardim Renascença', 'reciclaveis'),
    ('Ecoponto Calhau Borborema', 'entulho'),
    ('Ecoponto Calhau Borborema', 'poda'),
    ('Ecoponto Calhau Borborema', 'reciclaveis'),
    ('Ecoponto Av. dos Holandeses', 'entulho'),
    ('Ecoponto Av. dos Holandeses', 'poda'),
    ('Ecoponto Av. dos Holandeses', 'reciclaveis')
)
INSERT INTO ecoponto_materiais (ecoponto_id, material_id)
SELECT e.id, m.id
FROM associacoes a
INNER JOIN ecopontos e ON LOWER(e.nome) = LOWER(a.nome_ecoponto)
INNER JOIN materiais m ON m.codigo = a.codigo_material
WHERE e.ativo = TRUE AND m.ativo = TRUE
ON CONFLICT DO NOTHING;
