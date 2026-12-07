import { normalizePrefix } from './customerQueries';

const STOP_WORDS = new Set([
  'cho', 'toi', 'minh', 'ban', 'muon', 'can', 'tim', 'goi', 'dat', 'them', 'nhe', 'nha',
  'voi', 'cua', 'mot', 'hai', 'nguoi', 'suat', 'phan', 'mon', 'an', 'uong', 'ngon', 're',
  'nhanh', 'gi', 'nao', 'nay', 'hom', 'khong', 'co', 'va', 'hay', 'hoac', 'duoi', 'tren',
  'khoang', 'vnd', 'ngan', 'sach', 'tien', 'gia', 'thap', 'cao', 'nhieu', 'it',
  'for', 'and', 'the', 'with',
]);

const BILINGUAL_SYNONYMS = {
  ga: ['chicken', 'wings', 'nuggets', 'crispy'],
  bo: ['beef', 'burger', 'cheeseburger', 'whopper'],
  cay: ['spicy', 'hot', 'buffalo', 'chili'],
  phomai: ['cheese', 'cheeseburger', 'mozzarella', 'cheddar'],
  chay: ['veggie', 'vegetarian', 'salad', 'margherita'],
  rau: ['veggie', 'salad', 'garden', 'lettuce'],
  caphe: ['coffee', 'macchiato', 'latte', 'espresso', 'mocha', 'frappuccino', 'caramel'],
  tra: ['tea', 'matcha', 'lemon'],
  kem: ['ice', 'cream', 'sundae', 'scoop', 'chocolate', 'vanilla', 'strawberry'],
  nuoc: ['drink', 'cola', 'coke', 'soda', 'juice', 'lemonade', 'smoothie', 'milkshake', 'coffee', 'tea'],
  nuong: ['bbq', 'grilled', 'flame', 'roasted'],
  nam: ['mushroom', 'truffle'],
  khoai: ['fries', 'potato'],
  socola: ['chocolate', 'brownie', 'mocha', 'fudge'],
  dau: ['strawberry', 'berry'],
  xucxich: ['pepperoni', 'sausage', 'meat'],
  haisan: ['seafood', 'shrimp', 'tuna', 'salmon'],
  ngot: ['dessert', 'sweet', 'chocolate', 'caramel', 'brownie', 'sundae', 'cake', 'tiramisu'],
  com: ['rice'],
  mi: ['noodles', 'pasta'],
  chicken: ['ga'],
  beef: ['bo'],
  tea: ['tra'],
  rice: ['com'],
  noodles: ['mi'],
};

const PHRASE_SYNONYMS = {
  'pho mai': ['cheese', 'cheeseburger', 'mozzarella', 'cheddar'],
  'ca phe': ['coffee', 'macchiato', 'latte', 'espresso', 'mocha', 'frappuccino', 'caramel'],
  'tra sua': ['milk', 'tea', 'matcha', 'boba'],
  'trang mieng': ['dessert', 'cake', 'brownie', 'sundae', 'ice', 'cream', 'tiramisu'],
  'hai san': ['seafood', 'shrimp', 'tuna', 'salmon'],
  'xuc xich': ['pepperoni', 'sausage', 'meat'],
  'do uong': ['drink', 'coffee', 'tea', 'soda', 'cola', 'juice', 'milkshake', 'smoothie'],
  'banh mi': ['sandwich', 'burger'],
  'so co la': ['chocolate', 'brownie', 'mocha', 'fudge'],
};

function extractQuery(requestText) {
  const normalized = normalizePrefix(String(requestText ?? ''));
  if (!normalized) return { terms: [], phrases: [], synonyms: [] };
  const raw = normalized.split(' ').filter(Boolean);
  const terms = [...new Set(raw.filter(word => word.length >= 2 && !/^\d+$/.test(word) && !STOP_WORDS.has(word)))];
  const phrases = [];
  for (let i = 0; i < raw.length - 1; i += 1) {
    if (raw[i].length >= 2 && raw[i + 1].length >= 2) phrases.push(`${raw[i]} ${raw[i + 1]}`);
  }
  const synonyms = new Set();
  for (const term of terms) {
    for (const syn of BILINGUAL_SYNONYMS[term] ?? []) synonyms.add(syn);
  }
  for (const [phrase, mapped] of Object.entries(PHRASE_SYNONYMS)) {
    if (normalized.includes(phrase)) {
      for (const syn of mapped) synonyms.add(syn);
    }
  }
  return { terms, phrases: [...new Set(phrases)], synonyms: [...synonyms] };
}

function scoreFood(row, query) {
  if (!query.terms.length && !query.synonyms.length) return 0;
  const nameKey = normalizePrefix(row.name ?? '');
  const descKey = normalizePrefix(row.description ?? '');
  const catKey = normalizePrefix(row.categoryId ?? '');
  const nameTokens = new Set(nameKey.split(' ').filter(Boolean));
  const descTokens = new Set(descKey.split(' ').filter(Boolean));
  let score = 0;
  for (const term of query.terms) {
    if (nameTokens.has(term)) score += 4;
    else if (nameKey.includes(term)) score += 2;
    else if (descTokens.has(term) || catKey === term) score += 1;
  }
  for (const syn of query.synonyms) {
    if (nameTokens.has(syn)) score += 3;
    else if (nameKey.includes(syn)) score += 2;
    else if (descTokens.has(syn) || catKey === syn) score += 1;
  }
  for (const phrase of query.phrases) {
    if (nameKey.includes(phrase)) score += 5;
  }
  return score;
}

