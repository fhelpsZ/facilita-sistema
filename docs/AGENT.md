# LLM de análise de casos na emergência

A tela inicial usa `EmergencyWorkspace.tsx`. A equipe preenche dados da chegada e solicita **Gerar análise com IA**. O servidor `/api/agent` faz uma chamada real à API Chat Completions da Groq ou do Vercel AI Gateway, com JSON Schema estrito. Não há resposta simulada, diagnóstico confirmado, prescrição ou busca de fontes.

## Ativar testes com casos fictícios

Na Vercel, projeto facilita-sistema → Settings → Environment Variables, configurar as variáveis de servidor e fazer novo deploy:

- `AGENT_ENABLED=true`
- `GROQ_API_KEY`: chave de servidor para usar a Groq diretamente.
- `GROQ_MODEL`: parâmetro opcional. O padrão é `openai/gpt-oss-20b`.

Quando a chave da Groq está configurada, as chamadas usam exclusivamente esse provedor. Projetos configurados para o Vercel AI Gateway usam `AGENT_MODEL` e autenticam com OIDC na Vercel ou com `AI_GATEWAY_API_KEY` no servidor.

O formulário envia a avaliação sem solicitar chave de acesso. A credencial do provedor permanece no servidor. O GET de `/api/agent` informa `enabled`, modelo e modo sintético, sem expor segredos. O POST exige a confirmação `synthetic: true`. Ele NÃO autentica um profissional de saúde ou autoriza dados reais. Não mudar essa confirmação para permitir prontuários reais.

## Contrato

Pedido: `{ synthetic: true, intake: { ...camposClinicos } }`. Campos permitidos definidos em `src/lib/emergency.mjs`. Nome, CPF, telefone, ID local e histórico do banco não entram no payload. Textos livres ainda podem conter identificadores; a interface proíbe informações reais. O servidor aceita exclusivamente adultos 18–120 anos, valida limites de entrada e sinais vitais plausíveis. Campos vazios permanecem desconhecidos.

Resposta: `status: review_required`, ID, modelo, instante, versão do prompt e `analysis` com síntese, alertas, hipóteses com justificativas e lacunas, dados faltantes, investigação, pontos de decisão e limitações. Saída parcial, recusa, JSON inválido ou erro do provedor não são apresentados como análise válida. Não há fallback fictício.

O prompt separa dados e instruções, impede ferramentas, solicita a declaração de incertezas, não permite doses, prescrição, alta/internação, classificação autônoma ou referências inventadas. Isso é uma mitigação, não garantia de segurança clínica. A saída é validada estruturalmente, não factualmente. O formulário ABCDE apenas registra observações da equipe, sem implementar ou certificar triagem IITT.

Há limite de cinco pedidos/minuto e dois simultâneos por instância, timeout de 45 segundos e saída limitada. Estes limites não são distribuídos: configurar teto de gastos/rate limit no Gateway antes de habilitar acesso amplo. Nenhum dado clínico, chave ou saída do provedor é registrado pelo código em logs. Avaliar também retenção/logging da Vercel, Gateway e provedor.

## Revisão e persistência

Editar dados invalida a análise exibida e bloqueia sua revisão. Pedidos em andamento são cancelados/descartados se o caso mudar. A decisão profissional é separada da sugestão e registrada apenas na sessão do navegador. Exportação identifica modelo, execução, limitações e estado da revisão. Não há assinatura, registro legal, persistência de auditoria ou gravação em Supabase. As migrações existentes ficam preservadas para a futura integração; nenhuma foi aplicada remotamente.

Antes de atendimento real: autenticação individual e autorização por organização, contexto do prontuário buscado no servidor sob RLS, persistência de entradas/versões/saídas e revisão, tratamento de dados contratado com os provedores, fontes aprovadas recuperadas e validação clínica do fluxo com a unidade. Este protótipo não está liberado para pacientes reais.

## Referências técnicas e de coleta

- https://vercel.com/docs/ai-gateway/sdks-and-apis/openai-chat-completions/structured-outputs
- https://www.who.int/teams/integrated-health-services/clinical-services-and-systems/emergency-and-critical-care/emergency-care-toolkit
- https://www.who.int/tools/triage

Consultadas em 06/11/2026. A referência WHO orienta a organização da coleta ABCDE; o LLM não recupera ou aplica automaticamente os protocolos WHO.
