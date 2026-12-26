# Tigre 3.0 • Beta 1

Teste apenas com dados fictícios. A [versão estável](https://github.com/KaiqueSandel/TigreFinanceiro/releases/latest) continua sendo a indicada para uso diário. A prévia não altera o site privado.

## Experimentar sem nuvem

1. No Windows x64 com WebView2, abra o EXE da prévia. Ele não tem assinatura digital. Usa a pasta separada `%LOCALAPPDATA%\TigreFinanceiroBeta` e a proteção da conta do Windows. Não substitua o arquivo da 2.2.
2. Para simular a migração, exporte um perfil fictício da 2.2 em **Configurações → Backup e recuperação**. No novo app, toque em **Restaurar ou migrar**, selecione o arquivo .tigre e confira o conteúdo antes de confirmar. O formato de backup continua sendo Tigre-2.
3. No Android com WebView atualizado (Chrome 110 ou superior), instale o APK de teste e repita a restauração se quiser usar uma cópia sem sincronizar. O seletor do Android permite salvar backups, CSV, calendário e PDF. CSV e PDF são legíveis.
4. Confira o valor da renda, os lançamentos agendados e o relatório. Feche e reabra. O Android usa IndexedDB no espaço local do aplicativo. Limpar dados ou desinstalar apaga a cópia. **Exporte o backup antes de trocar de APK**. A assinatura temporária de depuração muda entre compilações e pode exigir desinstalação.

## Conectar os dois aparelhos

A nuvem é opcional. O projeto não inclui uma conta ou servidor configurado. Use um projeto Firebase dedicado a testes, sem ativar faturamento.

1. No [console Firebase](https://console.firebase.google.com/), registre um app Web. Anote o ID do projeto e a chave de API Web. Nunca use chave privada ou arquivo de conta de serviço no formulário.
2. Em Authentication, habilite e-mail e senha e crie um usuário fictício. Não use a senha da conta Google. Em Firestore, crie o banco padrão no modo de produção. Publique [firestore.rules](../firestore.rules) no projeto dedicado **antes** de conectar. Não substitua regras de projetos em uso.
3. No PC, abra **Configurações → Conectar PC e Android**. Informe a configuração, a conta e uma frase longa e exclusiva, diferente da senha. Guarde a frase em lugar seguro. Confirme o primeiro envio. Sem a frase, o conteúdo não é recuperável pela conta.
4. No celular ainda em demonstração, entre com os mesmos dados e escolha **Usar da nuvem**. Os exemplos não são enviados. Com os dois apps abertos e online, lance uma compra no celular e confira no PC. Edite o mês da renda no PC e confira o celular.
5. Desconecte o celular da rede, altere outro lançamento e volte à rede. Verifique o indicador em Configurações. Se fechar o app, entre novamente. Login e frase permanecem apenas na memória da sessão. Desconectar mantém perfil e referência local criptografada. Não apaga a cópia remota.

## Limites da prévia

- Uma conta por perfil, um perfil por instalação. Sem troca automática de perfis. Não compartilhe o aparelho desbloqueado. Lembretes e opções visuais continuam locais.
- O aplicativo envia um documento em `tigre/{uid}` com revisão e conteúdo cifrado (AES-GCM, chave derivada com PBKDF2, salt e IV aleatórios). O serviço observa metadados como conta, tamanho e horário. O orçamento local do Android não recebe uma segunda camada de criptografia do Tigre.
- Limite de 950.000 caracteres para o pacote cifrado. Acima disso, o perfil permanece local. Cada gravação transmite o perfil inteiro. Confira o uso do seu projeto Firebase.
- A última versão comum é guardada cifrada localmente. O app combina alterações por identificador de lançamento, mês de renda e categoria de limite. Metas e listas de alerta são comparadas como unidades. Uma transação rejeita uma gravação desatualizada. Lançamentos digitados separadamente com IDs diferentes são distintos.
- Em conflito, escolha o lado para os campos divergentes. Sem referência comum, a escolha vale para o perfil inteiro. Exporte cópias dos dois antes de decidir. A restauração manual de um backup desconecta a sessão. Ao reconectar, confira qual perfil deseja usar.
- Pendentes de validação em aparelho físico, autenticação de ponta a ponta com projeto próprio, assinatura permanente e ensaio de atualização. O emulador usa identidades fictícias.

## Reproduzir

Use Node 24, JDK 21 e SDK Android 35. Execute `npm ci`, `npm test`, `npm run check`, `npm run build:android` e, na pasta android, `bash gradlew :app:assembleDebug`. A pasta android é gerada pelo Capacitor. Mantenha as fontes em native e scripts/android.mjs. Para Windows, siga [o guia](guia.md#compilar-e-verificar). A receita completa, incluindo o emulador e a verificação dos binários, está em [beta.yml](../.github/workflows/beta.yml). Para os testes integrados, inicie o emulador com as regras deste repositório e projeto demo-tigre em 127.0.0.1:8789 e execute `TIGRE_EMULATOR=1 npm test`.

A publicação da prévia é separada da estável. Remova a trava de publicação de 3.0.0 em publicar.yml apenas após homologação e revisão do processo de assinatura.

### Validação desta prévia

- Os 24 testes da 2.2 e cinco testes adicionais cobrem o formato do backup, agendamentos, alteração e exclusão concorrentes, isolamento entre contas e revisões obsoletas. As recusas de acesso no log são esperadas nos testes de autorização.
- Em duas sessões Chromium isoladas (375 e 1440 pixels), com Authentication e Firestore emulados, importamos um .tigre criado pela 2.2. A edição chegou à janela menor e a alteração no sentido inverso chegou após a reconexão. Conferimos renda e agendamento único no armazenamento dos dois lados.
- Se o Maven Central limitar downloads, use `bash gradlew --no-daemon --max-workers=3 -I ../native/mirror.gradle :app:assembleDebug` dentro da pasta android. A receita de CI usa o espelho do Google.
