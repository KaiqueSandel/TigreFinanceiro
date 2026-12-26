# Histórico do Tigre Financeiro

## 3.0.0-beta.1 · Testes

- Android com Capacitor e exportação pelo seletor de documentos.
- Windows com armazenamento isolado para testar a migração.
- Sincronização opcional, criptografia local antes do envio, revisão e tratamento de conflitos.
- [Guia da prévia](docs/beta.md).


## 2.2.0 · 26 de dezembro de 2026

- A calculadora de salário líquido está de volta no cadastro e na edição do perfil no Windows e na web.
- A estimativa CLT de 2026 considera dependentes, INSS progressivo, IRRF com redução mensal, vale-transporte e outros descontos. O modo de holerite aceita os valores efetivamente descontados.
- A simulação não cria receitas nem altera o orçamento até o perfil ser salvo. A revisão da primeira renda preserva o valor aplicado a meses anteriores.
- Os testes incluem perfis novos e existentes, renda futura, agendamentos, PDF e restauração de backup.
- Primeira distribuição pública do projeto sob licença MIT. Os três marcos anteriores foram importados como commits separados sem identificadores da hospedagem privada.

## 2.1.0

- Agenda de entradas e saídas por formulário ou texto, edição, cancelamento e baixa na data local.
- Separação entre saldo disponível e previsto. Os agendamentos fazem parte do backup e do relatório.

## 2.0.0

- Aplicativo portátil para Windows x64, dados locais e backup com senha.
- Relatório mensal em PDF, limites por categoria, metas, alertas e simulação de parcelas.
- Importação local de CSV do Mercado Pago. Remoção da consulta bancária direta.

## 1.0.0

- Orçamento web, lançamentos em português, renda mensal, categorias, contas e parcelas.
