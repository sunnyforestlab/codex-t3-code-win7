# Codex + T3 Code Desktop

[English](README.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [日本語](README.ja.md)

[Baixar v0.1.0-rc.7 · Instalador EXE e ZIP portátil](https://github.com/sunnyforestlab/codex-t3-desktop/releases/tag/v0.1.0-rc.7)

**Ambiente de programação com IA para Windows x64, do Windows 7 SP1 ao Windows 11.** O projeto comunitário `codex-t3-desktop` reúne o aplicativo e o servidor do **T3 Code 0.1.10**, a **Codex CLI 0.171.0**, um proxy local multiprotocolo e o sandbox elevado do Codex. Você pode conectar provedores nos ajustes do T3 sem instalar um intermediário adicional.

A instalação limpa e a atualização com o EXE da **v0.1.0-rc.7** foram verificadas no **Windows 7 SP1 x64**. O Windows 10 e o Windows 11 fazem parte do objetivo de compatibilidade. [Escopo dos testes](CAPABILITIES.md)

## Capturas de tela no Windows 7

| Menu + aberto | Pausar um objetivo ativo do Codex |
| --- | --- |
| ![Área de composição do T3 Code com o menu + aberto](docs/screenshots/composer-plus-menu-win7.png) | ![Codex executa um objetivo e mostra a opção de pausá-lo](docs/screenshots/codex-goal-win7.png) |

| Aprovar um comando do PowerShell | Codex clica em um botão em uma página de teste |
| --- | --- |
| ![Um comando do PowerShell aguarda aprovação](docs/screenshots/powershell-approval-win7.png) | ![O navegador integrado mostra o botão clicado, e o Codex confirma o clique](docs/screenshots/codex-browser-win7.png) |

## Provedores de modelos e proxy local

- **Configuração gráfica.** Em **Configurações → Provedores de modelos (Model providers)**, entre com uma conta oficial, use uma chave de API da OpenAI ou adicione um provedor externo. O seletor agrupa modelos por origem, e o proxy pode encaminhar dois modelos com o mesmo nome para serviços diferentes.
- **Endereços HTTP e HTTPS.** A interface e o ambiente de execução aceitam os mesmos endereços IPv4 locais e públicos, endereços IPv6 e nomes de domínio.
- **Dois protocolos de streaming.** O proxy encaminha requisições `Responses` diretamente ou as converte para `Chat Completions`. No segundo modo, adapta as respostas e chamadas de ferramentas ao formato esperado pelo Codex.
- **Integração com outros ambientes.** O Codex incluído e uma instalação separada do DeepSeek Harness podem usar o proxy local. Para o Claude Code em um ambiente remoto do T3 já conectado, o mesmo painel permite configurar um serviço compatível com Anthropic Messages. [Configuração de modelos](source-overlay/apps/t3-code-win7/README.md#模型供应商)

## Área de trabalho e fluxos de trabalho

- **Menu +.** Ao lado do botão de anexar, permite trocar de projeto, ativar o modo de planejamento, gerenciar objetivos do Codex e abrir o navegador integrado, o editor de esboços ou a revisão do Git. Você pode visualizar mensagens anteriores antes de citá-las e incluir trechos de código ou da saída do terminal no rascunho.
- **Ferramentas de escritório.** Leia arquivos DOCX, XLSX e PPTX e salve alterações em cópias. Também é possível exportar HTML local como PDF e criar cópias a partir de modelos do Office.
- **Chinês simplificado.** Telas de uso frequente, configurações e ações de sessão receberam traduções. A busca por configurações e atalhos aceita chinês e inglês. A paleta de comandos espera que o método de entrada confirme o texto.
- **Sessões e revisão de código.** O T3 pode continuar a mesma conversa da Codex CLI e recuperar solicitações de aprovação após a reconexão. No painel de alterações, a revisão do Codex usa a árvore de trabalho do Git selecionada. Cada apontamento pode abrir o arquivo e a linha ou gerar um rascunho de correção para confirmar.
- **Transferência de conversas de texto.** Use `T3.cmd thread export` para exportar uma conversa encerrada como JSON e `T3.cmd thread import` para continuar em outro computador ou projeto. O título, as mensagens e sua ordem são preservados.

## Sandbox do Codex e compatibilidade

**Até onde sabemos, esta é a primeira adaptação documentada a passar nos testes de funcionamento do sandbox do Codex com elevação tradicional (`elevated`) no Windows 7 SP1 x64.** As versões candidatas históricas r04/r05 passaram nas oito verificações abaixo no Windows 7 SP1 x64.

1. Instalar e inicializar o sandbox.
2. Executar comandos com uma conta restrita dedicada e gravar no espaço de trabalho.
3. Bloquear gravações no diretório de teste fora do espaço de trabalho.
4. Usar o terminal interativo com entrada e saída em chinês via WinPTY.
5. Aplicar as políticas de bloqueio de rede, acesso apenas por proxy e vinculação local.
6. Encerrar os processos filhos ao cancelar um comando.
7. Encerrar os processos filhos quando o tempo limite de um comando expirar.
8. Desinstalar e reinstalar o sandbox.

A r05 manteve os resultados dos componentes idênticos byte a byte. O projeto também adapta o carregamento de recursos no Electron, o terminal integrado com PowerShell, as árvores de trabalho do Git, a busca de arquivos, o navegador e a prévia de HTML, além da medição de recursos. [Tabela de compatibilidade em inglês](CAPABILITIES.md) · [Tabela em chinês simplificado](CAPABILITIES.zh-CN.md)

## Privacidade local

A telemetria de uso integrada foi removida e o exportador de rastreamento integrado do T3 Connect foi desativado. Ao excluir uma conversa, o T3 limpa seu conteúdo, o índice de busca e os registros associados no banco local. A rc.6 verificou a limpeza de mensagens excluídas novas e antigas no banco SQLite ativo e em seus arquivos de log. A Codex CLI gerencia o próprio histórico. [Escopo dos testes de privacidade](CAPABILITIES.md)

## Instalação e primeiro uso

1. **Instale ou extraia.** Execute o EXE e conceda as permissões de administrador solicitadas pelo Windows. O instalador copia os componentes, registra o serviço de sandbox e cria o atalho no menu Iniciar. Você também pode extrair o ZIP em uma pasta e abrir o iniciador incluído.
2. **Abra o T3.** No menu Iniciar da versão instalada, procure **Codex T3 Win 7**.
3. **Conecte um modelo.** Em **Configurações → Provedores de modelos**, use **Official** para entrar com uma conta do ChatGPT ou usar uma chave de API da OpenAI. Em **Third-party providers**, informe a URL, o modelo e a chave exigida pelo provedor. Salve e selecione o modelo na conversa.

## Código-fonte e licença

O guia explica como usar as revisões fixadas dos projetos originais, `patches` e `source-overlay` em um ambiente de compilação com Windows moderno. O arquivo de código-fonte do GitHub ainda requer arquivos adicionais para reproduzir o pacote da rc.7. [Guia de compilação](BUILD.md)

O projeto usa a licença Apache-2.0. Consulte os avisos dos projetos originais e dos componentes incluídos. [Licença](LICENSE) · [Avisos](NOTICE) · [Componentes de terceiros](THIRD_PARTY.md)
