# Tigre Financeiro 2.2

Aplicativo de orçamento em português brasileiro para Windows x64 e para o navegador do celular ou computador. A interface vem do mesmo projeto React. Cada instalação guarda seu próprio perfil. Não há sincronização automática.

## Começar

- Windows 10 ou 11 x64 com [Microsoft Edge WebView2 Runtime Evergreen](https://developer.microsoft.com/microsoft-edge/webview2/). Coloque TigreFinanceiro.exe na Área de Trabalho e abra com o usuário habitual. A edição de teste não tem assinatura digital. Não é necessário instalar Node para usá-la.
- A versão hospedada continua privada e exige conexão para abrir. No site ou no executável escolha **Criar perfil local**, informe nome e renda mensal positiva. O modo de demonstração não grava as alterações no orçamento.
- Para trazer finanças antigas, no site use **Restaurar ou migrar → Recuperar → Buscar dados da versão 1**, confira o perfil e confirme. Em **Configurações → Backup e recuperação → Criar cópia**, gere um arquivo .tigre com senha. No Windows use **Restaurar ou migrar → Restaurar**, escolha o arquivo e confira antes de confirmar. Uma restauração substitui o perfil inteiro. Guarde uma cópia do destino se já o utilizou.
- Para voltar uma alteração, use **Recuperar → Conferir versão anterior**. O aplicativo guarda só uma versão anterior e a substitui a cada gravação. Guarde cópias em outro dispositivo. A senha do arquivo não é recuperável.
- Ao compartilhar um computador, prefira perfis separados do sistema e do navegador. Na web o perfil financeiro é local à origem e ao perfil do navegador. Sair da conta de acesso ao site não apaga os dados locais. Limpar os dados do site pode apagar o orçamento.

## Lançamentos futuros na versão 2.1

- Em **Novo lançamento**, selecione **Lançamento futuro**, escolha **Entrada** ou **Saída**, preencha a descrição, o valor e a data. Em uma saída, confira também a categoria. A data deve ser posterior à de hoje.
- Pelo chat, experimente “Agende uma saída de 150 de internet para o dia 30” ou “Agende uma entrada de 300 de freela para amanhã”. Use dia/mês/ano para evitar dúvidas. Um dia já passado, sem mês, avança para o próximo mês nos pedidos de agendamento. Uma data impossível exige correção. Confira o dia exibido pelo Tigre.
- Na **Agenda futura**, escolha um lançamento agendado para alterar o valor, reagendar ou cancelar. O extrato tem um filtro de agendados. O registro é único e o histórico de mensagens é temporário.
- A data local do aparelho determina a baixa. Se o Tigre estiver fechado, ao reabrir ele mostra o lançamento na data escolhida. A baixa é calculada sobre o mesmo registro e fica gravada na próxima alteração do orçamento. Contas e parcelas manuais continuam aguardando confirmação. Nenhum valor é enviado ao banco.
- A versão 2.1 abre perfis e backups da 2.0. Guarde um backup antes de atualizar e evite editar os novos agendamentos na versão antiga, que não reconhece o campo de baixa automática.

## Mudanças em relação à versão 1

- Novos lançamentos, renda, contas, parcelas, termos, limites e meta ficam no dispositivo. A rota da versão antiga só permite leitura explícita com identidade da hospedagem, sem gravações. A migração não remove o histórico antigo no servidor.
- Windows abre em janela própria e carrega HTML, scripts, fontes e imagens incorporadas. Não há servidor local, login obrigatório ou acesso bancário em segundo plano. As exportações usam a caixa Salvar como. Relatórios, backup e simulação funcionam sem internet com o runtime instalado.
- O site usa IndexedDB. O executável usa arquivos protegidos pelo Windows. Ambos validam o conteúdo e a revisão antes de salvar. Uma cópia protegida com senha permite migrar entre os dois.
- **Gerar relatório** abre o mês escolhido. Há comparativo com o mês anterior, evolução de seis meses na tela, participação das categorias, cinco maiores totais por descrição, pendências, limites, resumo do próximo mês no PDF quando houver contas e extrato com indicação dos itens a revisar. O PDF e o CSV não têm senha.
- Novas opções de lançamento incluem jogos e itens virtuais e tarifas e juros. O assistente reconhece termos como “skin no jogo”. As regras do relatório verificam descrição, tipo e categoria de jogos. Jogos, encargos, apostas, delivery, assinaturas e até 30 termos pessoais são avaliados em ordem. Cada despesa entra uma vez no total sinalizado. Revise os itens manualmente.
- **Planejamento** permite cadastrar tetos por categoria e mês, trazer os limites ausentes do mês anterior, acompanhar uma meta com prazo, simular de 2 a 600 parcelas pelo total com juros e abrir a compra preenchida. O simulador não grava a compra. A meta não transfere dinheiro.
- O Mercado Pago passa a usar apenas a importação local do CSV. A rota de consulta direta e a verificação on-line foram removidas. Não informe tokens. Em Configurações, abra Mercado Pago e confira as linhas antes de importar. Use Data, Descrição e Valor com sinal ou SOURCE_ID, TRANSACTION_DATE, TRANSACTION_TYPE, SETTLEMENT_NET_AMOUNT e TRANSACTION_CURRENCY. Revise duplicatas, transferências internas e salários já incluídos na renda. O CSV de lançamentos é uma tabela para consulta. Use .tigre para preservar pagamentos e parcelas na restauração.
- O assistente de mensagens é local. O histórico da conversa é temporário. O fluxo educacional permite copiar uma pergunta para o ChatGPT por decisão do usuário, com valores opcionais. Lembretes funcionam com o app aberto e o arquivo .ics permite configurar um alarme na agenda.

## Convenções de cálculo

“Gastei 45.90 no supermercado”, “recebi 320 de freela ontem” e “apagar último lançamento” são comandos distintos. A exclusão exige confirmação. O saldo disponível usa a renda mensal vigente mais extras recebidos, descontando as despesas pagas e as contas e parcelas manuais do mês de vencimento. O saldo previsto inclui também as entradas e saídas agendadas do mês. Os extras agendados não alteram a renda fixa. O saldo devedor é o total em aberto nesse mês. A atenção começa em 70%, o limite de referência é 80% e o alerta de renda esgotada começa em 100%. Para os tetos individuais, há avisos a partir de 80% de uso e destaque quando o consumo alcança 100%. A comparação engloba todo o mês registrado, mesmo incompleto.

A estimativa inicial de parcelas considera os vencimentos anteriores a hoje como pagos. Confira o primeiro vencimento e ajuste as restantes. Após o cadastro, os pagamentos precisam de confirmação. O cálculo preserva centavos, inclusive no fim do mês. Registre a compra ou a fatura uma única vez. Para a meta, o cálculo divide o que falta pelos meses de hoje até o prazo, inclusive, e arredonda para cima em centavos.

## Armazenamento

- Windows guarda orcamento.dat e anterior.dat em %LOCALAPPDATA%\\TigreFinanceiro. A proteção usa [DPAPI](https://learn.microsoft.com/pt-br/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata) com o contexto do usuário, com escrita em arquivo temporário e troca após gravação. O perfil WebView2, as licenças e o carregador ficam na mesma pasta. Os arquivos .dat dependem do usuário e computador originais. O aplicativo não pede senha para abrir uma sessão do Windows já autenticada.
- Web guarda o orçamento no IndexedDB TigreFinanceiro_v2, registro perfil, no navegador local, sem a proteção DPAPI nativa do executável. Preferências de lembrete e visibilidade são locais e não entram no backup.
- Arquivo .tigre usa Web Crypto, PBKDF2 com SHA-256 e 600 mil iterações, salt aleatório, AES-GCM de 256 bits e IV aleatório. O código usa as bibliotecas padrão do sistema. A restauração valida o formato, esquema e identificadores antes da prévia. Limites operacionais de 80 mil lançamentos e 24 milhões de unidades UTF-16 por perfil. Evite salvar em pasta sincronizada se desejar manter os arquivos só no PC.

## Compilar e verificar

Use Node 24 e as dependências do lockfile. Execute `npm ci`, `node tests/checks.mjs` e `node_modules/.bin/tsc --noEmit`. Para gerar um PDF de teste no Linux, defina `PDF_SAMPLE=/tmp/relatorio.pdf` ao executar os testes. A compilação web usa `npm run build` e o vínculo D1 DB existente apenas para recuperação. Para reproduzir os testes locais não são necessários tokens ou dados pessoais.

A compilação cruzada do Windows usa Zig 0.13.0 para Linux x86_64 e o [SDK Microsoft.Web.WebView2 1.0.2903.40](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40) extraído. Em sistemas sensíveis à caixa do nome, disponibilize o cabeçalho eventtoken.h do Zig com o nome EventToken.h no include do SDK.

```sh
export WEBVIEW2_SDK=/caminho/do/sdk-extraido
export ZIG=/caminho/do/zig
cp "$(dirname "$ZIG")/lib/libc/include/any-windows-any/eventtoken.h" "$WEBVIEW2_SDK/build/native/include/EventToken.h"
node windows/build.mjs
python3 -m pip install pefile
python3 windows/verify.py
```

A saída é outputs/win/TigreFinanceiro.exe. Distribua apenas o executável. Os arquivos de licença são incorporados e extraídos ao abrir. A verificação estática compara os nove recursos do PE, o ícone, o manifesto, a arquitetura e as importações. Os testes cobrem o protocolo WebView2 com um simulador. Antes de distribuir em produção, teste abertura, gravação, reabertura, exportação, restauração e execução offline em Windows real com perfil de teste e assine o binário.

## Como calcular o salário líquido

Em **Criar perfil local** ou **Configurações → Editar perfil**, escolha **Calcular salário líquido**. Na edição, confira primeiro o mês de início. Trocar o mês descarta a simulação pendente e consulta a renda vigente. É possível digitar a renda mensal diretamente.

- **Estimar CLT** considera um vínculo, salário mensal tributável sem verbas especiais e pagamento no mesmo mês, de janeiro a dezembro de 2026. Informe o bruto e os dependentes para IR. Se receber vale-transporte, informe o custo mensal e, se necessário, o salário básico sem adicionais. A estimativa usa o menor entre o custo e 6% do básico para o mês completo.
- **Meu holerite** permite transcrever em reais os descontos efetivos de INSS, IRRF e VT. Digite zero quando não houver INSS ou IRRF. Use esse modo para outros anos, acordos específicos, múltiplos vínculos, 13º ou férias. Não há atualização automática de tabelas.
- Em **Outros descontos**, digite apenas o que falta deduzir do líquido. Esses valores não reduzem a base de IR do simulador. Se houver outras deduções legais, informe os descontos efetivos do holerite.
- **Usar salário líquido** substitui o campo de renda. Ajuste o total se houver outras rendas fixas e confirme o perfil. O bruto e os descontos ficam apenas na simulação. O aplicativo não cria um lançamento de salário e não altera os agendamentos ou as rendas com vigência posterior. Sair do perfil sem salvar cancela a mudança.

### Referências do cálculo de 2026

O INSS é calculado progressivamente até o teto, com truncamento dos centavos por faixa. Para o IRRF o Tigre escolhe o maior desconto entre o simplificado e as deduções de INSS e dependentes, aplica a tabela mensal e a redução calculada sobre o bruto tributável. Considera a dispensa de retenção de até R$ 10,00 em rendimentos sujeitos ao ajuste anual. Confira sempre o holerite, inclusive diferenças de arredondamento.

- [Tabela do INSS](https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal) e [perguntas do eSocial](https://www.gov.br/esocial/pt-br/acesso-ao-sistema/cronograma-de-implantacao/perguntas-frequentes-producao-empresas-e-producao-restrita/)
- [Tabelas da Receita Federal](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026) e [Lei 9.430/1996, art. 67](https://www.planalto.gov.br/ccivil_03/leis/l9430.htm#art67)
- [Decreto 10.854/2021, arts. 114 a 116](https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/decreto/d10854.htm#art114)
