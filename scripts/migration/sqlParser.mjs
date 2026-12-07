import { createHash } from 'node:crypto';

const ALLOWED_TABLES = new Set([
  'Users',
  'Categories',
  'Restaurants',
  'Foods',
  'Orders',
  'OrderDetails',
]);

function splitTopLevelCsv(text) {
  const values = [];
  let current = '';
  let inString = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (ch === "'" && text[i + 1] === "'") {
        current += "''";
        i += 1;
      } else if (ch === "'") {
        current += ch;
        inString = false;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === "'") {
      inString = true;
      current += ch;
    } else if (ch === ',') {
      values.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) values.push(current.trim());
  return values;
}

function parseSqlLiteral(raw) {
  const token = raw.trim();
  if (/^NULL$/i.test(token)) return null;
  if (/^N'(.*)'$/s.test(token)) {
    const inner = token.slice(2, -1);
    return inner.replace(/''/g, "'");
  }
  if (/^'(.*)'$/s.test(token)) {
    const inner = token.slice(1, -1);
    return inner.replace(/''/g, "'");
  }
  if (/^-?\d+(\.\d+)?$/.test(token)) {
    return Number(token);
  }
  throw new Error(`Unsupported SQL literal token: ${token.slice(0, 32)}`);
}

export function parseSqlTimestampUtc(raw) {
  if (raw == null) return null;
  if (raw instanceof Date) return raw;
  const text = String(raw).trim();
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?)(Z)?$/.exec(text);
  if (!match) {
    throw new Error(`Invalid SQL datetime format: ${text}`);
  }
  const iso = `${match[1]}T${match[2]}Z`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid SQL datetime value: ${text}`);
  }
  return parsed;
}

export function* paginateRecords(rows, pageSize = 10) {
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new Error('pageSize must be a positive integer');
  }
  for (let offset = 0; offset < rows.length; offset += pageSize) {
    yield {
      pageIndex: Math.floor(offset / pageSize),
      offset,
      rows: rows.slice(offset, offset + pageSize),
    };
  }
}

export function parseSqlSnapshot(sqlText) {
  if (typeof sqlText !== 'string' || !sqlText.trim()) {
    throw new Error('SQL snapshot content is empty');
  }
  const sourceSha256 = createHash('sha256').update(sqlText, 'utf8').digest('hex');
  const generatedMatch = /--\s*Generated on:\s*([^\r\n]+)/i.exec(sqlText);
  const generatedAt = generatedMatch ? generatedMatch[1].trim() : null;

  const tables = {
    Users: [],
    Categories: [],
    Restaurants: [],
    Foods: [],
    Orders: [],
    OrderDetails: [],
  };

  const insertRegex = /^INSERT\s+INTO\s+(?:dbo\.)?\[?([A-Za-z0-9_]+)\]?\s*\(([^)]+)\)\s+VALUES\s*\((.+)\);?\s*$/gim;
  let match;
  while ((match = insertRegex.exec(sqlText)) !== null) {
    const [, tableName, rawCols, rawVals] = match;
    if (!ALLOWED_TABLES.has(tableName)) continue;
    const columns = splitTopLevelCsv(rawCols).map(col => col.replace(/^\[|\]$/g, '').trim());
    const rawValues = splitTopLevelCsv(rawVals);
    if (columns.length !== rawValues.length) {
      throw new Error(`Column/value count mismatch in table ${tableName}`);
    }
    const row = {};
    for (let i = 0; i < columns.length; i += 1) {
      row[columns[i]] = parseSqlLiteral(rawValues[i]);
    }
    if (tableName === 'Users') {
      // Strip PII, bcrypt hashes, OTPs, and private addresses immediately at parse boundary.
      tables.Users.push({
        id: row.id,
        role: row.role ?? 'user',
        isVerified: Boolean(row.is_verified),
      });
    } else if (tableName === 'Orders') {
      // Redact delivery_address immediately at parse boundary so raw PII never enters memory logs or manifests.
      tables.Orders.push({
        ...row,
        hasDeliveryAddress: Boolean(row.delivery_address && String(row.delivery_address).trim()),
        delivery_address: null,
      });
    } else {
      tables[tableName].push(row);
    }
  }

  return {
    sourceSha256,
    generatedAt,
    tables,
  };
}
