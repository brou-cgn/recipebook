const test = require('node:test');
const assert = require('node:assert/strict');

const {createNutritionNormalizationUtils} = require('./nutritionNormalization');
const {GEMINI_MODEL} = require('./shared/geminiConfig');

function createFakeGoogleGenAI(handler) {
  return class FakeGoogleGenAI {
    constructor({apiKey}) {
      this.apiKey = apiKey;
    }

    get models() {
      return {
        generateContent: async ({contents}) => ({
          text: await handler({prompt: contents, apiKey: this.apiKey}),
        }),
      };
    }
  };
}

async function normalizeWithFallback(utils, ingredientStr) {
  try {
    const parsed = await utils.normalizeIngredientWithGemini(ingredientStr);
    if (parsed) {
      return parsed;
    }
  } catch (error) {
    return utils.parseIngredientForNutrition(ingredientStr);
  }

  return utils.parseIngredientForNutrition(ingredientStr);
}

test('normalizeIngredientWithGemini returns structured canonical data on success', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => JSON.stringify({
    amount: 2,
    unit: 'EL',
    amountInGrams: 30,
    canonicalNameDE: 'Olivenöl',
    canonicalNameEN: 'olive oil',
  }));

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await utils.normalizeIngredientWithGemini('2 EL Olivenöl, kaltgepresst');

  assert.deepEqual(result, {
    amountG: 30,
    name: 'Olivenöl',
    searchName: 'olive oil',
  });
});

test('normalizeIngredientWithGemini falls back to regex parsing when Gemini throws', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => {
    throw new Error('rate limit');
  });

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await normalizeWithFallback(utils, '2 EL Olivenöl, kaltgepresst');

  assert.deepEqual(result, {
    amountG: 30,
    name: 'Olivenöl, kaltgepresst',
  });
});

test('normalizeIngredientWithGemini falls back to regex parsing on invalid JSON', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => 'not valid json');

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await normalizeWithFallback(utils, '500 g Mehl');

  assert.deepEqual(result, {
    amountG: 500,
    name: 'Mehl',
  });
});

test('parseIngredientForNutrition removes unknown unit token from ingredient name', () => {
  const utils = createNutritionNormalizationUtils();

  const result = utils.parseIngredientForNutrition('1 Schuss Apfelessig');

  assert.deepEqual(result, {
    amountG: 100,
    name: 'Apfelessig',
  });
});

test('isSimpleIngredient returns true for simple quantity-unit ingredients', () => {
  const utils = createNutritionNormalizationUtils();

  assert.equal(utils.isSimpleIngredient('80 g Zucker'), true);
  assert.equal(utils.isSimpleIngredient('6 Prisen Salz'), true);
});

test('isSimpleIngredient returns false for ingredients with modifiers', () => {
  const utils = createNutritionNormalizationUtils();

  assert.equal(utils.isSimpleIngredient('2 EL Olivenöl, kaltgepresst, bio'), false);
});

test('normalizeIngredientWithGemini returns null without an API key', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => JSON.stringify({
    amount: 1,
    unit: 'Prise',
    amountInGrams: 1,
    canonicalNameDE: 'Salz',
    canonicalNameEN: 'salt',
  }));

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {},
  });

  const result = await utils.normalizeIngredientWithGemini('1 Prise Salz');

  assert.equal(result, null);
});

test('normalizeIngredientWithGemini uses the configured model without sampling parameters', async () => {
  let modelName;
  let generationConfig;
  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: class FakeGoogleGenAI {
      get models() {
        return {
          generateContent: async (request) => {
            modelName = request.model;
            generationConfig = request.config;
            return {text: JSON.stringify({
                amountInGrams: 1,
                canonicalNameDE: 'Salz',
                canonicalNameEN: 'salt',
              })};
          },
        };
      }
    },
    env: {GEMINI_API_KEY: 'test-key'},
  });

  await utils.normalizeIngredientWithGemini('1 Prise Salz');

  assert.equal(modelName, GEMINI_MODEL);
  // Tech-Check F29: Denkstufe ausdrücklich, keine Sampling-Parameter
  assert.deepEqual(generationConfig, {responseMimeType: 'application/json', thinkingConfig: {thinkingLevel: 'MINIMAL'}});
});

