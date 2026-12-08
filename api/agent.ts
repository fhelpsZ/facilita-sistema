import { getVercelOidcToken } from '@vercel/oidc';
import { handleEmergency } from '../server/emergency-agent.mjs';

export const config = { maxDuration: 60 };

export default async function handler(req: any, res: any) {
  let oidcToken;
  if (process.env.AGENT_ENABLED === 'true' && !process.env.GROQ_API_KEY && !process.env.AI_GATEWAY_API_KEY) {
    try {
      oidcToken = await getVercelOidcToken();
    } catch {
      // Local runs can use an explicit AI_GATEWAY_API_KEY.
    }
  }
  return handleEmergency(req, res, { oidcToken });
}
