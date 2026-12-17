const { HttpError } = require('./http_errors');

const MAX_BODY_SIZE = 1024 * 1024; 

function readJsonBody(req, limit = MAX_BODY_SIZE) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooBig = false;

    req.on('data', (chunk) => {
      if (tooBig) return;
      size += chunk.length;
      if (size > limit) {
        tooBig = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (tooBig) return reject(new HttpError(413, 'Тіло запиту занадто велике'));
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (raw === '') return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new HttpError(400, 'Некоректний JSON у тілі запиту'));
      }
    });

    req.on('error', reject);
  });
}

function jsonReplacer(_key, value) {
  return typeof value === 'bigint' ? Number(value) : value;
}

function sendJson(res, status, body, extraHeaders = {}) {
  const payload = body === undefined ? '' : JSON.stringify(body, jsonReplacer);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    ...extraHeaders,
  });
  res.end(payload);
}

function requireObject(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Тіло запиту має бути JSON-об’єктом');
  }
  return body;
}

function positiveInt(value, name) {
  const str = String(value);
  if (!/^[1-9]\d*$/.test(str) || !Number.isSafeInteger(Number(str))) {
    throw new HttpError(400, `${name} має бути додатним цілим числом`);
  }
  return Number(str);
}

function optionalInt(value, name) {
  if (value === undefined || value === '') return undefined;
  if (!/^\d+$/.test(String(value)) || !Number.isSafeInteger(Number(value))) {
    throw new HttpError(400, `${name} має бути цілим невід’ємним числом`);
  }
  return Number(value);
}

function optionalDecimalString(value, name) {
  if (value === undefined || value === '') return undefined;
  if (!/^\d+(\.\d+)?$/.test(String(value))) {
    throw new HttpError(400, `${name} має бути невід’ємним числом`);
  }
  return String(value);
}

function optionalNumber(value, name) {
  const str = optionalDecimalString(value, name);
  return str === undefined ? undefined : Number(str);
}

function optionalBoolean(value, name) {
  if (value === undefined || value === '') return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new HttpError(400, `${name} має бути true або false`);
}

function optionalEnum(value, name, allowed) {
  if (value === undefined || value === '') return undefined;
  if (!allowed.includes(value)) {
    throw new HttpError(400, `${name} має бути одним із: ${allowed.join(', ')}`);
  }
  return value;
}

function requiredDate(value, name) {
  if (value === undefined || value === '') {
    throw new HttpError(400, `Параметр ${name} обов’язковий`);
  }
  const date = new Date(value);
  if (isNaN(date)) {
    throw new HttpError(400, `${name} має бути датою (наприклад 2026-01-01)`);
  }
  return date;
}

module.exports = {
  readJsonBody,
  sendJson,
  requireObject,
  positiveInt,
  optionalInt,
  optionalDecimalString,
  optionalNumber,
  optionalBoolean,
  optionalEnum,
  requiredDate,
  MAX_BODY_SIZE,
};
