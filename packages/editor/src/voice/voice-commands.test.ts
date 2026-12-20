import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  normalizeCommandSpeechText,
  resolveVoiceCommand,
  voiceCommandHint,
  voiceCommandLocaleFamily,
} from './voice-commands.js';

describe('voice-commands', () => {
  it('normalizes Latin accents and keeps Cyrillic', () => {
    assert.equal(normalizeCommandSpeechText('Atrás!'), 'atras');
    assert.equal(normalizeCommandSpeechText('  Next  '), 'next');
    assert.equal(normalizeCommandSpeechText('Далі'), 'далі');
    assert.equal(normalizeCommandSpeechText('очистити.'), 'очистити');
  });

  it('maps locale family from BCP-47 lang', () => {
    assert.equal(voiceCommandLocaleFamily('en-US'), 'en');
    assert.equal(voiceCommandLocaleFamily('es-MX'), 'es');
    assert.equal(voiceCommandLocaleFamily('uk-UA'), 'uk');
    assert.equal(voiceCommandLocaleFamily(null), 'en');
  });

  it('resolves EN/ES/UK aliases as exact utterances', () => {
    assert.equal(resolveVoiceCommand('next', { lang: 'en-US' }), 'next');
    assert.equal(resolveVoiceCommand('Go', { lang: 'en-GB' }), 'next');
    assert.equal(resolveVoiceCommand('continue', { lang: 'en-US' }), 'next');
    assert.equal(resolveVoiceCommand('previous', { lang: 'en-US' }), 'previous');
    assert.equal(resolveVoiceCommand('back', { lang: 'en-US' }), 'previous');
    assert.equal(resolveVoiceCommand('clear', { lang: 'en-US' }), 'clear');
    assert.equal(resolveVoiceCommand('erase', { lang: 'en-US' }), 'clear');

    assert.equal(resolveVoiceCommand('siguiente', { lang: 'es-ES' }), 'next');
    assert.equal(resolveVoiceCommand('adelante', { lang: 'es-MX' }), 'next');
    assert.equal(resolveVoiceCommand('atrás', { lang: 'es-ES' }), 'previous');
    assert.equal(resolveVoiceCommand('borrar', { lang: 'es-ES' }), 'clear');

    assert.equal(resolveVoiceCommand('далі', { lang: 'uk-UA' }), 'next');
    assert.equal(resolveVoiceCommand('назад', { lang: 'uk-UA' }), 'previous');
    assert.equal(resolveVoiceCommand('очистити', { lang: 'uk-UA' }), 'clear');
  });

  it('accepts cross-language aliases as fallback', () => {
    assert.equal(resolveVoiceCommand('siguiente', { lang: 'en-US' }), 'next');
    assert.equal(resolveVoiceCommand('next', { lang: 'uk-UA' }), 'next');
  });

  it('rejects longer non-command phrases', () => {
    assert.equal(resolveVoiceCommand('clear allergies', { lang: 'en-US' }), null);
    assert.equal(resolveVoiceCommand('go to notes', { lang: 'en-US' }), null);
    assert.equal(resolveVoiceCommand('no allergy', { lang: 'en-US' }), null);
    assert.equal(resolveVoiceCommand('', { lang: 'en-US' }), null);
  });

  it('returns locale-aware panel hints', () => {
    assert.match(voiceCommandHint('en-US'), /Next/);
    assert.match(voiceCommandHint('es-ES'), /Siguiente/);
    assert.match(voiceCommandHint('uk-UA'), /Далі/);
  });
});
