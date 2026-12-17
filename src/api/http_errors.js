class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

const NOT_FOUND = /не знайдено|не знайдена|не існує/i;
const CONFLICT = /вже |уже |конфлікт|одночасно/i;
const BAD_INPUT = /невірн|має бути|не може|некоректн|невідом|порожн|однаков|довшим|обов/i;

const PROGRAMMER_ERRORS = [TypeError, RangeError, ReferenceError, SyntaxError];

function toHttpError(e) {
  if (e instanceof HttpError) return e;

  if (e && typeof e.code === 'string' && /^P\d{4}$/.test(e.code)) {
    switch (e.code) {
      case 'P2002':
      case 'P2034':
        return new HttpError(409, 'Запис з такими даними вже існує або виник конфлікт змін');
      case 'P2025':
        return new HttpError(404, 'Запис не знайдено');
      case 'P2003':
      case 'P2004':
        return new HttpError(422, 'Дані порушують обмеження бази даних');
      default:
        return new HttpError(500, 'Внутрішня помилка сервера');
    }
  }

  const message = e && e.message ? String(e.message) : '';

  if (/check constraint/i.test(message)) {
    return new HttpError(422, 'Дані порушують обмеження бази даних');
  }

  if (!(e instanceof Error) || PROGRAMMER_ERRORS.some((C) => e instanceof C) || /^PrismaClient/.test(e.name || '')) {
    return new HttpError(500, 'Внутрішня помилка сервера');
  }

  if (NOT_FOUND.test(message)) return new HttpError(404, message);
  if (CONFLICT.test(message)) return new HttpError(409, message);
  if (BAD_INPUT.test(message)) return new HttpError(400, message);
  return new HttpError(422, message); 
}

module.exports = { HttpError, toHttpError };
