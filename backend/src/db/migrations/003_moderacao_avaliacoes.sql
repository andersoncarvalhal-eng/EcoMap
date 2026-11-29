-- Acrescenta moderação às avaliações de ecopontos sem alterar a visibilidade
-- dos registros antigos. Novas avaliações serão criadas como PENDENTE pela API.

ALTER TABLE avaliacoes_ecoponto
    ADD COLUMN status VARCHAR(12) NOT NULL DEFAULT 'APROVADO'
        CHECK (status IN ('PENDENTE', 'APROVADO', 'REJEITADO')),
    ADD COLUMN moderado_por UUID REFERENCES usuarios(id) ON DELETE RESTRICT,
    ADD COLUMN moderado_em TIMESTAMPTZ;

CREATE INDEX ix_avaliacoes_ecoponto_moderacao
    ON avaliacoes_ecoponto (status, data_cadastro DESC);
