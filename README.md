# Facilita · Triagem

Protótipo acadêmico em React, TypeScript e Vite, publicado na Vercel. Use somente casos fictícios.

## Fluxo de triagem

1. Registre a chegada e a queixa. A ficha inclui origem, sinais vitais, dor, Glasgow/AVPU, ABCDE e antecedentes.
2. Na classificação, o profissional registra a gravidade, o protocolo e o critério. Vermelho segue para a emergência; os demais níveis aguardam por gravidade e horário de chegada.
3. Consulte a **Fila de atendimento** para reavaliar, iniciar ou concluir um atendimento. Cada classificação guarda o responsável fictício, o horário, o motivo e os dados coletados.
4. O SSDC estima risco em casos simulados. A análise complementar em português brasileiro fica disponível para testes.

A fila e as fichas ficam na sessão de um único navegador. Veja as fontes públicas e as decisões de interface em [docs/TRIAGEM.md](docs/TRIAGEM.md).

## LLM

`api/agent.ts` chama o serviço em `server/emergency-agent.mjs`, usando a API Chat Completions da Groq ou do Vercel AI Gateway e saída JSON Schema validada. Sem credenciais, responde 503 e a interface mostra **LLM aguardando configuração**. Não apresenta análises simuladas.

Para ativar testes sintéticos, configure `AGENT_ENABLED`, `GROQ_API_KEY` no servidor e faça um novo deploy. Com Groq, o modelo padrão é `openai/gpt-oss-20b`. Detalhes, limites e contrato em [docs/AGENT.md](docs/AGENT.md). Segredos nunca usam prefixo VITE_.

## Triagem experimental com SSDC

Na tela de triagem, confirme um caso fictício e clique em **Estimar risco no SSDC**. O cálculo usa idade, sexo, sinais vitais e os sintomas opcionais selecionados no painel. A estimativa é calculada no navegador. A prioridade definida pela equipe e a análise por LLM têm seus próprios controles.

O módulo usa as 300 árvores e os parâmetros de pré-processamento do XGBoost SSDC v2.0.0, exportados do artefato `20261124T113116Z_66ff9703`. O identificador e o SHA-256 do artefato original estão em `src/lib/ssdc-model.mjs`. A classificação e as probabilidades dizem respeito à simulação com dados sintéticos e não têm validação clínica.

## Desenvolvimento

```sh
npm install
npm run dev
npm run build
npm test
```

Node 22. O Vite local não executa APIs serverless da Vercel. Testes de contrato usam um transporte de provedor simulado explicitamente, sem chamadas pagas. A geração com provedor real precisa ser verificada após configurar as credenciais; os testes não validam qualidade clínica do modelo.

## Dados e Supabase

Migrações existentes em `supabase/migrations`: estrutura multi-organização com 14 tabelas, RLS, casos clínicos e tabelas de agente. Elas não são aplicadas remotamente por este projeto. A interface não envia registros ao Supabase. Ver [docs/SUPABASE.md](docs/SUPABASE.md).

## Referências públicas

A coleta é organizada a partir do [WHO Emergency Care Toolkit](https://www.who.int/teams/integrated-health-services/clinical-services-and-systems/emergency-and-critical-care/emergency-care-toolkit) e da avaliação inicial ABCDE. Isso não constitui implementação ou validação da triagem IITT. As sugestões do LLM não usam busca de evidências; protocolos locais devem ser consultados pela equipe. Fontes técnicas e requisitos antes do uso real estão em docs/AGENT.md.