test('normalizeIngredientWithGemini handles typical German ingredient strings', async () => {
  const responses = new Map([
    ['500 g Mehl', {
      amount: 500,
      unit: 'g',
      amountInGrams: 500,
      canonicalNameDE: 'Mehl',
      canonicalNameEN: 'wheat flour',
    }],
    ['2 EL Olivenöl', {
      amount: 2,
      unit: 'EL',
      amountInGrams: 30,
      canonicalNameDE: 'Olivenöl',
      canonicalNameEN: 'olive oil',
    }],
    ['4 Eier', {
      amount: 4,
      unit: null,
      amountInGrams: 240,
      canonicalNameDE: 'Ei',
      canonicalNameEN: 'egg',
    }],
    ['1 Prise Salz', {
      amount: 1,
      unit: 'Prise',
      amountInGrams: 1,
      canonicalNameDE: 'Salz',
      canonicalNameEN: 'salt',
    }],
    ['1 Bund Petersilie', {
      amount: 1,
      unit: 'Bund',
      amountInGrams: 30,
      canonicalNameDE: 'Petersilie',
      canonicalNameEN: 'parsley',
    }],
    ['200 ml Sahne', {
      amount: 200,
      unit: 'ml',
      amountInGrams: 200,
      canonicalNameDE: 'Sahne',
      canonicalNameEN: 'heavy cream',
    }],
  ]);

  const FakeGoogleGenAI = createFakeGoogleGenAI(async ({prompt}) => {
    const ingredient = [...responses.keys()]
        .find((entry) => prompt.includes(JSON.stringify(entry)));
    if (!ingredient) {
      throw new Error('Unexpected prompt');
    }
    return JSON.stringify(responses.get(ingredient));
  });

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  for (const [ingredient, expected] of responses.entries()) {
    const result = await utils.normalizeIngredientWithGemini(ingredient);
    assert.deepEqual(result, {
      amountG: expected.amountInGrams,
      name: expected.canonicalNameDE,
      searchName: expected.canonicalNameEN,
    });
  }
});

test('estimateNutritionWithGemini returns full nutrition object on valid Gemini JSON', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => JSON.stringify({
    kalorien: 884,
    protein: 0,
    fett: 100,
    kohlenhydrate: 0,
    zucker: 0,
    ballaststoffe: 0,
    salz: 0,
  }));

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await utils.estimateNutritionWithGemini('2 EL Olivenöl', {
    amountG: 30,
    name: 'Olivenöl',
    searchName: 'olive oil',
  });

  assert.deepEqual(result, {
    per100g: {
      kalorien: 884,
      protein: 0,
      fett: 100,
      kohlenhydrate: 0,
      zucker: 0,
      ballaststoffe: 0,
      salz: 0,
    },
    amountG: 30,
    name: 'Olivenöl',
    confidence: null,
  });
});

test('estimateNutritionWithGemini returns null on invalid Gemini JSON', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => 'not valid json');

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await utils.estimateNutritionWithGemini('500 g Mehl', {
    amountG: 500,
    name: 'Mehl',
    searchName: 'wheat flour',
  });

  assert.equal(result, null);
});

test('estimateNutritionWithGemini returns null without an API key', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => JSON.stringify({
    kalorien: 364,
    protein: 10,
    fett: 1,
    kohlenhydrate: 76,
    zucker: 1,
    ballaststoffe: 3,
    salz: 0,
  }));

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {},
  });

  const result = await utils.estimateNutritionWithGemini('500 g Mehl', {
    amountG: 500,
    name: 'Mehl',
    searchName: 'wheat flour',
  });

  assert.equal(result, null);
});

test('estimateNutritionWithGemini returns null when Gemini returns null', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => 'null');

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await utils.estimateNutritionWithGemini('Unbekannte Zutat', {
    amountG: 100,
    name: 'Unbekannte Zutat',
    searchName: 'unknown ingredient',
  });

  assert.equal(result, null);
});

test('estimateNutritionWithGemini uses the configured model without sampling parameters', async () => {
  let modelName;
  let generationConfig;
  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: class FakeGoogleGenAI {
      get models() {
        return {
          generateContent: async (request) => {
            modelName = request.model;
            generationConfig = request.config;
            return {text: JSON.stringify({
                kalorien: 0,
                protein: 0,
                fett: 0,
                kohlenhydrate: 0,
                zucker: 0,
                ballaststoffe: 0,
                salz: 0,
              })};
          },
        };
      }
    },
    env: {GEMINI_API_KEY: 'test-key'},
  });

  await utils.estimateNutritionWithGemini('1 Prise Salz', {
    amountG: 1,
    name: 'Salz',
    searchName: 'salt',
  });

  assert.equal(modelName, GEMINI_MODEL);
  // Tech-Check F29: Denkstufe ausdrücklich, keine Sampling-Parameter
  assert.deepEqual(generationConfig, {responseMimeType: 'application/json', thinkingConfig: {thinkingLevel: 'MINIMAL'}});
});

