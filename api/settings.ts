import type { IncomingMessage, ServerResponse } from 'http';
import {
  getFirestoreDoc,
  isAuthorizedAdminRequest,
  normalizePhoneShared,
  patchFirestoreDoc,
  readBodyJson,
  sendJson,
  setCorsHeaders,
  sha256HexNode
} from './_shared.ts';

function redactPublicSettings(s: any) {
  const {
    adminPhone: _ap,
    adminPassword: _apw,
    adminPhoneHash: _aph,
    adminPasswordHash: _apwh,
    ...safe
  } = s || {};
  return safe;
}

export default async function handler(req: IncomingMessage & { method?: string; body?: any }, res: ServerResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const settingsDoc = (await getFirestoreDoc('appConfig', 'settings')) || {};

  if (req.method === 'GET') {
    const safeSettings = redactPublicSettings(settingsDoc);
    const bodyStr = JSON.stringify({ success: true, settings: safeSettings });
    const etag = `W/"set-${Number(settingsDoc?.updatedAt || 0)}-${bodyStr.length}"`;
    res.setHeader('Cache-Control', 'public, max-age=3, stale-while-revalidate=5');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) {
      res.statusCode = 304;
      res.end();
      return;
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(bodyStr);
    return;
  }

  if (req.method === 'POST') {
    if (!isAuthorizedAdminRequest(req, settingsDoc)) {
      return sendJson(res, 403, { success: false, message: 'Admin authorization required' });
    }
    const body = await readBodyJson(req);
    const incoming = { ...(body?.settings || {}) };
    const rootNewPhone = body?.newAdminPhone ? String(body.newAdminPhone).trim() : '';
    const rootNewPass = body?.newAdminPassword ? String(body.newAdminPassword).trim() : '';
    const phoneCandidate = rootNewPhone || (incoming.adminPhone ? String(incoming.adminPhone).trim() : '');
    const passCandidate = rootNewPass || (incoming.adminPassword ? String(incoming.adminPassword).trim() : '');

    if (phoneCandidate) {
      const norm = normalizePhoneShared(phoneCandidate);
      if (norm) {
        incoming.adminPhoneHash = sha256HexNode(norm);
        incoming.adminPhoneCustom = true;
      }
    }
    if (passCandidate && passCandidate.length >= 4) {
      incoming.adminPasswordHash = sha256HexNode(passCandidate);
      incoming.adminPasswordCustom = true;
    }
    delete incoming.adminPhone;
    delete incoming.adminPassword;
    delete incoming.carromForcedUids;

    const { carrom: _dropCarrom, ...cleanIncomingToggles } = incoming.sectionToggles || {};
    const nextSettings = {
      ...settingsDoc,
      ...incoming,
      ...(incoming.sectionToggles
        ? {
            sectionToggles: {
              ...(settingsDoc.sectionToggles || {}),
              ...cleanIncomingToggles
            }
          }
        : {}),
      updatedAt: Number(incoming.updatedAt || Date.now())
    };
    if (Array.isArray(nextSettings.games)) {
      nextSettings.games = nextSettings.games
        .filter(
          (g: any) =>
            g &&
            g.id !== 'game_ewi_roulette' &&
            g.slug !== 'ewi-roulette' &&
            g.id !== 'game_carrom' &&
            g.slug !== 'carrom'
        )
        .map((g: any) =>
          g.id === 'game_mines'
            ? { ...g, imageUrl: '/assets/aistudio/image_9134a507.png', category: 'Slots' }
            : g
        );
    }

    await patchFirestoreDoc('appConfig', 'settings', nextSettings);
    return sendJson(res, 200, { success: true, settings: redactPublicSettings(nextSettings) });
  }

  return sendJson(res, 405, { success: false, message: 'Method not allowed' });
}
