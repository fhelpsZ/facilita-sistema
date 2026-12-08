# Evidências e limites

- Build de produção: TypeScript + Vite.
- Testes clínicos: fórmula/limites de IMC, completude SOAP, alertas de registro, entrada de sinais vitais.
- Testes de banco: execução das três migrations em PGlite, 14 tabelas com RLS; organização cruzada, perfis de recepção/administrador/clínico, imutabilidade de evolução, acesso anônimo, bloqueio de escrita no agente e auditoria.
- Interface: inspeção no navegador dos fluxos principais; dados fictícios com aviso permanente.
- API do agente: 503 deliberado, sem uso de provedor.

Não houve teste de integração contra Supabase hospedado, que será conectado em etapa futura. Não há alegação de validação diagnóstica/terapêutica, certificação, prontuário legalmente assinado ou integração homologada com serviços públicos.

- Núcleo de decisão: desconhecido não tratado como ausente; hipóteses vazias e investigações sem resultado bloqueiam revisão; transferência SOAP identifica autoria profissional e não simula consulta de fontes.
- Banco: revisão clínica exige contexto, hipóteses fundamentadas e limites documentados; tentativas de alterar decisões revisadas e acesso pela recepção/outra organização são testadas.

## Atualização 06/11/2026 — emergência com LLM

A abertura passa a usar coleta da chegada → análise LLM → revisão profissional. O endpoint agora possui integração real configurável com AI Gateway, ainda sem credenciais no deployment. O 503 ocorre por configuração ausente. Testes cobrem ausência de configuração, autorização de testes, casos não sintéticos rejeitados, faixa adulta, validação de entrada, schema de saída, proveniência, falha/recusa/truncamento do provedor e segredos fora do status. Transporte simulado só nos testes. Não foi possível avaliar geração real sem credenciais; qualidade clínica não validada. As referências e o espaço manual anteriores permanecem no código, sem uso na nova abertura.