test('estimateNutritionWithGemini maps null nutrient fields to zero', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => JSON.stringify({
    kalorien: 21,
    protein: null,
    fett: 0,
    kohlenhydrate: 0.9,
    zucker: null,
    ballaststoffe: null,
    salz: 0,
  }));

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await utils.estimateNutritionWithGemini('1 Schuss Apfelessig', {
    amountG: 100,
    name: 'Apfelessig',
    searchName: 'apple cider vinegar',
  });

  assert.deepEqual(result, {
    per100g: {
      kalorien: 21,
      protein: 0,
      fett: 0,
      kohlenhydrate: 0.9,
      zucker: 0,
      ballaststoffe: 0,
      salz: 0,
    },
    amountG: 100,
    name: 'Apfelessig',
    confidence: null,
  });
});

test('estimateNutritionWithGemini retries once after timeout and reuses the same model', async () => {
  let createModelCalls = 0;
  let generateContentCalls = 0;
  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: class {},
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await utils.estimateNutritionWithGemini('1 TL Zwiebelpulver', {
    amountG: 5,
    name: 'Zwiebelpulver',
    searchName: 'onion powder',
  }, {
    createModel: () => {
      createModelCalls++;
      return {
        generateContent: async () => {
          generateContentCalls++;
          if (generateContentCalls === 1) {
            throw new Error('Gemini normalization timeout');
          }
          return {
            response: {
              text: async () => JSON.stringify({
                kalorien: 341,
                protein: 10,
                fett: 1,
                kohlenhydrate: 79,
                zucker: 38,
                ballaststoffe: 15,
                salz: 0.2,
              }),
            },
          };
        },
      };
    },
    retryDelayMs: 0,
  });

  assert.equal(createModelCalls, 1);
  assert.equal(generateContentCalls, 2);
  assert.deepEqual(result, {
    per100g: {
      kalorien: 341,
      protein: 10,
      fett: 1,
      kohlenhydrate: 79,
      zucker: 38,
      ballaststoffe: 15,
      salz: 0.2,
    },
    amountG: 5,
    name: 'Zwiebelpulver',
    confidence: null,
  });
});

test('generateSearchTermWithGemini returns search term on success', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => JSON.stringify({
    searchTerm: 'olive oil',
  }));

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await utils.generateSearchTermWithGemini('dummy-olivenoel', 'Öle', 'Fette');

  assert.equal(result, 'olive oil');
});

test('generateSearchTermWithGemini returns null on invalid JSON', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => 'not valid json');

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await utils.generateSearchTermWithGemini('dummy-mehl', 'Getreide', 'Mehlprodukte');

  assert.equal(result, null);
});

test('generateSearchTermWithGemini returns null without an API key', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => JSON.stringify({
    searchTerm: 'wheat flour',
  }));

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {},
  });

  const result = await utils.generateSearchTermWithGemini('dummy-mehl', 'Getreide', 'Mehlprodukte');

  assert.equal(result, null);
});

test('estimateNutritionWithGemini parses valid confidence field from Gemini response', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => JSON.stringify({
    kalorien: 364,
    protein: 10,
    fett: 1,
    kohlenhydrate: 76,
    zucker: 1,
    ballaststoffe: 3,
    salz: 0,
    confidence: 'high',
  }));

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await utils.estimateNutritionWithGemini('500 g Mehl', {
    amountG: 500,
    name: 'Mehl',
    searchName: 'wheat flour',
  });

  assert.equal(result?.confidence, 'high');
});

test('estimateNutritionWithGemini normalizes confidence to lowercase', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => JSON.stringify({
    kalorien: 364,
    protein: 10,
    fett: 1,
    kohlenhydrate: 76,
    zucker: 1,
    ballaststoffe: 3,
    salz: 0,
    confidence: 'Medium',
  }));

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await utils.estimateNutritionWithGemini('500 g Mehl', {
    amountG: 500,
    name: 'Mehl',
    searchName: 'wheat flour',
  });

  assert.equal(result?.confidence, 'medium');
});

