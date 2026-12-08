# Conectar o Supabase futuramente

## Situação atual

Nenhum projeto remoto foi alterado. As migrations foram executadas e testadas em PostgreSQL embarcado, não em uma instância Supabase real. A UI opera apenas no modo demonstrativo. O cliente em `src/lib/supabase.ts` é uma base futura, sem consultas disparadas pela interface.

## Preparação

1. Criar projeto de desenvolvimento Supabase, confirmar região, backup e regras de acesso.
2. Instalar uma versão fixa da CLI oficial e conferir `supabase --help`. O changelog de 04/11/2026 anuncia CLI v3 com alvo local por padrão e confirmação para mudanças hospedadas; use a sintaxe da versão instalada. Não executar comandos de aplicação sem verificar o projeto/alvo.
3. Em ambiente local, executar `supabase start` e aplicar migrations com a CLI. Se usar Docker, é necessário runtime de containers. Este projeto usa um `config.toml` mínimo, sem signup público.
4. Conferir o SQL, aplicar primeiro no projeto de desenvolvimento e rodar novamente os testes RLS com usuários reais de cada papel. Use migrations na ordem numérica. Não editar migrations que já tenham sido aplicadas; crie uma nova.
5. Provisionar organizações e memberships por SQL administrativo ou backend autorizado. `supabase/bootstrap.example.sql` contém o modelo, sem dados ou IDs reais.
6. Adicionar `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`. Chaves secretas e service_role nunca vão no frontend ou em variáveis com prefixo VITE_.

## Integração de aplicação ainda necessária

- Login por Supabase Auth com acesso por convite, logout e tratamento de sessão expirada.
- Resolver organização ativa pelos vínculos no banco; nunca confiar em user_metadata ou num ID enviado pelo cliente para autorizar acesso.
- Substituir as operações `mutate` em `src/App.tsx` por uma camada de repositório remota, com paginação, erros, loading e refetch. Não misturar o repositório de demonstração com dados reais.
- Aplicar organização em todas as operações; RLS é a última barreira e permanece habilitada.
- Solicitações de medicamentos continuam como `medication_draft`; não habilitar prescrição só alterando status.
- Finalizar SOAP em operação transacional com `status='final'` e `finalized_at` no servidor. Correções são novos adendos, não alterações no registro finalizado.
- Regras de consulta/alteração são mais restritas para clínicos: edição apenas do autor. Revisões por outra pessoa e trabalho em equipe exigem um serviço explicitamente autorizado.
- Anexos não estão ativos. Antes de criar buckets, usar privados, políticas com organização, validação de MIME/tamanho e URLs assinadas de curta duração.
- Não há logs automáticos de leituras na API de dados. Se o requisito institucional exigir registro de acesso ao prontuário, implementar acesso via servidor e auditoria de leitura antes da ativação.

## Modelo e regras

- `organizations` + `memberships`: escopo e papel, com bootstrap reservado ao banco/backend.
- `patients`: dados cadastrais; `patient_history`: histórico clínico separado para impedir acesso da recepção.
- `appointments`: agenda por profissional; índice único impede início idêntico para o mesmo profissional. Sobreposição de intervalos ainda requer uma regra transacional ou exclusion constraint revisada.
- `encounters`: SOAP e autoria; evolução finalizada é imutável; integridade composta do paciente e da consulta.
- `triages`: sinais e prioridade manual, sem motor de classificação.
- `clinical_orders`: exames/encaminhamentos e rascunhos de medicamento. Revisão exige autor autenticado correspondente.
- `consent_records`: finalidade/base legal e versão de documento; não presume consentimento como única base legal.
- `knowledge_sources`: fontes com versão e aprovação, reservada ao backend.
- `audit_events`: auditoria de mutação, sem texto clínico nos eventos.
- `agent_runs` + `agent_suggestions`: somente leitura clínica via Data API; escrita via futuro serviço autorizado.

As funções SECURITY DEFINER são limitadas a `private.has_role` e `private.record_audit`, em schema não exposto, search_path vazio e EXECUTE revogado de PUBLIC. A função de papel exige auth.uid(). Nenhuma função privilegiada pública é criada.

## Antes de ativar

Testar acesso anônimo, usuário sem organização, usuário inativo, organização cruzada, recepção versus clínico, falsificação de autoria, alteração de UUIDs, evolução finalizada, reset de senha/sessão, restauração de backup e erros de rede. Rodar os advisors do Supabase. A configuração do frontend não implementa autorização por si só.

## Central de decisão clínica

A migration `20261104211401_clinical_decision_workspace.sql` adiciona `clinical_decisions`: queixa, história, exame, linha de avaliação, sinais em triestado, hipóteses com fundamentação, investigações, fontes, decisão, retorno, orientações, limitações, autoria e versão. Conteúdo clínico acessível só a médicos/enfermagem da organização; edição apenas do autor. Revisões concluídas são imutáveis. Ao conectar, mapear `DecisionCase` para os campos SQL (patientId → patient_id; actions → investigations; version → revision) e fazer a revisão por operação autenticada. A trigger valida os campos essenciais, hipóteses e limitações antes de marcar reviewed. O modo demonstrativo usa uma chave de sessionStorage separada `facilita-decisions-v1`; não envia casos ao servidor.
