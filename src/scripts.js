import { $ } from './dom.js';

class GoogleTranslator {
  static SUPPORTED_LANGUAGES = [
    'en',
    'es',
    'fr',
    'de',
    'it',
    'pt',
    'zh',
    'ja',
    'ru',
  ];

  static FULL_LANGUAGES_CODES = {
    es: 'es-ES',
    en: 'en-US',
    fr: 'fr-FR',
    de: 'de-DE',
    it: 'it-IT',
    pt: 'pt-PT',
    zh: 'zh-CN',
    ja: 'ja-JP',
    ru: 'ru-RU',
  };

  static DEFAULT_SOURCE_LANGUAGE = 'es';
  static DEFAULT_TARGET_LANGUAGE = 'en';

  constructor() {
    this.init();
    this.setupEventListeners();

    this.translationTimeout = null;
    this.currentTranslator = null;
    this.currentTranslatorKey = null;
    this.currentDetector = null;

    this.recognition;
  }

  init() {
    // Recuperar elementos del DOM
    this.inputText = $('#inputText');
    this.outputText = $('#outputText');

    this.sourceLanguage = $('#sourceLanguage');
    this.targetLanguage = $('#targetLanguage');
    this.swapLanguagesBtn = $('#swapLanguages');

    this.removeInputButton = $('#removeInputButton');
    this.micButton = $('#micButton');
    this.copyButton = $('#copyButton');
    this.speakerButton = $('#speakerButton');

    // Configuracion inicial
    this.sourceLanguage.value = GoogleTranslator.DEFAULT_SOURCE_LANGUAGE;
    this.targetLanguage.value = GoogleTranslator.DEFAULT_TARGET_LANGUAGE;

    // Verificar que el usuario tiene soporte para la api de traducción
    this.checkAPISupport();
  }

  checkAPISupport() {
    this.hasNativeTranslator = 'Translator' in window;
    this.hasNativeDetector = 'LanguageDetector' in window;

    if (!this.hasNativeTranslator || !this.hasNativeDetector)
      console.warn(
        'El navegador no soporta la API de traducción o detección de idiomas'
      );
    else console.log('✅ Api nativas soportadas');
  }

  setupEventListeners() {
    this.inputText.addEventListener('input', () => {
      // actualizar el contador de letras
      // traducir el texto con un debounce
      this.debounceTranslate();
    });

    this.sourceLanguage.addEventListener('change', () => this.translate());
    this.targetLanguage.addEventListener('change', () => this.translate());

    this.swapLanguagesBtn.addEventListener('click', () => this.swapLanguages());
    this.removeInputButton.addEventListener('click', () => this.clear());
    this.copyButton.addEventListener('click', () => this.copyTranslation());
    this.micButton.addEventListener('click', () => this.startRecognition());
    this.speakerButton.addEventListener('click', () => this.speakTranslation());
  }

  debounceTranslate() {
    clearTimeout(this.translationTimeout);
    this.translationTimeout = setTimeout(() => this.translate(), 500);
  }

  async getTranslation(text) {
    const sourceLanguage = this.sourceLanguage.value;
    const targetLanguage = this.targetLanguage.value;

    if (sourceLanguage === targetLanguage) return text;

    try {
      const availabilityStatus = await window.Translator.availability({
        sourceLanguage,
        targetLanguage,
      });

      if (availabilityStatus === 'unavailable')
        throw new Error(`Traducción de ${sourceLanguage} no disponible`);
    } catch (error) {
      console.error(error);
      throw new Error(`Traducción de ${sourceLanguage} no disponible`);
    }

    const translatorKey = `${sourceLanguage}-${targetLanguage}`;

    try {
      if (
        !this.currentTranslator ||
        this.currentTranslatorKey !== translatorKey
      ) {
        this.currentTranslator = await window.Translator.create({
          sourceLanguage,
          targetLanguage,
          monitor: monitor => {
            monitor.addEventListener('downloadprogress', e => {
              this.outputText.innerHTML = `<span class="loading">Descargando modelo... ${Math.floor(
                e.loaded * 100
              )}%</span>`;
            });
          },
        });
      }

      this.currentTranslatorKey = translatorKey;

      const translation = await this.currentTranslator.translate(text);
      return translation;
    } catch (error) {
      console.error(error);
      return 'Error al traducir';
    }
  }

  async translate() {
    const text = this.inputText.value.trim();

    if (!text) {
      this.outputText.textContent = '';
      return;
    }

    this.outputText.textContent = 'Traduciendo...';

    try {
      const translation = await this.getTranslation(text);
      this.outputText.textContent = translation;
    } catch (error) {
      console.error('Error al traducir el texto:', error);
    }
  }

  swapLanguages() {
    const [sourceLanguage, targetLanguage] = [
      this.sourceLanguage.value,
      this.targetLanguage.value,
    ];
    this.sourceLanguage.value = targetLanguage;
    this.targetLanguage.value = sourceLanguage;
    this.inputText.value = this.outputText.value;
    this.translate();
  }

  copyTranslation() {
    const text = this.outputText.value;
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      alert('Traducción copiada al portapapeles');
    });
  }

  async initSpeechRecognition() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('El navegador no soporta la API de reconocimiento de voz');
      return;
    }

    this.recognition = new SpeechRecognition();

    this.recognition.lang =
      GoogleTranslator.FULL_LANGUAGES_CODES[this.sourceLanguage.value] ||
      'es-ES';
    this.recognition.continuous = false;
    this.recognition.interimResults = false;
    this.recognition.maxAlternatives = 1;

    this.recognition.onresult = e => {
      this.micButton.classList.remove('speeching');
      this.inputText.value = e.results[0][0]?.transcript;
      this.translate();
    };

    this.recognition.onerror = e => {
      console.error('Error en el reconocimiento de voz:', e.error);
    };
  }

  startRecognition() {
    if (!this.recognition) this.initSpeechRecognition();

    this.recognition.start();
    this.micButton.classList.add('speeching');
  }

  stopRecognition() {
    if (this.recognition) this.recognition.stop();
  }

  speakTranslation() {
    if (!this.outputText.value) return;

    if (!('speechSynthesis' in window)) {
      console.error('El navegador no soporta la API de síntesis de voz');
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(this.outputText.value);

    utterance.lang =
      GoogleTranslator.FULL_LANGUAGES_CODES[this.targetLanguage.value] ||
      'en-US';
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.volume = 1;

    utterance.onstart = () => {
      console.log('hola');
      this.speakerButton.classList.add('speaking');
    };

    utterance.onend = () => {
      this.speakerButton.classList.remove('speaking');
    };

    window.speechSynthesis.speak(utterance);
  }

  clear() {
    this.inputText.value = '';
    this.outputText.value = '';
  }
}

new GoogleTranslator();
