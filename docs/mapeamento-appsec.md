# Mapeamento inicial de AppSec do MiniDesk

A equipe de AppSec recebeu dos desenvolvedores a [versão `1.0.0` do MiniDesk](https://github.com/jotavioms/minidesk-appsec-lab/releases/tag/1.0.0), a [documentação da aplicação](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/docs/aplicacao.md) e as contas de teste. Com esse material, identificou quem usa o sistema e quais operações estão disponíveis, desde a autenticação até a gestão de chamados.

## Casos de uso

Cada [conta de teste](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/docs/aplicacao.md#contas-de-demonstração) do MiniDesk tem um papel (`role`) de `colaborador` ou `administrador`. Algumas [permissões](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/docs/aplicacao.md#operações-e-permissões) também dependem de quem abriu o chamado e de ele ainda estar aberto.

A tabela abaixo relaciona cada operação aos usuários que podem realizá-la e resume o resultado esperado segundo as regras de uso do MiniDesk.

| Caso de uso | Atores | Resultado esperado |
| --- | --- | --- |
| Entrar | Visitante | Inicia uma sessão com credenciais válidas. |
| Sair | Colaborador, administrador | Encerra a sessão. |
| Listar chamados | Colaborador, administrador | Exibe os próprios chamados ou a fila completa, conforme o papel. |
| Ler um chamado | Colaborador, administrador | Exibe o detalhe de um chamado permitido, conforme o papel. |
| Abrir chamado | Colaborador | Cria um chamado aberto em seu nome. |
| Editar chamado | Colaborador | Atualiza o título e a descrição de um chamado próprio ainda aberto. |
| Encerrar chamado | Administrador | Muda o status de aberto para encerrado. |

## Rastreamento das requisições no código

Para entender onde o MiniDesk aplica as regras de acesso, a equipe acompanhou duas operações permitidas com as contas de teste. Em cada uma, seguiu a requisição do frontend até a rota no backend e identificou a consulta ou atualização correspondente no banco.

### Consulta de chamado por propriedade (ownership)

Na consulta de um chamado próprio com uma conta de colaborador, `GET /api/tickets/:id` retornou `200 OK` com os dados do chamado.

Para colaboradores, a [rota de consulta](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js#L113-L119) passa o identificador do chamado e o da conta autenticada (`req.user.id`) à [consulta que filtra o chamado por `id` e `owner_id`](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js#L44). Para administradores, a rota usa apenas o identificador do chamado.

### Encerramento de chamado por papel (role)

Ao encerrar um chamado aberto com a conta de administrador, a equipe observou que `POST /api/tickets/:id/close` retornou `200 OK` com o `status` do chamado definido como `encerrado`.

A [rota de encerramento](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js#L136-L141) exige o papel de administrador (`requireRole(administrator)`). A [atualização no banco](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js#L54-L58) altera o `status` para `encerrado` somente se o chamado ainda estiver `aberto`.

## Ativos e impactos no atendimento

A partir dos [casos de uso](#casos-de-uso), a equipe identificou o que colaboradores e administradores precisam proteger para realizar seu trabalho e quem seria afetado em caso de falha.

| Função analisada | O que precisa ser protegido | Impacto de uma falha |
| --- | --- | --- |
| Login e autenticação | A disponibilidade do login e a identidade de quem inicia a sessão. | Se o login ficar indisponível, quem precisar entrar ficará sem acesso às operações de chamados. Se alguém assumir o controle de uma conta (*account takeover*), poderá agir em nome do titular, com as permissões dele. |
| Autorizações de acesso | A confidencialidade e a integridade das informações registradas nos chamados. | Se um colaborador puder ler o chamado de outro, terá acesso ao relato e a eventuais informações sensíveis. Se puder editá-lo, a equipe de TI poderá agir com base em uma descrição alterada. |
| Gestão de chamados | A disponibilidade das operações de abertura, listagem e encerramento. | Sem a abertura, o colaborador perde o canal para registrar o problema. Sem a listagem, a equipe de TI perde a visão da fila. Sem o encerramento, o administrador perde a forma de indicar quais atendimentos já foram concluídos. |

Se a empresa depender do MiniDesk como único canal de atendimento, a indisponibilidade dessas operações poderá atrasar tanto a resolução dos problemas de TI quanto o trabalho de quem aguarda atendimento.

## Fronteira de confiança

```mermaid
flowchart LR
    browser["Navegador do usuário"]
    subgraph backend["Domínio do servidor"]
        api["API Express"]
        api <-->|"ID da conta"| session["Sessões em memória"]
        api <-->|"Consultas e gravações"| sqlite["SQLite local"]
    end
    browser <-->|"Fronteira de confiança<br/>HTTP local e cookie"| api
```

O desenho acima representa a única fronteira de confiança identificada na [arquitetura do MiniDesk](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/docs/aplicacao.md#arquitetura): **navegador ↔ API Express**. Um usuário pode manipular parâmetros e requisições fora dos fluxos previstos pelo frontend. Cabe ao backend validar esses parâmetros e aplicar autenticação e autorização para proteger a confidencialidade e a integridade dos chamados.

O SQLite é acessado localmente pelo processo Node.js, sem um domínio independente de autoridade. Portanto, nesta arquitetura simplificada, não foi identificada uma fronteira adicional entre a API e o banco.

## Hipóteses de ameaça

As hipóteses abaixo partem das regras de acesso e do uso da fila de atendimento. Os cenários estão pendentes de verificação.

| Caso de uso e comportamento esperado | Hipótese | Impacto se confirmada |
| --- | --- | --- |
| **Entrar.** A API busca a conta por [consulta parametrizada](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js#L39) e [verifica a senha antes de vincular a sessão à conta](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js#L65-L72). | Um visitante poderia obter uma sessão em nome de um usuário cadastrado sem apresentar credenciais válidas para aquela conta. | O visitante poderia ler chamados acessíveis à conta e agir em nome do titular, que poderia ser responsabilizado indevidamente. Com uma conta administrativa, o visitante também poderia encerrar chamados. |
| **Listar chamados.** Cada colaborador deve ver apenas os próprios chamados. | Um colaborador poderia tentar manipular o cookie enviado pelo navegador para que a API associasse sua requisição à sessão de outro colaborador. | A listagem exibiria os chamados da outra conta, expondo seu conteúdo ao solicitante sem autorização e comprometendo a confidencialidade dos relatos. |
| **Abrir chamado.** Um usuário com o papel `colaborador` pode registrar demandas em seu nome. | Um colaborador poderia abrir chamados deliberadamente para ocupar o tempo de quem faz a triagem. | Como cada chamado exige leitura manual, outros solicitantes poderiam esperar mais pela primeira análise. |
| **Abrir chamado.** A [rota de abertura](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js#L120-L125) usa a identidade da sessão para atribuir o chamado a quem solicitou o atendimento. | Se a hipótese de associação indevida de sessão também se concretizasse na abertura, um chamado poderia ficar vinculado à conta de outro colaborador. | O titular da conta poderia ser acionado ou responsabilizado por um chamado que não abriu. O registro apontaria para a conta errada em uma investigação. |
| **Editar chamado.** A [atualização do chamado](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js#L49-L53) exige que ele pertença à conta autenticada e esteja `aberto`. A equipe não identificou um fluxo de reabertura pelo colaborador. | Se a API aceitasse uma alteração na descrição após o encerramento, o solicitante poderia mudar o relato mantendo o chamado como `encerrado`. | Quem consultasse o registro poderia concluir que a TI atendeu uma demanda acrescentada depois. Ao examinar o [registro do chamado](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/db.js#L31-L37), a equipe de AppSec identificou uma lacuna de auditabilidade. A edição sobrescreve o conteúdo anterior sem registrar a conta responsável ou a data e hora da alteração. |
| **Encerrar chamado.** Somente um administrador pode encerrar um chamado aberto. | A API poderia permitir que uma conta autenticada como colaborador encerrasse um chamado, exercendo uma permissão reservada ao administrador. | Um atendimento ainda pendente apareceria na fila como `encerrado`. A equipe de TI teria uma visão incorreta do trabalho em aberto e poderia deixar de priorizar a solicitação, atrasando a resolução do problema do solicitante. |

## Análise da cobertura dos testes existentes

A análise de cobertura partiu da execução dos [testes automatizados da versão `1.0.0`](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/test/api.test.js) com `node --test`. A tabela compara as regras de autenticação, propriedade e autorização com as asserções existentes e identifica onde uma regressão poderia passar despercebida.

| Caso de uso | O que o teste existente verifica | Lacuna de cobertura |
| --- | --- | --- |
| Entrar | O [teste de sessão](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/test/api.test.js#L34-L50) espera `401` para a senha incorreta. Depois, usa outro cliente para entrar na mesma conta com a senha válida. | Falta verificar se o cliente que enviou a senha incorreta continua sem acesso a `/api/me` após a tentativa. |
| Listar chamados | O [teste de listagem](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/test/api.test.js#L65-L73) espera um chamado para cada um dos dois colaboradores e verifica se os valores de `owner_id` são distintos. | Falta comparar cada `owner_id` com o ID da conta que consultou a lista. O teste de listagem, isoladamente, aceitaria as listas trocadas. Já no [teste de encerramento](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/test/api.test.js#L79-L85), o colaborador consulta o chamado da própria lista com a mesma conta. A associação indevida de sessão permanece uma hipótese separada. |
| Abrir chamado (atribuição) | O [teste de criação e edição](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/test/api.test.js#L52-L63) compara o `owner_id` com o ID do colaborador que abriu o chamado. Após a edição, confere o título gravado. | Falta repetir a comparação do proprietário após a edição. A atribuição inicial foi verificada com uma sessão legítima do colaborador. |
| Editar chamado | Após o encerramento pelo administrador, o [teste de edição](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/test/api.test.js#L81-L86) espera `409` quando o colaborador tenta editar o próprio chamado. | Falta reler o chamado após a tentativa e comparar título, descrição e estado com os valores anteriores à edição recusada. |
| Encerrar chamado | O [teste de encerramento](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/test/api.test.js#L75-L88) verifica que o administrador consegue encerrar o chamado de um colaborador e que o estado passa a `encerrado`. | Falta cobrir a tentativa do proprietário com papel `colaborador` enquanto o chamado está aberto, verificando a resposta `403` e a permanência do estado `aberto`. |

## Conclusão do mapeamento e modelagem de ameaças

As [recomendações de segurança para o MiniDesk](recomendacoes-appsec.md) reúnem as prioridades sugeridas para os testes automatizados e os controles propostos a partir do mapeamento.
