# Offset Studio

Site institucional em inglês, com símbolo 3D interativo, temas claro e escuro, catálogo de jogos públicos, estatísticas, árvore da equipe e links da comunidade. O servidor e o processo de empacotamento usam JavaScript e APIs nativas. O projeto não requer chaves, banco de dados nem pacotes externos.

## Executar e verificar

Com Node.js 22.13 ou mais recente e npm, abra o terminal na pasta deste arquivo.

| Comando | Resultado |
| --- | --- |
| `npm run dev` | Abre o servidor em [127.0.0.1:4173](http://127.0.0.1:4173/). Após salvar uma edição, recarregue a página. |
| `npm start` | Serve a versão local sem observar alterações. |
| `npm run check` | Confere a sintaxe, executa os testes de regressão sem rede, gera o pacote e valida o módulo. |
| `npm run model` | Recria o arquivo GLB a partir dos contornos do símbolo e dos perfis de extrusão. |
| `npm audit` | Verifica a árvore de dependências do arquivo de lock. Não avalia toda a aplicação nem a hospedagem. |

Não há etapa de instalação. Abra a página pelo servidor. A rota de estatísticas precisa de HTTP e de acesso de saída ao Roblox. A variável `PORT` permite trocar a porta local.

## Agente de desenvolvimento e manutenção

O [perfil offset_maintainer](.codex/agents/offset_maintainer.toml) segue as [instruções do projeto](AGENTS.md). Abra a raiz da pasta no Codex e peça, por exemplo, “Use o agente offset_maintainer para atualizar a equipe e verificar o site”. Ele funciona sob demanda e herda as permissões da sessão. Não há serviço de monitoramento em segundo plano nem publicação agendada. Consulte a [documentação de agentes do Codex](https://developers.openai.com/codex/subagents/).

## Onde editar

- [Página e equipe](public/index.html) guarda os seis links de navegação, textos, botões, funções e destinos oficiais. Só Vyrn e Rik têm perfis confirmados. Os demais apontam para o grupo.
- [Estilos](public/site.css) controlam os temas, tipografia, grades e enquadramento das fotos. [Interações](public/site.js) controla menu, perfil, teclado, filtros e estados do painel.
- [Retratos](public/team) contém oito cópias WebP sem os metadados dos originais. Preserve os nomes dos arquivos ao substituí-los. Para adicionar uma pessoa, atualize também a lista em [build.mjs](scripts/build.mjs) e os [testes](tests/worker.test.mjs). Confira autorização de uso antes de tornar as fotos públicas.
- [Modelo e movimento](docs/arte.md) descreve a geometria da capa e o renderizador. A marca do cabeçalho e o painel About são os originais da Offset.
- Team abre em Tree, com cartões maiores para Founder e Co-Owner. Grid mantém os cartões do mesmo tamanho e permite filtrar por cargo. Verifique a transição do seletor, os conectores e as setas laterais dos perfis nos dois temas e no celular.
- Join the Team mantém o endereço `#apply`. A candidatura para Staff inclui uma situação de moderação. Para Developer, o formulário pede o link do portfólio e a contribuição em um projeto. Trocar de opção preserva o rascunho de cada resposta e envia somente os campos da vaga escolhida.
- O formulário carrega [locations.js](public/locations.js) quando o visitante se aproxima da seção. A lista local relaciona países e territórios aos fusos da [base da IANA](https://data.iana.org/time-zones/tzdb/zone.tab). Para atualizá-la, agrupe a terceira coluna da tabela pelo código da primeira e use os nomes de regiões em inglês de `Intl.DisplayNames`.
- O candidato seleciona o país. Quando há vários fusos, o formulário sugere o do dispositivo se houver correspondência. [apply.js](public/apply.js) verifica a combinação antes de enviar as respostas pelo FormSubmit. A mensagem inclui o identificador do fuso e a diferença para UTC no momento do envio quando o navegador reconhece o fuso. Os testes usam respostas simuladas do serviço.

## Dados públicos e proteções

O [Worker](worker/index.js) lê os serviços públicos de [grupos](https://create.roblox.com/docs/cloud/reference/domains/groups) e [jogos](https://create.roblox.com/docs/cloud/reference/domains/games) do Roblox para o grupo 244968556. A rota `/api/stats` não aceita parâmetros, credenciais de jogo ou destinos escolhidos pelo navegador. O servidor valida os dados e entrega apenas totais, nome e identificador do lugar público, métricas por jogo e horário. Há prazo de 6,5 segundos e limite de 768 KiB por resposta externa. O limite atual é de 50 jogos. Se houver outra página, a consulta falha em vez de mostrar totais incompletos.

Enquanto a página está visível, o painel consulta o servidor automaticamente a cada 30 segundos. Cada instância usa cache de 25 segundos, evita requisições simultâneas duplicadas e espera 15 segundos após uma falha. Se o Roblox ficar indisponível, o servidor pode manter uma leitura anterior por até 30 minutos com sinalização. O navegador também preserva a última leitura da aba como desatualizada. Sem uma leitura válida, exibe traços e o link do grupo.

O site não implementa cadastro, upload, publicidade ou rastreamento. A única preferência que a aplicação grava no navegador é o tema. A plataforma de hospedagem pode manter registros técnicos e controlar acesso à prévia. A política de conteúdo limita scripts, estilos, imagens, fontes e conexões à própria origem. Existem restrições de enquadramento e permissões, bloqueio de detecção de MIME e HSTS sobre HTTPS. Veja o [guia de cabeçalhos da OWASP](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html).

## Publicação e manutenção

O comando `npm run build` gera um Worker ES autônomo em `dist/server/index.js` com os recursos locais permitidos e mantém o manifesto do Sites em `dist/.openai/hosting.json`. O HTML estático sozinho não oferece as proteções HTTP nem a atualização do catálogo. O servidor de desenvolvimento aceita conexões somente no computador local.

Antes de trocar a versão pública, confirme o acesso à hospedagem e ao domínio com autenticação multifator, mantenha uma versão recuperável e verifique o certificado HTTPS, limites de tráfego e alertas do provedor. Teste as seis âncoras, a galeria, o menu móvel e a leitura real do grupo no endereço de destino. Em caso de indisponibilidade, restaure a versão verificada anterior e confira os registros técnicos sem divulgar dados pessoais. O controle de DNS e as contas do provedor são externos ao código deste projeto.
