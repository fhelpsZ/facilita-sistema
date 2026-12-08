export type Intake = Record<string, string>;
export type Analysis = {
  synthesis: string; alerts: string[];
  risk: {priority:'red'|'orange'|'yellow'|'green'|'blue'|'undetermined'; reason:string};
  hypotheses: {title:string; supporting:string; conflicting:string; toClarify:string}[];
  missingData: string[]; investigation: string[]; nextSteps:string[]; limitations:string[];
};
export type AnalysisResult = {
  status:'review_required'; requestId:string; generatedAt:string; model:string;
  promptVersion:string; language?:string; requiresProfessionalReview:true; analysis:Analysis;
};
export async function generateEmergencyAnalysis(intake:Intake, synthetic:boolean, signal:AbortSignal):Promise<AnalysisResult> {
  const session = await fetch('/api/agent', {signal,cache:'no-store'});
  const authorization = await session.json();
  if (!session.ok || !authorization.accessToken) throw new Error('A avaliação está indisponível. Tente novamente.');
  const response = await fetch('/api/agent', {method:'POST',signal, headers:{'Content-Type':'application/json',Authorization:`Bearer ${authorization.accessToken}`},body:JSON.stringify({intake,synthetic})});
  const body = await response.json().catch(()=>null);
  if (!response.ok) throw new Error(body?.message || 'O serviço de IA não está disponível. Tente novamente.');
  return body;
}

