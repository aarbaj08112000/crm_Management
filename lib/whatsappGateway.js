import { pool } from '@/lib/db';

const CONFIG_KEYS = [
  'WA_GATEWAY_URL',
  'WA_GATEWAY_API_KEY',
  'WA_GATEWAY_USER_ID',
  'WA_GATEWAY_ACCOUNT_ID',
];

let recordsEnsured = false;
let provisionInFlight = null;

export async function ensureGatewayConfigRecords() {
  if (recordsEnsured) return;
  await pool.query(
    `INSERT IGNORE INTO config_setting (name, title, value, description, type, company_id) VALUES
      ('WA_GATEWAY_URL', 'WhatsApp Gateway URL', ?, 'Base URL of the whatsapp-multitenant gateway server', 'input', 0),
      ('WA_GATEWAY_API_KEY', 'WhatsApp Gateway API Key', ?, 'API key (wak_...) generated for this CRM in whatsapp-multitenant', 'input', 0),
      ('WA_GATEWAY_USER_ID', 'WhatsApp Gateway User ID', ?, 'User ID in whatsapp-multitenant for this CRM', 'input', 0),
      ('WA_GATEWAY_ACCOUNT_ID', 'WhatsApp Gateway Account ID', ?, 'WhatsApp account UUID in whatsapp-multitenant for this CRM', 'input', 0)`,
    [
      process.env.WA_GATEWAY_URL || 'http://localhost:3001',
      process.env.WA_GATEWAY_API_KEY || '',
      process.env.WA_GATEWAY_USER_ID || '',
      process.env.WA_GATEWAY_ACCOUNT_ID || '',
    ]
  );
  recordsEnsured = true;
}

async function upsertConfigSetting(name, title, value, description) {
  await pool.query(
    `INSERT INTO config_setting (name, title, value, description, type, company_id)
     VALUES (?, ?, ?, ?, 'input', 0)
     ON DUPLICATE KEY UPDATE value = VALUES(value)`,
    [name, title, value ?? '', description]
  );
}

/**
 * Reads the 4 WA_GATEWAY_* records from config_setting table (falling back to .env).
 */
export async function getGatewayConfig() {
  const map = {};
  try {
    await ensureGatewayConfigRecords();
    const [rows] = await pool.query(
      'SELECT name, value FROM config_setting WHERE name IN (?, ?, ?, ?)',
      CONFIG_KEYS
    );
    for (const r of rows) {
      map[r.name] = r.value || '';
    }
  } catch (err) {
    console.error('Error reading config_setting for WA_GATEWAY:', err.message);
  }

  const baseUrl = (map.WA_GATEWAY_URL || process.env.WA_GATEWAY_URL || '').replace(/\/+$/, '');
  const apiKey = map.WA_GATEWAY_API_KEY || process.env.WA_GATEWAY_API_KEY || '';
  const userId = map.WA_GATEWAY_USER_ID || process.env.WA_GATEWAY_USER_ID || '';
  const accountId = map.WA_GATEWAY_ACCOUNT_ID || process.env.WA_GATEWAY_ACCOUNT_ID || '';

  return { baseUrl, apiKey, userId, accountId };
}

export async function saveGatewayConfig({ gatewayUrl, apiKey, userId, accountId }) {
  await ensureGatewayConfigRecords();

  if (gatewayUrl !== undefined) {
    const cleanUrl = String(gatewayUrl).trim().replace(/\/+$/, '');
    await upsertConfigSetting(
      'WA_GATEWAY_URL',
      'WhatsApp Gateway URL',
      cleanUrl,
      'Base URL of the whatsapp-multitenant gateway server'
    );
  }
  if (apiKey !== undefined && apiKey !== '') {
    await upsertConfigSetting(
      'WA_GATEWAY_API_KEY',
      'WhatsApp Gateway API Key',
      String(apiKey).trim(),
      'API key (wak_...) generated for this CRM in whatsapp-multitenant'
    );
  }
  if (userId !== undefined) {
    await upsertConfigSetting(
      'WA_GATEWAY_USER_ID',
      'WhatsApp Gateway User ID',
      String(userId).trim(),
      'User ID in whatsapp-multitenant for this CRM'
    );
  }
  if (accountId !== undefined) {
    await upsertConfigSetting(
      'WA_GATEWAY_ACCOUNT_ID',
      'WhatsApp Gateway Account ID',
      String(accountId).trim(),
      'WhatsApp account UUID in whatsapp-multitenant for this CRM'
    );
  }

  return getGatewayConfig();
}

