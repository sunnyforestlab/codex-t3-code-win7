const record = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const strings = (value) => Array.isArray(value) && value.every((item) => typeof item === 'string');
const limits = ['minLength', 'maxLength', 'minimum', 'maximum', 'minItems', 'maxItems'];

function choices(schema) {
  if (strings(schema.enum)) {
    return schema.enum.map((value, index) => ({
      value, label: strings(schema.enumNames) ? schema.enumNames[index] ?? value : value,
    }));
  }
  const options = schema.oneOf ?? schema.anyOf;
  if (Array.isArray(options) && options.every((option) => typeof option?.const === 'string')) {
    return options.map((option) => ({
      value: option.const, label: typeof option.title === 'string' ? option.title : option.const,
    }));
  }
  return undefined;
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function validFormat(value, format) {
  switch (format) {
    case 'email': return /^[^\s@]+@[^\s@]+$/.test(value);
    case 'date': return validDate(value);
    case 'date-time':
      return validDate(value.slice(0, 10)) &&
        /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:(?:[0-5]\d|60)(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.test(value);
    case 'uri': {
      try { return !!new URL(value).protocol; } catch { return false; }
    }
    default: return true;
  }
}

export function validMcpField(field, value) {
  const within = (number, min, max) => (min == null || number >= min) && (max == null || number <= max);
  switch (field.type) {
    case 'string':
      return typeof value === 'string' &&
        within([...value].length, field.minLength, field.maxLength) &&
        (!field.options || field.options.some((option) => option.value === value)) &&
        validFormat(value, field.format);
    case 'boolean': return typeof value === 'boolean';
    case 'number':
    case 'integer':
      return Number.isFinite(value) && (field.type !== 'integer' || Number.isInteger(value)) &&
        within(value, field.minimum, field.maximum);
    case 'array':
      return strings(value) && new Set(value).size === value.length &&
        within(value.length, field.minItems, field.maxItems) &&
        value.every((item) => field.options.some((option) => option.value === item));
    default: return false;
  }
}

export function mcpElicitationForm(schema) {
  if (!record(schema) || (schema.type != null && schema.type !== 'object') ||
      !record(schema.properties) || (schema.required != null && !strings(schema.required))) return null;
  const required = new Set(schema.required ?? []);
  if ([...required].some((name) => !Object.hasOwn(schema.properties, name))) return null;
  const fields = [];
  for (const [name, property] of Object.entries(schema.properties)) {
    if (!record(property)) return null;
    const type = property.type ?? 'string';
    if (!['string', 'boolean', 'number', 'integer', 'array'].includes(type)) return null;
    const options = type === 'array' ? (record(property.items) ? choices(property.items) : undefined) : choices(property);
    if ((type === 'array' && !options) || (options && type !== 'array' && type !== 'string')) return null;
    if ((property.enum != null || property.oneOf != null || property.anyOf != null) && !options) return null;
    const field = { name, title: typeof property.title === 'string' ? property.title : name, type, required: required.has(name) };
    if (typeof property.description === 'string') field.description = property.description;
    if (typeof property.format === 'string') field.format = property.format;
    if (options) field.options = options;
    for (const limit of limits) if (Number.isFinite(property[limit])) field[limit] = property[limit];
    if (validMcpField(field, property.default)) field.default = property.default;
    fields.push(field);
  }
  return fields;
}

export function mcpElicitationContent(fields, input) {
  if (!record(input)) return null;
  const available = new Set(fields.map((field) => field.name));
  if (Object.keys(input).some((name) => !available.has(name))) return null;
  const content = [];
  for (const field of fields) {
    if (!Object.hasOwn(input, field.name)) {
      if (field.required) return null;
      continue;
    }
    const value = input[field.name];
    if (!validMcpField(field, value)) return null;
    content.push([field.name, value]);
  }
  return Object.fromEntries(content);
}

export function mcpElicitationUrl(raw, codexApps = false) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null;
    if (codexApps && !['chatgpt.com', 'chatgpt-staging.com'].some(
      (host) => url.hostname === host || url.hostname.endsWith('.' + host),
    )) return null;
    return url;
  } catch {
    return null;
  }
}
