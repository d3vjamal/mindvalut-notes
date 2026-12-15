const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const loginSchema = {
  email: [
    [value => Boolean(value?.trim()), 'Email is required'],
    [value => EMAIL_RE.test(value), 'Enter a valid email'],
  ],
  password: [
    [value => Boolean(value), 'Password is required'],
    [value => value.length >= 6, 'Password must be at least 6 characters'],
  ],
};

export const registerSchema = {
  ...loginSchema,
  password: [
    [value => Boolean(value), 'Password is required'],
    [value => value.length >= 8, 'Password must be at least 8 characters'],
  ],
};

export const noteSchema = {
  title: [
    [value => !value || value.length <= 200, 'Title must be under 200 characters'],
  ],
  content: [
    [value => Boolean(value?.trim()), 'Content is required'],
  ],
  source: [
    [value => ['local', 'notion', 'calendar'].includes(value), 'Choose a valid source'],
  ],
};

// Returns flat { field: message } error map
export function validate(schema, data) {
  return Object.entries(schema).reduce((errors, [field, rules]) => {
    const value = data[field];
    const failed = rules.find(([test]) => !test(value));
    if (failed) errors[field] = failed[1];
    return errors;
  }, {});
}
