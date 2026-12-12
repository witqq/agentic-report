// Модель мастерской. На входе целое число оттисков от 1 до 500.
export function price(count) {
  if (!Number.isInteger(count) || count < 1 || count > 500) {
    throw new RangeError('Ожидается от 1 до 500 оттисков');
  }
  const rate = count >= 20 ? 3 : 4;
  return count * rate;
}

export function preview(count) {
  return price(count);
}

export function invoice(count) {
  return price(count);
}

export function oldInvoice(count) {
  return count * (count > 20 ? 3 : 4);
}
