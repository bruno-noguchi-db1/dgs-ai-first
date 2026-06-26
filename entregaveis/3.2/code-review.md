## Entregável 3.2

### Minha revisão (antes do Claude)

Problema 1 - as any sem utilização de tipagem e validação do Zod
Problema 2 - está usando console.log ao invés do pino conforme era declarado nas regras do agents.md
Problema 3 - está usando require dinamico ao invés de estático
Problema 4 - está fazendo log de dados pessoais no qual pode ferir regras de LGPD

- Eu encontrei 4 problemas obrigatórios; o Claude confirmou os 4 e ainda trouxe 1 risco adicional sobre COSMOS_CONNECTION_STRING que eu não havia percebido.

| Problema | Encontrado por você | Encontrado pelo Claude |
|----------|---------------------|------------------------|
| `as any` sem Zod | Sim  | Sim  |
| `console.log` | Sim  | Sim  |
| `require` dinâmico | Sim  | Sim  |
| `attendantEmail` logado | Sim  | Sim  |

- Na minha análise pessoal identifiquei os 4 itens citados acima
- Abaixo segue análise feita pelo Claude

### Revisão do Claude

```
Revisando o código linha a linha contra as regras do AGENTS.md.

Problema 1 — as any sem validação Zod
Onde: linha const body = await request.json() as any
Regra violada: TypeScript strict mode + Zod para validação de input

O cast as any desliga o type-checker para tudo que deriva de body. Nenhum campo é validado antes de ser persistido. Em produção: um payload malformado (rating: "DROP TABLE", queryId: null, comment: {$gt: ""}) vai direto para o Cosmos sem nenhum erro de validação — dados corrompidos no banco sem rastreabilidade.

Problema 2 — console.log no lugar de pino
Onde: console.log('Feedback recebido:', JSON.stringify(feedback))
Regra violada: pino para logging (nunca console.log)

console.log não produz JSON estruturado, não tem nível de severidade, não suporta correlation ID e no runtime do Azure Functions pode não ser capturado de forma confiável pelo Application Insights. Em produção: logs que somem ou chegam sem contexto suficiente para diagnóstico.

Problema 3 — PII logado (attendantEmail)
Onde: mesma linha do console.log — JSON.stringify(feedback) inclui attendantEmail
Regra violada: nunca logar dados pessoais (e-mail, nome)

O JSON.stringify(feedback) serializa o objeto inteiro, incluindo o e-mail do atendente. Em produção: vazamento de PII nos logs do Azure Monitor / Application Insights, violação direta da LGPD (Art. 46) e potencial autuação caso os logs sejam acessados por terceiros ou expostos em um breach.

Problema 4 — require dinâmico dentro da função
Onde: const { CosmosClient } = require('@azure/cosmos')
Regra violada: imports estáticos no topo (nunca require dinâmico)

Dois riscos concretos: (a) O TypeScript não consegue verificar o tipo de CosmosClient em tempo de compilação — erros de API só aparecem em runtime. (b) O CosmosClient é instanciado a cada invocação da function. Em serverless, o padrão correto é inicializar clientes pesados fora do handler para reutilizar a conexão entre execuções quentes. Em produção: latência desnecessária em toda requisição + eventual throttling no Cosmos por excesso de conexões abertas.

Bonus — process.env.COSMOS_CONNECTION_STRING sem guarda
Não listado no AGENTS.md mas viola strict mode implicitamente: em TypeScript strict, process.env.X é string | undefined. Passar undefined para o construtor do CosmosClient gera uma exceção de runtime sem mensagem clara. Em produção: a function morre com um stack trace genérico e sem log estruturado explicando a causa raiz.

Resumo das violações:

#	Linha	Problema	Regra violada
1	request.json() as any	Sem Zod, sem tipagem	strict mode + Zod
2	console.log(...)	Logger errado	pino obrigatório
3	JSON.stringify(feedback)	e-mail no log	nunca logar PII
4	require('@azure/cosmos')	import dinâmico	imports estáticos
```