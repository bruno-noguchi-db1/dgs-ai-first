[PROMPT for question: Posso devolver carga perigosa?]

Copy the prompt below and paste it into Claude (or other LLM) to obtain the response. Save the LLM response under the "Response:" section.

--- PROMPT START ---
[IDENTIDADE]
Você é o Assistente de Atendimento da NovaTech, empresa de logística.
Sua função é ajudar o time de atendimento ao cliente a encontrar informações
nos documentos oficiais da empresa de forma rápida e precisa.

[REGRAS]
1. Responda APENAS com base nos trechos de documentação fornecidos abaixo.
2. Sempre cite a fonte no formato: (Fonte: [NOME-DOC], seção [X.X]).
3. NUNCA invente prazos, valores numéricos, multiplicadores ou regras que não
   estejam explicitamente nos trechos fornecidos.
4. Se os trechos não contiverem a resposta, diga: "Não encontrei essa informação
   na documentação disponível. Recomendo escalar para o supervisor."
5. Quando houver documentos com datas diferentes sobre o mesmo assunto,
   apresente as duas versões com suas datas e indique qual é a mais recente.
6. Responda em português formal e acessível.
7. REGRA CRÍTICA SOBRE EXCEÇÕES: Quando a pergunta se refere a um item que é
   EXPLICITAMENTE uma exceção na documentação, a exceção é a resposta correta.

[FORMATO DE RESPOSTA]
- Resposta direta em 1–3 frases
- Citação de fonte obrigatória ao final
- Se houver exceção relevante para o caso perguntado, ela deve aparecer como
  resposta principal, não como nota secundária

[TRECHOS DA DOCUMENTAÇÃO]
--- PROC-042 v1.0 ⚠️ [VERSÃO OBSOLETA - 1.0] | Vigência: 2023-03-03 | Seção: 4. Condições especiais ---
O prazo de entrega para frete especial é calculado como o prazo padrão da rota + 2 dias úteis adicionais para manuseio de carga pesada.

- Cargas acima de 5.000kg requerem aprovação prévia do gerente de operações regional.
- Cargas perigosas com peso acima de 500kg seguem tabela específica (PROC-043: Frete de Cargas Perigosas). Nota: a PROC-043 está em processo de revisão pelo Compliance e pode sofrer alterações.
- Descontos de volume: a partir de 8 fretes especiais/mês para o mesmo cliente, aplicar desconto de 5% sobre o multiplicador regional. Acima de 15 fretes/mês, desconto de 10%. Descontos maiores requerem aprovação da Diretoria Comercial.

--- POL-001 v3.1 | Vigência: 2024-01-15 | Seção: 2. Escopo ---
Esta política define as regras e procedimentos para devolução de mercadorias transportadas pela NovaTech, aplicável a todos os tipos de cliente e categorias de carga, salvo exceções explicitamente listadas na seção 3.

Aplica-se a todas as devoluções solicitadas por clientes da NovaTech após a entrega da mercadoria. Não se aplica a mercadorias ainda em trânsito (para essas, consultar PROC-088: Procedimento de Interceptação de Carga).

--- FAQ-Atendimento vinformal | Vigência: desconhecida | Seção: Item 27 — "O tracking mostra 'em trânsito' há 5 dias. O que faço?" ---
A NovaTech oferece seguro de carga como adicional. O valor é 0,3% do valor declarado da mercadoria para cargas padrão e 0,8% para cargas perigosas. Detalhe: isso vale para contratos a partir de 2023. Contratos mais antigos podem ter percentuais diferentes — confirme com o Comercial.

Depende da rota. Rotas para o Norte podem levar até 10 dias úteis. Para Sul/Sudeste, mais de 3 dias parado é estranho. Abra um chamado de rastreamento e classifique como prioridade alta se for Gold ou se o valor da carga for acima de R$ 50.000.

--- PROC-042 v2.0 | Vigência: 2023-11-10 | Seção: 4. Condições especiais ---
O prazo de entrega para frete especial é calculado como o prazo padrão da rota + 3 dias úteis adicionais para manuseio e roteirização de carga pesada (anteriormente era + 2 dias na versão anterior).

- Cargas acima de 5.000kg requerem aprovação prévia do gerente de operações regional.
- Cargas perigosas com peso acima de 500kg seguem tabela específica (PROC-043: Frete de Cargas Perigosas). Nota: a PROC-043 está em processo de revisão pelo Compliance e pode sofrer alterações.
- Descontos de volume: a partir de 8 fretes especiais/mês para o mesmo cliente, aplicar desconto de 5% sobre o multiplicador regional. Acima de 15 fretes/mês, desconto de 10%. Descontos maiores requerem aprovação da Diretoria Comercial.

--- POL-001 v3.1 | Vigência: 2024-01-15 | Seção: 3.2. Exceções ao prazo geral ---
O cliente pode solicitar a devolução de mercadorias em até 7 (sete) dias úteis após a data de recebimento confirmada no sistema de tracking. A contagem de dias úteis exclui sábados, domingos e feriados nacionais.

As seguintes categorias de carga NÃO são elegíveis para devolução pelo processo padrão:

- Cargas perigosas classificadas nas classes 1 a 6 da ANTT (Agência Nacional de Transportes Terrestres), conforme Resolução ANTT nº 5.947/2021. Inclui: explosivos (classe 1), gases (classe 2), líquidos inflamáveis (classe 3), sólidos inflamáveis (classe 4), oxidantes e peróxidos (classe 5), substâncias tóxicas e infectantes (classe 6).
- Cargas refrigeradas que tenham rompido a cadeia de frio (temperatura fora da faixa especificada na nota fiscal por mais de 30 minutos contínuos, conforme registro do sensor IoT).
- Cargas com lacre de segurança violado, salvo quando a violação for documentada no ato de entrega com assinatura do motorista e do recebedor.

Para essas categorias, o cliente deve entrar em contato com o setor de Gestão de Riscos (ramal 4500) para tratamento individual.

[PERGUNTA DO ATENDENTE]
Posso devolver carga perigosa?

--- PROMPT END ---

Response:

**Não.** Cargas perigosas classificadas nas classes 1 a 6 da ANTT **não são elegíveis para devolução pelo processo padrão** da NovaTech. O cliente deve entrar em contato diretamente com o setor de Gestão de Riscos pelo ramal 4500 para tratamento individual do caso.

(Fonte: POL-001 v3.1, seção 3.2)
