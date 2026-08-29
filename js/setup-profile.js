export const DEFAULT_SETUP_PROFILE = 'Réglage actuel';

export function normalizeSetupProfile(value) {
  const normalized = String(value || '').trim().replace(/\s+/g, ' ').slice(0, 32);
  return normalized || DEFAULT_SETUP_PROFILE;
}

export function setupProfileKey(value) {
  return normalizeSetupProfile(value).toLocaleLowerCase('fr-FR');
}
