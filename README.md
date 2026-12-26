# Tigre Financeiro

Aplicativo web em português brasileiro para uso privado no celular e no computador. A aplicação requer conexão com a internet. A autenticação é gerenciada pela hospedagem via ChatGPT. A disponibilidade do Google depende da conta do visitante.

## Uso inicial

Abra o painel e escolha **Usar meus dados** para cadastrar o nome e a renda mensal. Os lançamentos de demonstração são temporários e descartados ao iniciar um orçamento real. Reabra ou atualize o aplicativo ao trocar de aparelho. O servidor rejeita gravações feitas sobre versões antigas do orçamento.

- Digite “gastei 45.90 no supermercado” ou “recebi R$ 320 de freela ontem”. Use uma operação por mensagem. A data padrão é a data local do aparelho.
- Use “apagar último lançamento” ou “excluir supermercado 45,90”. A confirmação identifica a operação que será removida.
- O saldo previsto subtrai da renda fixa e das entradas extras recebidas todas as despesas do mês do vencimento. O saldo devedor do painel inclui apenas o que continua em aberto nesse mês. A faixa de atenção começa em 70%, o limite seguro é 80% e o alerta de renda esgotada é acionado a partir de 100%.
- O parcelamento aceita o valor total ou o valor por parcela, já com eventuais encargos. O primeiro vencimento sugerido é um mês após a compra. Confira a data na fatura. A estimativa inicial considera as datas anteriores a hoje como quitadas. Ajuste o campo de parcelas restantes antes de salvar. Se houver pagamentos fora de ordem, atualize a situação individual de cada parcela. Depois do cadastro, o tempo não confirma pagamentos.
- O lembrete do navegador depende de permissão e do app aberto. O arquivo de calendário contém um evento diário com alarme para uso fora do aplicativo. Remova o evento pela própria agenda caso desative o lembrete.
- O assistente de lançamentos usa regras locais. O fluxo de investimentos prepara uma pergunta educacional para o ChatGPT. A inclusão de valores é opcional e usa cópia manual.

## Desenvolvimento

Use Node.js 24 e as dependências fixadas no projeto. Aplique as migrações de drizzle no banco de desenvolvimento. A aplicação usa a vinculação DB de Cloudflare D1 e as rotas de autenticação do ambiente Sites. Sem identidade autenticada, o servidor permite explorar apenas a demonstração. Para os testes automatizados, execute `node tests/checks.mjs`. Para verificação de tipos, execute `node_modules/.bin/tsc --noEmit`. Para criar o pacote de produção, execute `npm run build`. A compilação usa o projeto Vinext e gera o Worker e os arquivos públicos em dist.

Os valores monetários são inteiros em centavos. Cada usuário possui um registro de orçamento com revisão para evitar gravações concorrentes. A primeira versão limita cada perfil a 8.000 itens e 1.750.000 bytes por gravação. A exportação CSV inclui os lançamentos de todos os meses. Ela não restaura configurações, agrupamento ou situação de pagamento.

## Relatórios do Mercado Pago

1. Acesse [Suas integrações](https://www.mercadopago.com.br/developers/panel/app), crie uma aplicação para a conta própria e confirme a disponibilidade de relatórios na conta. Consulte [Dinheiro em conta](https://www.mercadopago.com.br/developers/pt/docs/reports/account-money/introduction).
2. Gere ou agende o relatório CSV com as colunas SOURCE_ID, TRANSACTION_DATE, TRANSACTION_TYPE, SETTLEMENT_NET_AMOUNT e TRANSACTION_CURRENCY. Use cabeçalhos em inglês. Confira se a conta e o período contêm os tipos de movimentação desejados.
3. Para a integração opcional de conta própria, o administrador deve configurar o Access Token de produção como segredo MP_ACCESS_TOKEN e vincular MP_TIGRE_USER_ID ao código mostrado no perfil pessoal em Configurações, Mercado Pago, Como conectar uma conta de desenvolvedor. Use a configuração protegida de variáveis do servidor e aplique uma nova versão se necessário. Não envie tokens no chat e não os inclua no repositório ou no navegador. Sem esses vínculos, use a importação manual.
4. Abra a tela do Mercado Pago no app, selecione um relatório e confira os valores. Ative, se desejar, o aviso de relatório novo ao abrir o app. As consultas usam a [API oficial de relatórios](https://www.mercadopago.com.br/developers/pt/docs/reports/account-money/api). A aplicação lista e baixa relatórios já gerados e não inicia movimentações financeiras. Nenhum arquivo é importado sem revisão. Exclua transferências internas e salários já cobertos pela renda fixa. A comparação de possíveis duplicatas usa identificador ou descrição, data e valor. Compare também com lançamentos manuais.
5. Para desconectar, remova as duas variáveis e revogue a credencial no provedor quando necessário. Para disponibilizar conexões bancárias distintas a terceiros, é preciso implementar [OAuth com autorização individual](https://www.mercadopago.com.br/developers/pt/docs/security/oauth/creation), segregação de tokens e fluxo de revogação. O vínculo de conta própria não deve ser compartilhado.

Os testes utilizam dados fictícios e um provedor simulado. Valide uma amostra de registros com o extrato da instituição antes de usar a importação regularmente.
