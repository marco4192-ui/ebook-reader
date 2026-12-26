// Interne Helper und Standardwerte für den Buch-Store.
// Wurde aus dem ehemaligen Monolithen src/lib/book-store.ts extrahiert.
import type {
  Achievement,
  Book,
  ReaderSettings,
  ReadingStats,
} from './types';

export const generateId = () => Math.random().toString(36).substring(2, 15);

export const defaultSettings: ReaderSettings = {
  fontSize: 18,
  lineHeight: 1.8,
  fontFamily: 'Georgia, serif',
  theme: 'sepia', // Gedeckter als rein weißes Licht
  textAlign: 'justify',
  marginSize: 'medium',
  ttsSpeed: 1,
  ttsVoice: '',
  dyslexiaFont: false,
  highContrast: false,
  reduceMotion: false,
  colorBlindMode: 'none',
  bionicReading: false,
  hapticFeedback: false,
  gestureNavigation: false,
  eyeCareEnabled: true,
  eyeCareInterval: 20,
  ambientSoundEnabled: false,
  ambientSoundType: 'none',
  ambientSoundVolume: 50,
  // Comic/Manga defaults
  comicViewMode: 'single',
  comicReadingDirection: 'ltr',
  comicFitMode: 'fit-width',
  // Night Mode (Red filter)
  nightModeEnabled: false,
  nightModeIntensity: 50,
  // Speed Reading (RSVP)
  speedReadingWPM: 300,
  speedReadingEnabled: false,
  // Custom Theme Colors - Gedeckte, augenfreundliche Farben
  customBackgroundColor: '#f5f0e6', // Warmes Creme statt reinweiß
  customTextColor: '#2d2a26', // Weiches Schwarz statt rein schwarz
  customAccentColor: '#8b7355', // Gedacktes Braun/Orange

  // === Feature 12: Erweitertes Lese-Erlebnis ===
  pageAnimation: 'slide',
  pageAnimationSpeed: 300,
  ambientLightingEnabled: false,
  ambientLightingMode: 'auto',
  ambientLightingColor: '#fff5e6',
  ambientLightingIntensity: 20,
  parallaxEnabled: false,
  parallaxBackground: 'none',
  parallaxIntensity: 30,
  genreThemeEnabled: false,
  paperTexture: 'none',
  paperTextureOpacity: 30,

  // === Feature 17: Ultimative Anpassung ===
  customFonts: [],
  themeBackgroundColor: '#f5f0e6', // Warmes Creme
  themeTextColor: '#2d2a26', // Weiches Schwarz
  themeAccentColor: '#8b7355', // Gedacktes Braun
  themeHighlightColor: '#d4c4a8', // Gedecktes Gelb
  themeBorderColor: '#d4c4a8', // Gedeckter Rand
  marginPreset: 'balanced',
  customMarginTop: 20,
  customMarginBottom: 20,
  customMarginLeft: 20,
  customMarginRight: 20,
  readingMaskEnabled: false,
  readingMaskLines: 3,
  readingMaskOpacity: 80,
  readingMaskColor: '#2d2a26',
  gradientThemeEnabled: false,
  gradientThemeStart: '#f5f0e6',
  gradientThemeEnd: '#e8dcc8',
  gradientThemeDirection: 'to-bottom',

  // === Feature 19: Accessibility Pro ===
  voiceCommandsEnabled: false,
  voiceCommandsLanguage: 'de-DE',
  enhancedAriaEnabled: false,
  keyboardNavigationEnabled: true,
  highContrastProEnabled: false,
  highContrastProMode: 'black-white',
  reducedMotionProEnabled: false,
  disableAllAnimations: false,
  reduceParallax: false,
};

export const defaultStats: ReadingStats = {
  totalBooksRead: 0,
  totalPagesRead: 0,
  totalReadingTime: 0,
  currentStreak: 0,
  longestStreak: 0,
  dailyStats: {},
};

export const defaultAchievements: Achievement[] = [
  { id: 'first_book', type: 'first_book', title: 'Erstes Buch', description: 'Erstes Buch vollständig gelesen', icon: '📚' },
  { id: 'streak_7', type: 'streak_7', title: 'Wochen-Streak', description: '7 Tage in Folge gelesen', icon: '🔥' },
  { id: 'streak_30', type: 'streak_30', title: 'Monats-Streak', description: '30 Tage in Folge gelesen', icon: '⚡' },
  { id: 'pages_100', type: 'pages_100', title: 'Seiten-Leser', description: '100 Seiten gelesen', icon: '📖' },
  { id: 'pages_1000', type: 'pages_1000', title: 'Bücherwurm', description: '1000 Seiten gelesen', icon: '🐛' },
  { id: 'books_10', type: 'books_10', title: 'Bücher-Sammler', description: '10 Bücher gelesen', icon: '🏆' },
  { id: 'highlighter', type: 'highlighter', title: 'Markierer', description: '50 Textstellen markiert', icon: '🖍️' },
  { id: 'note_taker', type: 'note_taker', title: 'Notizen-Macher', description: '20 Notizen erstellt', icon: '📝' },
  { id: 'night_owl', type: 'night_owl', title: 'Nachteule', description: 'Nachts gelesen (22-5 Uhr)', icon: '🦉' },
  { id: 'early_bird', type: 'early_bird', title: 'Frühaufsteher', description: 'Morgens gelesen (5-7 Uhr)', icon: '🐦' },
];


export const calculateReadingTime = (wordCount: number, wordsPerMinute: number = 200): number => {
  return Math.ceil(wordCount / wordsPerMinute);
};

export const getAllTags = (books: Book[]): string[] => {
  const tags = new Set<string>();
  books.forEach((book) => book.tags.forEach((tag) => tags.add(tag)));
  return Array.from(tags);
};

export const getAllCategories = (books: Book[]): string[] => {
  const categories = new Set<string>();
  books.forEach((book) => {
    if (book.category) categories.add(book.category);
  });
  return Array.from(categories);
};
