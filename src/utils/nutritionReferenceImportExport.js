import {
  NUTRITION_REFERENCE_BOOLEAN_FIELDS,
  parseNutritionReferenceSynonyms,
  parseNutritionReferencePossibleUnits,
  parseNutritionReferenceStatus,
} from './nutritionReferenceUtils';

const CSV_HEADERS = [
  'ingredientID',
  'Anzeigename',
  'nutritionFamily',
  'seasonalFamily',
  'category',
  'Status',
  ...NUTRITION_REFERENCE_BOOLEAN_FIELDS,
  'synonyms',
  'possibleUnits',
  'defaultAmountG',
];

const escapeCsvValue = (value) => {
  if (value == null) return '';
  const text = String(value);
  if (/[;"\n\r,]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
};

export function createNutritionReferenceCsv(rows = []) {
  const header = CSV_HEADERS.join(';');
  const body = rows.map((row) => (
    CSV_HEADERS.map((field) => {
      if (field === 'synonyms') {
        const synonyms = parseNutritionReferenceSynonyms(row);
        return escapeCsvValue(synonyms.join('|'));
      }
      if (field === 'possibleUnits') {
        const units = parseNutritionReferencePossibleUnits(row);
        return escapeCsvValue(units.join(';'));
      }
      if (NUTRITION_REFERENCE_BOOLEAN_FIELDS.includes(field)) {
        if (row[field] === true) return 'true';
        if (row[field] === false) return 'false';
        return '';
      }
      if (field === 'Anzeigename') {
        return escapeCsvValue(row.displayName || '');
      }
      if (field === 'Status') {
        return escapeCsvValue(parseNutritionReferenceStatus(row));
      }
      return escapeCsvValue(row[field] ?? '');
    }).join(';')
  ));

  return `\uFEFF${[header, ...body].join('\n')}`;
}
