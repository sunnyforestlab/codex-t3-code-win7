# T3 Code e Codex CLI no Windows 7

[English](README.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [日本語](README.ja.md)

[Baixar v0.1.0-rc.7 para Windows 7 SP1 x64](https://github.com/sunnyforestlab/codex-t3-win7/releases/tag/v0.1.0-rc.7)

Este projeto adapta **o aplicativo T3 Code 0.1.10 e o backend Codex CLI 0.171.0** para o **Windows 7 SP1 x64**. No painel de configuração de modelos do T3, você pode adicionar seu próprio provedor, selecionar um modelo e usar o Codex para executar comandos e modificar arquivos do projeto dentro do ambiente isolado. O proxy local do aplicativo aceita dois protocolos de streaming. Ele pode encaminhar solicitações Responses diretamente ou convertê-las para Chat Completions e reconverter as respostas e chamadas de ferramentas para o formato do Codex.

**Até onde sabemos, esta é a primeira adaptação documentada a passar em testes de funcionamento do sandbox do Codex com elevação tradicional (`elevated`) no Windows 7 SP1 x64.**

## Capturas de tela no Windows 7

| Menu + aberto | Pausar um objetivo ativo do Codex |
| --- | --- |
| ![Área de composição do T3 Code com o menu + aberto](docs/screenshots/composer-plus-menu-win7.png) | ![Codex executa um objetivo e mostra a opção de pausá-lo](docs/screenshots/codex-goal-win7.png) |

| Aprovar um comando do PowerShell | Codex clica em um botão em uma página de teste |
| --- | --- |
| ![Um comando do PowerShell aguarda aprovação](docs/screenshots/powershell-approval-win7.png) | ![O navegador integrado mostra o botão clicado, e o Codex confirma o clique](docs/screenshots/codex-browser-win7.png) |

## Recursos verificados do sandbox

As versões candidatas históricas r04/r05 passaram em oito verificações no Windows 7 SP1 x64.

1. Instalar e inicializar o sandbox com elevação tradicional.
2. Executar comandos com uma conta restrita dedicada e gravar no espaço de trabalho.
3. Bloquear gravações em um diretório de teste fora do espaço de trabalho.
4. Usar o terminal interativo com entrada e saída em chinês via WinPTY.
5. Aplicar as políticas de bloqueio de rede, acesso apenas por proxy e vinculação local.
6. Limpar os processos filhos ao cancelar um comando.
7. Limpar os processos filhos quando o tempo limite de um comando expirar.
8. Desinstalar e reinstalar o sandbox.

A r05 manteve os resultados dos arquivos de execução idênticos byte a byte. Consulte a tabela de compatibilidade do Codex e do T3 Code em [inglês](CAPABILITIES.md) ou [chinês simplificado](CAPABILITIES.zh-CN.md).

## Principais mudanças

- **Melhor suporte ao chinês simplificado.** Mais telas, configurações e ações de sessão foram traduzidas. É possível buscar configurações e atalhos em chinês ou inglês. A paleta aguarda a confirmação do texto pelo método de entrada antes de executar o comando.
- **Integração aprimorada entre T3 Code e Codex.** O T3 pode continuar a mesma conversa criada na CLI do Codex e recuperar solicitações de aprovação ao reconectar. O painel de alterações permite executar uma revisão do Codex na árvore de trabalho Git selecionada, abrir a linha indicada e preparar um rascunho de correção para confirmação.
- **Endereços de provedores externos na rc.5.** HTTP e HTTPS aceitam IPv4 local e público, IPv6 e nomes de domínio. A interface e o ambiente de execução usam a mesma validação.
- **Configuração de modelos por ambiente de execução.** Em **Configurações → Provedores → Configuração de modelos** no T3, informe a URL do serviço, o ID do modelo e uma chave de API opcional. O Codex incluído e uma instalação separada do DeepSeek Harness podem usar o proxy local com encaminhamento direto de Responses ou conversão para Chat Completions. No mesmo painel, você pode configurar um serviço compatível com Anthropic Messages para o Claude Code em um ambiente remoto do T3 já conectado. [Configuração de modelos](source-overlay/apps/t3-code-win7/README.md#模型供应商)
- **Transferência de sessões de texto.** Use `T3.cmd thread export` para exportar uma sessão de texto encerrada como JSON e `T3.cmd thread import` para importá-la e retomar a conversa em outro computador ou projeto. O título, as mensagens e a ordem original são preservados.
- **Compatibilidade do aplicativo, do serviço e das ferramentas com o Windows 7.** Foram adaptados o carregamento de recursos do Electron, o WinPTY e o caminho do PowerShell no terminal integrado, a alternância entre árvores de trabalho do Git, a busca de arquivos no espaço de trabalho e os componentes necessários para o navegador e a visualização de HTML. A medição do uso de recursos na página de diagnóstico também foi corrigida.
- **Backend e instalação do Codex.** Foram adaptados a CLI independente, a interface de texto do console clássico e o canal de controle em segundo plano. O projeto integra o serviço de sandbox do Codex ao Windows 7 e inclui scripts para gerar o instalador NSIS e o pacote portátil.

## Instalação e primeiro uso

**T3 Code e Codex CLI são instalados juntos.** O instalador (EXE) para o Windows 7 SP1 x64 inclui o aplicativo e o servidor do T3 adaptados, o Codex CLI, o serviço de sandbox e versões compatíveis do Electron, do PowerShell e das ferramentas de busca. Consulte a [situação dos pacotes](#situação-dos-pacotes) para saber quando estarão disponíveis.

1. **Instalação.** Execute o EXE do projeto e conceda as permissões de administrador quando solicitado pelo Windows. O instalador configura os componentes incluídos, registra o serviço de sandbox do Codex e cria um atalho no menu Iniciar.
2. **Inicialização.** Abra **T3 Code Win7** pelo menu Iniciar. No Windows 7 SP1 x64, o teste com a r05 confirmou que um usuário padrão podia iniciar a instalação e, após a autorização de um administrador, abrir a tela de boas-vindas pelo atalho.
3. **Conexão com o modelo.** Para usar um modelo personalizado, abra **Configurações → Provedores → Configuração de modelos** e informe uma URL acessível, o ID do modelo e a chave de API se o provedor exigir. Salve e selecione o modelo para iniciar uma conversa. Para o uso habitual, utilize o Codex incluído. Se escolher o DeepSeek Harness local ou o Claude Code remoto, instale a ferramenta no ambiente correspondente.

## Código-fonte

Para compilar o projeto, obtenha as revisões fixadas dos repositórios originais em uma versão moderna do Windows e aplique as alterações do Windows 7. O instalador original do T3 mencionado no guia serve para extrair os arquivos do aplicativo e do servidor no computador de compilação. Esses arquivos são incluídos no pacote final. Consulte o [guia de compilação](BUILD.md) para conferir as ferramentas, os componentes de execução e as versões dos arquivos de entrada.

## Escopo da verificação histórica da r05

Em 26 de novembro de 2026, a versão candidata W7-A07 r05 passou nas verificações abaixo dentro do escopo definido. Os resultados dos pacotes recompilados a partir do código atual serão divulgados separadamente.

| Produto | Verificações diretas na r05 | Resultados anteriores válidos para os mesmos fluxos de execução | Total |
| --- | ---: | ---: | ---: |
| Codex CLI | 1 | 88 | 89/89 |
| T3 Code | 2 | 122 | 124/124 |

As três verificações diretas foram a inicialização e o encerramento do backend do Codex com uma conta padrão, a conferência dos 1.412 arquivos do ZIP portátil e a instalação pela interface gráfica a partir de uma conta padrão, com a primeira inicialização pelo menu Iniciar e a desinstalação. O escopo original deixou de fora 4 verificações do Codex e 30 do T3 Code. Há um problema de exibição na página de diagnóstico. Quando o caminho do processo contém espaços, o nome pode aparecer como `Program`.

## Situação dos pacotes

A prévia rc.7 oferece um instalador e um ZIP portátil para Windows 7 SP1 x64. O mesmo EXE passou nos testes de instalação limpa e atualização. O menu **+** reúne projetos, modo de planejamento, objetivos do Codex, ferramentas de escritório, navegador, esboços, citações e revisão do Git.

Esta prévia inclui um instalador para Windows 7 SP1 x64, um ZIP portátil e somas SHA-256. Foram aprovados 25 testes automatizados e quatro verificações de patches. A instalação e a interface desta compilação ainda precisam ser testadas novamente no Windows 7.

O instalador candidato `v0.1.0-rc.1` passou nos testes específicos em duas máquinas virtuais com Windows 7 SP1 x64. Os testes cobriram a escolha da pasta, os atalhos para o usuário atual e para todos os usuários, a primeira inicialização, a desinstalação, a visibilidade das chaves de API e o encaminhamento de Responses com erros controlados do provedor. O instalador está disponível na [prévia `v0.1.0-rc.1`](https://github.com/sunnyforestlab/codex-t3-win7/releases/tag/v0.1.0-rc.1). A página inclui as somas de verificação, os créditos do Chromium independente e a situação dos avisos do Electron e do código-fonte usado na compilação. O DeepSeek Harness é instalado separadamente. Seu encaminhamento via ACP no Windows 7 ainda requer validação específica.
