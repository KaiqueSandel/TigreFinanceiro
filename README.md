> **Prévia 3.0 para Android e Windows** · [Instalação, migração e sincronização opcional](docs/beta.md). Os botões abaixo apontam para a versão estável.

<div align="center">
  <img src="public/tigre192.png" width="108" alt="Ícone do Tigre Financeiro">

# Tigre Financeiro

**Quanto ainda posso gastar depois de pagar as contas do mês?**

Organize sua renda, seus gastos e as próximas parcelas em um orçamento que fica no seu dispositivo.

[![Baixar para Windows x64](https://img.shields.io/badge/Baixar_para_Windows-x64-8042E9?style=for-the-badge)](https://github.com/KaiqueSandel/TigreFinanceiro/releases/latest/download/TigreFinanceiro.exe)
[![Código-fonte](https://img.shields.io/badge/C%C3%B3digo--fonte-ZIP-235F53?style=for-the-badge)](https://github.com/KaiqueSandel/TigreFinanceiro/releases/latest/download/TigreFinanceiro-fonte.zip)
[![Licença MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-434350?style=for-the-badge)](LICENSE)

[Última versão](https://github.com/KaiqueSandel/TigreFinanceiro/releases/latest) · [Guia de uso](docs/guia.md) · [O que mudou](CHANGELOG.md) · [Relatar um problema](https://github.com/KaiqueSandel/TigreFinanceiro/issues)

</div>

## Comece em três passos

1. **Baixe e abra** o `TigreFinanceiro.exe` no Windows 10 ou 11 de 64 bits com o [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). O executável é portátil e ainda não tem assinatura digital.
2. **Experimente a demonstração** ou escolha **Criar perfil local**. Digite sua renda mensal ou use **Calcular salário líquido** para estimar os descontos ou copiar os valores do holerite.
3. **Registre uma compra.** Digite “Gastei 45,90 no supermercado”. Confira a categoria e veja quanto sobrou na visão geral.

> **Vai atualizar?** Faça uma cópia em **Configurações → Backup e recuperação** antes de trocar o executável. Use a mesma conta do Windows. Guarde a senha separada do arquivo `.tigre`.

## Um mês no Tigre

| Você quer | Onde fazer |
| --- | --- |
| Estimar a renda que chega à conta | **Editar perfil** calcula INSS, IRRF, vale-transporte e outros descontos. |
| Saber o que vence amanhã | **Agenda futura** reúne parcelas e entradas e saídas agendadas. |
| Entender o peso de uma compra | **Planejamento** simula de 2 a 600 parcelas antes de registrar a despesa. |
| Evitar surpresas no fim do mês | **Visão geral** mostra o saldo disponível, a previsão e os limites por categoria. |
| Revisar para onde foi o dinheiro | **Relatório mensal** agrupa gastos e exporta o extrato em PDF. |
| Aproveitar um extrato existente | **Mercado Pago** importa o CSV local e permite revisar duplicatas. |

### Experimente no assistente

| Exemplo | Resultado esperado |
| --- | --- |
| `Recebi 320 de freela ontem` | Inclui uma entrada extra sem mudar a renda fixa. |
| `Agende uma saída de 150 de internet para amanhã` | Atualiza a previsão. A saída entra no saldo disponível na data escolhida. |
| `Apagar último lançamento` | Pede confirmação antes de excluir. |

O assistente interpreta o texto localmente. Nenhum comando movimenta dinheiro no banco. O cálculo CLT é uma estimativa para 2026. Nos demais anos, use **Meu holerite**. Consulte as [premissas e tabelas](docs/guia.md#como-calcular-o-salário-líquido).

## Seus dados

O Windows usa a proteção de dados da conta local. O navegador guarda cada orçamento no IndexedDB. Na 2.2 não há sincronização automática. Na prévia 3.0 ela é opcional. Para transferir dados, use o backup com senha. Um PDF ou CSV exportado contém informações legíveis e não substitui o backup.

**Nunca anexe dados pessoais, extratos, arquivos de perfil ou senhas a uma issue.** Para reproduzir um erro, use a demonstração e valores fictícios.

## Rodar o código

Use Node.js 24 e npm. O código inclui a interface web e a versão para Windows. A configuração pública não dá acesso à hospedagem privada nem ao banco da versão antiga.

```sh
git clone https://github.com/KaiqueSandel/TigreFinanceiro.git
cd TigreFinanceiro
npm ci
npm test
npm run check
npm run dev
```

Abra o endereço local indicado no terminal. Use `npm run build` para compilar a versão web. A [compilação do Windows](docs/guia.md#compilar-e-verificar) usa Zig e o SDK WebView2. O modo de desenvolvimento usa identidade simulada. Não exponha esse servidor à internet.

## Contribuições e licença

Abra uma issue com os passos para reproduzir o problema. Em um pull request, inclua um teste para o comportamento alterado. Mantenha os valores em centavos e verifique a abertura de perfis existentes.

O código do Tigre Financeiro é distribuído sob a [licença MIT](LICENSE). Fontes e componentes de terceiros conservam suas licenças. A versão para Windows incorpora os avisos de uso e distribuição.
