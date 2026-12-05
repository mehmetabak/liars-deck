// Optional Access Passcode Gate
// Works out of the box without a .env file: if VITE_ACCESS_PASSCODE is unset/empty
// and no custom passcode is saved in Settings, the gate is disabled automatically.

export class SecurityGate {
    constructor(envPasscode = undefined) {
      this.storageKey = 'liars_deck_auth_token';
      this.customPassKey = 'liars_deck_master_pwd';

      let rawEnv = envPasscode;
      if (rawEnv === undefined) {
        try {
          rawEnv = (import.meta.env && import.meta.env.VITE_ACCESS_PASSCODE) || '';
        } catch (e) {
          rawEnv = '';
        }
      }
      this.envPassword = String(rawEnv || '').trim().toUpperCase();
    }

    _getStorage(key) {
      try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch (e) {
      return null;
    }
  }

  _setStorage(key, value) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
    } catch (e) { }
  }

  _removeStorage(key) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    } catch (e) { }
  }

  // Gate is only active if VITE_ACCESS_PASSCODE is configured or a custom passcode was saved
  isGateEnabled() {
    const customPass = (this._getStorage(this.customPassKey) || '').trim();
    return Boolean(this.envPassword || customPass);
  }

  // Check if current device/browser is authorized (always true when gate is disabled)
  isAuthenticated() {
    if (!this.isGateEnabled()) return true;
    return this._getStorage(this.storageKey) === 'AUTHORIZED_VIP';
  }

  // Validate the entered passcode
  validatePasscode(enteredCode) {
    if (!this.isGateEnabled()) return true;
    if (!enteredCode) return false;
    const cleanInput = enteredCode.trim().toUpperCase();
    const customPass = (this._getStorage(this.customPassKey) || '').trim().toUpperCase();

    const isValid =
    (this.envPassword && cleanInput === this.envPassword) ||
      (customPass && cleanInput === customPass);

    if (isValid) {
      this._setStorage(this.storageKey, 'AUTHORIZED_VIP');
      return true;
    }
    return false;
  }

  // Set or clear custom passcode (empty string disables custom passcode)
  setCustomPassword(newPass) {
    const trimmed = String(newPass || '').trim();
    if (!trimmed) {
      this._removeStorage(this.customPassKey);
      return true;
    }
    if (trimmed.length < 3) return false;
    this._setStorage(this.customPassKey, trimmed.toUpperCase());
    return true;
  }

  // Get current active passcode (empty string if gate is disabled)
  getActivePassword() {
    return (this._getStorage(this.customPassKey) || this.envPassword || '').trim();
  }

  // Logout / Lock screen again (only takes effect when gate is enabled)
  lockSession() {
    this._removeStorage(this.storageKey);
  }
}

export const securityGate = new SecurityGate();