export async function updateGatewayRuntime({ userId, accountId }) {
  try {
    await ensureGatewayConfigRecords();
    if (userId) {
      await upsertConfigSetting(
        'WA_GATEWAY_USER_ID',
        'WhatsApp Gateway User ID',
        String(userId).trim(),
        'User ID in whatsapp-multitenant for this CRM'
      );
    }
    if (accountId) {
      await upsertConfigSetting(
        'WA_GATEWAY_ACCOUNT_ID',
        'WhatsApp Gateway Account ID',
        String(accountId).trim(),
        'WhatsApp account UUID in whatsapp-multitenant for this CRM'
      );
    }
  } catch (err) {
    console.error('Error updating WA_GATEWAY runtime in config_setting:', err.message);
  }
}

export async function provisionGatewayAccount(nameOverride, force = false) {
  if (provisionInFlight) return provisionInFlight;
  provisionInFlight = (async () => {
    const cfg = await getGatewayConfig();
    if (cfg.apiKey && !force) {
      return { ok: true, status: 200, payload: { success: true, data: { user_id: cfg.userId, account_id: cfg.accountId, status: 'connecting' } } };
    }
    const baseUrl = cfg.baseUrl;
    if (!baseUrl) {
      return {
        ok: false,
        status: 400,
        payload: {
          success: false,
          error: {
            code: 'GATEWAY_URL_REQUIRED',
            message: 'WA_GATEWAY_URL is not set in config_setting. Please enter and save the Gateway URL.',
          },
        },
      };
    }

    const secret = process.env.WA_GATEWAY_PROVISION_SECRET || '';
    let crmCode = '';
    let companyName = '';
    try {
      const [cs] = await pool.query('SELECT company_code, company_name FROM company_settings LIMIT 1');
      crmCode = cs?.[0]?.company_code || '';
      companyName = cs?.[0]?.company_name || '';
    } catch {}
    const crmName = nameOverride || companyName || process.env.NEXT_PUBLIC_SYSTEM_NAME || 'CRM WhatsApp';

    try {
      const res = await fetch(`${baseUrl}/api/v1/public/provision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(secret ? { 'x-provision-secret': secret } : {}),
        },
        body: JSON.stringify({ name: crmName, crm_code: crmCode }),
        cache: 'no-store',
      });

      const payload = await res.json().catch(() => ({
        success: false,
        error: { code: 'INVALID_JSON', message: `Gateway returned status ${res.status}` },
      }));

      if (!res.ok || payload.success === false || !payload.data?.api_key) {
        return { ok: false, status: res.status, payload };
      }

      const d = payload.data;
      await saveGatewayConfig({
        gatewayUrl: baseUrl,
        apiKey: d.api_key,
        userId: String(d.user_id),
        accountId: d.account_id,
      });

      return { ok: true, status: res.status, payload };
    } catch (err) {
      return {
        ok: false,
        status: 502,
        payload: {
          success: false,
          error: {
            code: 'GATEWAY_UNREACHABLE',
            message: err?.message || 'Unable to reach WhatsApp gateway for provisioning',
          },
        },
      };
    }
  })().finally(() => {
    provisionInFlight = null;
  });
  return provisionInFlight;
}

export async function gatewayFetch(endpoint, options = {}) {
  const { baseUrl, apiKey, userId } = await getGatewayConfig();

  if (!baseUrl || !apiKey) {
    return {
      ok: false,
      status: 400,
      payload: {
        success: false,
        error: {
          code: 'GATEWAY_NOT_CONFIGURED',
          message: 'WA_GATEWAY_URL and WA_GATEWAY_API_KEY are not configured yet.',
        },
      },
    };
  }

  const url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const headers = {
    'Content-Type': 'application/json',
    'x-api-key': apiKey,
    ...(userId ? { 'x-user-id': userId } : {}),
    ...(options.headers || {}),
  };

  try {
    const res = await fetch(url, {
      ...options,
      headers,
      cache: 'no-store',
    });
    const payload = await res.json().catch(() => ({
      success: false,
      error: { code: 'INVALID_JSON', message: `Gateway returned status ${res.status}` },
    }));
    return { ok: res.ok && payload.success !== false, status: res.status, payload };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      payload: {
        success: false,
        error: {
          code: 'GATEWAY_UNREACHABLE',
          message: err?.message || 'Unable to reach WhatsApp gateway',
        },
      },
    };
  }
}
