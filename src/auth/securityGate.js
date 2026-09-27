// Security & Master Password Gate for Vercel Deployment
// Ensures only you and your friends can access and play

export class SecurityGate {
  constructor() {
    this.storageKey = 'liars_deck_auth_token';
    this.customPassKey = 'liars_deck_master_pwd';
    // Default master password if not customized
    this.defaultPassword = 'BLUFF2026';
    // Alternative simple fallback
    this.fallbackPassword = '1234';
  }

  // Check if current device/browser is already authorized
  isAuthenticated() {
    return localStorage.getItem(this.storageKey) === 'AUTHORIZED_VIP';
  }

  // Validate the entered passcode
  validatePasscode(enteredCode) {
    if (!enteredCode) return false;
    const cleanInput = enteredCode.trim().toUpperCase();
    const customPass = localStorage.getItem(this.customPassKey);

    const isValid = 
      cleanInput === this.defaultPassword ||
      cleanInput === this.fallbackPassword ||
      (customPass && cleanInput === customPass.toUpperCase());

    if (isValid) {
      localStorage.setItem(this.storageKey, 'AUTHORIZED_VIP');
      return true;
    }
    return false;
  }

  // Set a new custom master password (for you to share with friends)
  setCustomPassword(newPass) {
    if (!newPass || newPass.trim().length < 3) return false;
    localStorage.setItem(this.customPassKey, newPass.trim().toUpperCase());
    return true;
  }

  // Get current active password hint
  getActivePassword() {
    return localStorage.getItem(this.customPassKey) || this.defaultPassword;
  }

  // Logout / Lock screen again
  lockSession() {
    localStorage.removeItem(this.storageKey);
  }
}

export const securityGate = new SecurityGate();