test('estimateNutritionWithGemini returns null confidence for invalid confidence value', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => JSON.stringify({
    kalorien: 364,
    protein: 10,
    fett: 1,
    kohlenhydrate: 76,
    zucker: 1,
    ballaststoffe: 3,
    salz: 0,
    confidence: 'unknown',
  }));

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await utils.estimateNutritionWithGemini('500 g Mehl', {
    amountG: 500,
    name: 'Mehl',
    searchName: 'wheat flour',
  });

  assert.equal(result?.confidence, null);
});

test('estimateNutritionWithGemini handles partial null nutrient fields with confidence without crashing', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => JSON.stringify({
    kalorien: 52,
    protein: null,
    fett: 0.2,
    kohlenhydrate: 14,
    zucker: null,
    ballaststoffe: null,
    salz: null,
    confidence: 'low',
  }));

  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });

  const result = await utils.estimateNutritionWithGemini('1 Apfel', {
    amountG: 100,
    name: 'Apfel',
    searchName: 'apple',
  });

  assert.ok(result !== null);
  assert.equal(result?.confidence, 'low');
  assert.equal(result?.per100g.kalorien, 52);
  assert.equal(result?.per100g.protein, 0);
  assert.equal(result?.per100g.zucker, 0);
});

test('generateSearchTermWithGemini meldet den Fehlergrund über onError', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => {
    throw new Error('429 RESOURCE_EXHAUSTED: quota exceeded');
  });
  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });
  const reasons = [];
  const originalError = console.error;
  console.error = () => {};
  try {
    const result = await utils.generateSearchTermWithGemini('dummy-mehl', '', '', {
      onError: (reason) => reasons.push(reason),
    });
    assert.equal(result, null);
  } finally {
    console.error = originalError;
  }
  assert.deepEqual(reasons, ['429 RESOURCE_EXHAUSTED: quota exceeded']);
});

test('generateSearchTermWithGemini meldet einen fehlenden API-Key über onError', async () => {
  const utils = createNutritionNormalizationUtils({GoogleGenAI: createFakeGoogleGenAI(async () => '{}'), env: {}});
  const reasons = [];
  await utils.generateSearchTermWithGemini('dummy-mehl', '', '', {onError: (r) => reasons.push(r)});
  assert.deepEqual(reasons, ['kein Gemini-API-Key konfiguriert']);
});

test('estimateNutritionWithGemini meldet API-Fehler über onError', async () => {
  const FakeGoogleGenAI = createFakeGoogleGenAI(async () => {
    throw new Error('API key not valid');
  });
  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: FakeGoogleGenAI,
    env: {GEMINI_API_KEY: 'test-key'},
  });
  const reasons = [];
  const originalError = console.error;
  console.error = () => {};
  try {
    const result = await utils.estimateNutritionWithGemini('Lebkuchengewürz', {amountG: 100, name: 'lebkuchengewuerz'}, {
      onError: (reason) => reasons.push(reason),
    });
    assert.equal(result, null);
  } finally {
    console.error = originalError;
  }
  assert.deepEqual(reasons, ['API key not valid']);
});

test('der SDK-Client fragt v1beta an, sonst lehnt Gemini den JSON-Modus ab (Tech-Check F22)', async () => {
  let constructorOptions;
  const utils = createNutritionNormalizationUtils({
    GoogleGenAI: class FakeGoogleGenAI {
      constructor(options) {
        constructorOptions = options;
      }
      get models() {
        return {generateContent: async () => ({text: JSON.stringify({searchTerm: 'gingerbread spice'})})};
      }
    },
    env: {GEMINI_API_KEY: 'test-key'},
  });

  await utils.generateSearchTermWithGemini('lebkuchengewuerz', '', '');

  assert.equal(constructorOptions.apiVersion, 'v1beta');
});

test('mit dem echten @google/genai geht der JSON-Aufruf an /v1beta/', async () => {
  const {GoogleGenAI} = require('@google/genai');
  const originalFetch = global.fetch;
  const urls = [];
  global.fetch = async (input) => {
    urls.push(String(input?.url || input));
    return new Response(JSON.stringify({
      candidates: [{content: {role: 'model', parts: [{text: '{"searchTerm":"gingerbread spice"}'}]}}],
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  };
  try {
    const utils = createNutritionNormalizationUtils({GoogleGenAI, env: {GEMINI_API_KEY: 'test-key'}});
    const result = await utils.generateSearchTermWithGemini('lebkuchengewuerz', '', '');
    assert.equal(result, 'gingerbread spice');
  } finally {
    global.fetch = originalFetch;
  }
  assert.equal(urls.length, 1);
  assert.ok(urls[0].includes(`/v1beta/models/${GEMINI_MODEL}:generateContent`), urls[0]);
});
