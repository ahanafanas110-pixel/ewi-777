import type { IncomingMessage, ServerResponse } from 'http';
import { extractClientIpNode, isAdminIpAuthorized } from '../_shared';

export default async function handler(req: IncomingMessage & { method?: string; body?: any }, res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  const ip = extractClientIpNode(req);
  if (!isAdminIpAuthorized(ip)) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ success: false, message: 'Access restricted' }));
    return;
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  const nowMs = Date.now();
  res.end(
    JSON.stringify({
      success: true,
      detectedIp: ip,
      enteredAtMs: nowMs,
      enteredAt: new Date(nowMs).toLocaleString('en-GB'),
      logs: []
    })
  );
}
