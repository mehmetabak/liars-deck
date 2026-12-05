import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SecurityGate } from '../src/auth/securityGate.js';
import { TRANSLATIONS, getLang, setLang, toggleLang, t } from '../src/i18n/i18n.js';

describe('SecurityGate (env-less operation)', () => {
  it('disables the passcode gate automatically when no .env passcode is configured', () => {
    const gate = new SecurityGate('');
    assert.equal(gate.isGateEnabled(), false);
    assert.equal(gate.isAuthenticated(), true);
    assert.equal(gate.getActivePassword(), '');
  });

  it('enforces the passcode when VITE_ACCESS_PASSCODE is set', () => {
    const gate = new SecurityGate('TABLE42');
    assert.equal(gate.isGateEnabled(), true);
    assert.equal(gate.isAuthenticated(), false);
    assert.equal(gate.validatePasscode('wrong'), false);
    assert.equal(gate.validatePasscode('table42'), true);
    assert.equal(gate.getActivePassword(), 'TABLE42');
  });
});

describe('i18n (TR / EN)', () => {
  it('has identical translation keys in Turkish and English', () => {
    const trKeys = Object.keys(TRANSLATIONS.tr).sort();
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    assert.deepEqual(trKeys, enKeys);
  });

  it('switches languages and interpolates parameters', () => {
    setLang('en');
    assert.equal(getLang(), 'en');
    assert.equal(t('lobby_title'), 'TABLE LOBBY');
    assert.equal(t('staging_joined_toast', { seat: 3 }), 'JOINED ROOM! (Seat #3)');

    toggleLang();
    assert.equal(getLang(), 'tr');
    assert.equal(t('lobby_title'), 'MASA SEÇİMİ');
    assert.equal(t('staging_joined_toast', { seat: 3 }), 'ODAYA KATILDINIZ! (Koltuk #3)');
  });
});