function cheapestRequiredOptions(food) {
  const groups = Array.isArray(food.optionGroups) ? food.optionGroups : [];
  const chosen = groups.flatMap(group => [...(group.options ?? [])]
    .sort((a, b) => (a.priceDeltaVnd ?? 0) - (b.priceDeltaVnd ?? 0) || String(a.id).localeCompare(String(b.id)))
    .slice(0, group.minSelections ?? 0));
  return {
    optionIds: chosen.map(o => o.id).sort(),
    optionNames: chosen.map(o => o.name),
    unitPriceVnd: chosen.reduce((sum, o) => sum + (o.priceDeltaVnd ?? 0), food.priceVnd),
  };
}

function tryBuild(ordered, input, preferVariety) {
  const lines = [];
  let remaining = input.diners;
  if (preferVariety && ordered.length > 1) {
    for (const food of ordered) {
      if (!remaining) break;
      lines.push({ food, quantity: 1, reason: food.match > 0 ? 'Khớp yêu cầu bạn nhập trong thực đơn quán.' : 'Gợi ý kết hợp thêm món còn suất trong thực đơn.' });
      remaining -= 1;
    }
    for (const line of lines) {
      if (!remaining) break;
      const room = line.food.availablePortions - line.quantity;
      if (room > 0) {
        const add = Math.min(remaining, room);
        line.quantity += add;
        remaining -= add;
      }
    }
  } else {
    for (const food of ordered) {
      if (!remaining) break;
      const quantity = Math.min(remaining, food.availablePortions);
      lines.push({ food, quantity, reason: food.match > 0 ? 'Khớp yêu cầu bạn nhập trong thực đơn quán.' : 'Chọn từ các món còn suất phù hợp trong thực đơn.' });
      remaining -= quantity;
    }
  }
  if (remaining !== 0) return null;
  let subtotalVnd = 0;
  const suggestions = lines.map(({ food, quantity, reason }) => {
    const lineTotalVnd = food.unitPriceVnd * quantity;
    subtotalVnd += lineTotalVnd;
    return {
      foodId: food.id,
      name: food.name,
      optionIds: food.optionIds,
      optionNames: food.optionNames,
      quantity,
      reason,
      unitPriceVnd: food.unitPriceVnd,
      lineTotalVnd,
    };
  });
  if (input.budgetVnd && subtotalVnd > input.budgetVnd) return null;
  return { suggestions, subtotalVnd };
}

export function refineFallbackMenu(rows, input, serverResult) {
  if (!serverResult || serverResult.generatedBy !== 'FALLBACK' || !Array.isArray(rows) || !rows.length) {
    return serverResult;
  }
  const query = extractQuery(input.requestText);
  const foods = rows
    .filter(row => row && row.active !== false && Number(row.availablePortions) > 0 && Number.isSafeInteger(row.priceVnd))
    .map(row => {
      const opt = cheapestRequiredOptions(row);
      return {
        ...row,
        ...opt,
        match: scoreFood(row, query),
      };
    })
    .filter(food => !input.budgetVnd || food.unitPriceVnd <= input.budgetVnd);

  if (!foods.length) return serverResult;

  const preferVariety = Array.isArray(input.preferences) && input.preferences.includes('VARIETY');
  const preferValue = Array.isArray(input.preferences) && input.preferences.includes('VALUE');
  const byMatch = [...foods].sort((a, b) => b.match - a.match || (preferValue ? a.unitPriceVnd - b.unitPriceVnd : (b.legacyRating ?? 0) - (a.legacyRating ?? 0)) || a.unitPriceVnd - b.unitPriceVnd);
  const byPrice = [...foods].sort((a, b) => a.unitPriceVnd - b.unitPriceVnd || b.match - a.match);

  const hasMatch = byMatch.some(food => food.match > 0);
  const strategies = hasMatch
    ? [
      () => tryBuild(byMatch, input, preferVariety),
      ...(preferVariety ? [() => tryBuild(byMatch, input, false)] : []),
      () => tryBuild(byPrice, input, false),
    ]
    : [
      () => tryBuild(preferValue ? byPrice : byMatch, input, preferVariety),
      () => tryBuild(byPrice, input, false),
    ];

  for (const run of strategies) {
    const built = run();
    if (built?.suggestions.length) {
      return {
        ...serverResult,
        suggestions: built.suggestions,
        subtotalVnd: built.subtotalVnd,
        explanation: hasMatch
          ? 'Đã chọn món khớp nhu cầu từ thực đơn đang bán của quán (chưa gồm phí giao).'
          : serverResult.explanation,
      };
    }
  }
  return serverResult;
}
