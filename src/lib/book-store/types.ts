export interface Bookmark {
  id: string;
  bookId: string;
  title: string;
  location: string;
  page?: number;
  cfi?: string;
  createdAt: number;
}

export interface Highlight {
  id: string;
  bookId: string;
  text: string;
  color: 'yellow' | 'green' | 'blue' | 'pink' | 'purple';
  note?: string;
  location: string;
  cfi?: string;
  page?: number;
  createdAt: number;
}

export interface Note {
  id: string;
  bookId: string;
  title: string;
  content: string; // Markdown content
  location?: string;
  page?: number;
  linkedNoteIds: string[]; // Links to other notes
  linkedBookIds: string[]; // Links to other books
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface CrossReference {
  id: string;
  sourceBookId: string;
  sourceLocation: string;
  targetBookId: string;
  targetLocation?: string;
  note?: string;
  createdAt: number;
}

export interface ReadingSession {
  id: string;
  bookId: string;
  startTime: number;
  endTime?: number;
  pagesRead: number;
  duration: number;
}

export interface ReadingStats {
  totalBooksRead: number;
  totalPagesRead: number;
  totalReadingTime: number;
  currentStreak: number;
  longestStreak: number;
  lastReadDate?: string;
  dailyStats: Record<string, { pages: number; time: number }>;
}

export interface ReadingChallenge {
  id: string;
  title: string;
  type: 'books' | 'pages' | 'time' | 'streak';
  target: number;
  current: number;
  startDate: number;
  endDate?: number;
  completed: boolean;
}

export interface ReadingList {
  id: string;
  name: string;
  description?: string;
  bookIds: string[];
  createdAt: number;
  deadline?: number;
  color?: string;
}

// Book Club
export interface BookClub {
  id: string;
  name: string;
  description?: string;
  memberIds: string[];
  bookIds: string[];
  createdBy: string;
}

// Club Message
export interface ClubMessage {
  id: string;
  clubId: string;
  userId: string;
  userName: string;
  content: string;
  bookId?: string;
  location?: string;
  createdAt: number;
}

// Character for character network
export interface Character {
  id: string;
  bookId: string;
  name: string;
  aliases?: string[];
  description?: string;
  relationships: { characterId: string; type: 'family' | 'friend' | 'enemy' | 'lover' | 'colleague' | 'other' }[];
}

// Audiobook position
export interface AudioPosition {
  bookId: string;
  currentTime: number;
  duration: number;
}

// RSS Feed
export interface RSSFeed {
  id: string;
  name: string;
  url: string;
  lastFetched?: number;
}

// Article from RSS
export interface RSSArticle {
  id: string;
  feedId: string;
  title: string;
  content: string;
  url: string;
  publishedAt: number;
  savedAt?: number;
}

// Timeline Event for books
export interface TimelineEvent {
  id: string;
  bookId: string;
  title: string;
  description?: string;
  chapter?: string;
  location?: string;
  timestamp?: number; // In-book timestamp or position
  order: number; // Order in the timeline
  createdAt: number;
}

// Location mentioned in book
export interface BookLocation {
  id: string;
  bookId: string;
  name: string;
  description?: string;
  coordinates?: { lat: number; lng: number };
  mentions: number;
  firstMention?: string;
  createdAt: number;
}

// Custom Theme
export interface CustomTheme {
  id: string;
  name: string;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  createdAt: number;
}

// Web Article saved as book
export interface WebArticle {
  id: string;
  title: string;
  url: string;
  content: string;
  author?: string;
  publishedAt?: number;
  savedAt: number;
  source?: string;
}

// Reading goal
export interface ReadingGoal {
  id: string;
  type: 'books' | 'pages' | 'time' | 'streak';
  target: number;
  current: number;
  year: number;
  startDate: number;
}

// QR Sync data
export interface QRSyncData {
  deviceId: string;
  deviceName: string;
  lastSync: number;
  syncToken?: string;
}

// Reading speed record
export interface ReadingSpeedRecord {
  date: string;
  wpm: number;
  pagesRead: number;
  timeSpent: number;
}

// Bookmark folder
export interface BookmarkFolder {
  id: string;
  name: string;
  color: string;
  bookmarkIds: string[];
  createdAt: number;
}

// Smart shelf
export interface SmartShelf {
  id: string;
  name: string;
  rule: 'unread' | 'in_progress' | 'completed' | 'favorites' | 'recently_added' | 'long_books' | 'short_books' | 'genre' | 'custom';
  genreFilter?: string;
  customRule?: {
    field: 'progress' | 'rating' | 'pages' | 'addedAt' | 'lastRead';
    operator: 'equals' | 'greater' | 'less' | 'between';
    value: any;
  };
  color: string;
  icon?: string;
  bookIds: string[];
  createdAt: number;
}

// Reading goal
export interface ReadingGoal {
  id: string;
  type: 'books' | 'pages' | 'time' | 'streak';
  target: number;
  current: number;
  year: number;
  startDate: number;
  deadline?: number;
}

// Reading session hour record for heatmap
export interface ReadingHourRecord {
  hour: number;
  day: number; // 0-6 for day of week
  minutes: number;
}

// Cloud sync status – „Cloud“ ist hier der selbst-gehostete Sync-Server (/api/sync).
// `connected` bedeutet: Server erreichbar (und Token akzeptiert).
export interface CloudSyncStatus {
  provider: 'self_hosted' | 'none';
  connected: boolean;
  lastSync?: number;
}

// Book recommendation
export interface BookRecommendation {
  id: string;
  bookId: string;
  title: string;
  author?: string;
  reason: string;
  score: number;
  source: 'ai' | 'similar_readers' | 'genre';
  cover?: string;
}

// Friend for social features
export interface Friend {
  id: string;
  name: string;
  avatar?: string;
  booksRead: number;
  currentBook?: string;
  streak: number;
}

// Book comment at specific location
export interface BookComment {
  id: string;
  bookId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  location: string;
  page?: number;
  chapter?: string;
  createdAt: number;
  likes: number;
  replies: BookCommentReply[];
}

export interface BookCommentReply {
  id: string;
  userId: string;
  userName: string;
  content: string;
  createdAt: number;
}

// Social challenge with friends
export interface SocialChallenge extends ReadingChallenge {
  friendIds: string[];
  leaderboard: { userId: string; userName: string; progress: number; rank: number }[];
  isShared: boolean;
}

// Mood/Emotion record
export interface MoodRecord {
  bookId: string;
  location: string;
  mood: 'happy' | 'sad' | 'exciting' | 'calm' | 'tense' | 'romantic' | 'mysterious';
  intensity: number;
  note?: string;
}

export interface Achievement {
  id: string;
  type: 'first_book' | 'streak_7' | 'streak_30' | 'pages_100' | 'pages_1000' | 'books_10' | 'highlighter' | 'note_taker' | 'night_owl' | 'early_bird' | 'speed_reader' | 'social_butterfly' | 'cloud_master' | 'genre_explorer' | 'marathon_reader' | 'early_adopter';
  title: string;
  description: string;
  icon: string;
  unlockedAt?: number;
}

// Feature 13: Content Enhancement Types
export interface Quote {
  id: string;
  bookId: string;
  bookTitle: string;
  author?: string;
  text: string;
  context?: string;
  location?: string;
  page?: number;
  tags: string[];
  note?: string;
  isFavorite: boolean;
  createdAt: number;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface QuizResult {
  id: string;
  bookId: string;
  chapter?: string;
  questions: QuizQuestion[];
  answers: number[];
  score: number;
  totalQuestions: number;
  completedAt: number;
}

// Feature 14: Smart Reading Assistant Types
export interface ReadingFlowData {
  sessionId: string;
  bookId: string;
  startTime: number;
  pauses: { time: number; duration: number; position: number }[];
  speedVariations: { time: number; wpm: number; position: number }[];
  scrollPattern: 'smooth' | 'jumpy' | 'steady';
  averageWPM: number;
  totalPauseTime: number;
  focusScore: number; // 0-100
}

export interface SmartReminder {
  id: string;
  enabled: boolean;
  preferredTimes: string[]; // e.g., ['08:00', '20:00']
  reminderMessage: string;
  lastReminder?: number;
  streakDays: number;
  adaptiveEnabled: boolean;
}

export interface FocusModeSession {
  id: string;
  bookId: string;
  startTime: number;
  endTime?: number;
  currentLine?: number;
  blurIntensity: number;
  highlightIntensity: number;
}

export interface PomodoroSession {
  id: string;
  bookId: string;
  startTime: number;
  workDuration: number; // in minutes
  breakDuration: number; // in minutes
  completedPomodoros: number;
  status: 'work' | 'break' | 'idle';
  totalReadingTime: number;
}

// Feature 16: Advanced Search Types
export interface GlobalSearchResult {
  id: string;
  bookId: string;
  bookTitle: string;
  author?: string;
  type: 'character' | 'location' | 'quote' | 'text' | 'cross_reference';
  text: string;
  context?: string;
  location?: string;
  page?: number;
  relevance: number;
}

// Extended Pomodoro Session for storage
export interface PomodoroSession {
  id: string;
  bookId: string;
  startTime: number;
  workDuration: number; // in minutes
  breakDuration: number; // in minutes
  completedPomodoros: number;
  status: 'work' | 'break' | 'idle';
  totalReadingTime: number;
  endTime?: number;
}

// Book location for search
export interface BookLocation {
  id: string;
  bookId: string;
  name: string;
  description?: string;
  coordinates?: { lat: number; lng: number };
  mentions: number;
  firstMention?: string;
  createdAt: number;
}

export interface Book {
  id: string;
  title: string;
  author?: string;
  cover?: string;
  format: 'epub' | 'pdf' | 'txt' | 'md' | 'mobi' | 'azw3' | 'fb2' | 'djvu' | 'cbz' | 'cbr' | 'cb7' | 'cbt' | 'acv';
  file: string;
  fileSize: number;
  addedAt: number;
  lastRead?: number;
  progress: number;
  currentLocation?: string;
  currentPage?: number;
  totalPages?: number;
  tags: string[];
  category?: string;
  series?: string;
  seriesIndex?: number;
  estimatedReadingTime?: number;
  wordCount?: number;
  rating?: number; // 1-5 stars
  notes?: string; // User notes about the book
  isPinned?: boolean;
  isFromGutenberg?: boolean;
  gutenbergId?: number;
  // Comic/Manga specific
  isManga?: boolean; // true for right-to-left reading
  totalPagesCount?: number;
}

export interface ReaderSettings {
  fontSize: number;
  lineHeight: number;
  fontFamily: string;
  theme: 'light' | 'dark' | 'sepia' | 'night' | 'custom';
  textAlign: 'left' | 'justify';
  marginSize: 'small' | 'medium' | 'large';
  ttsSpeed: number;
  ttsVoice: string;
  // Accessibility
  dyslexiaFont: boolean;
  highContrast: boolean;
  reduceMotion: boolean;
  colorBlindMode: 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';
  bionicReading: boolean; // Bold first letters for faster reading
  hapticFeedback: boolean;
  gestureNavigation: boolean;
  // Eye Care
  eyeCareEnabled: boolean;
  eyeCareInterval: number; // minutes
  lastEyeCareReminder?: number;
  // Ambient Sound
  ambientSoundEnabled: boolean;
  ambientSoundType: 'rain' | 'cafe' | 'forest' | 'ocean' | 'fire' | 'none';
  ambientSoundVolume: number;
  // Comic/Manga Settings
  comicViewMode: 'single' | 'double' | 'vertical' | 'webtoon';
  comicReadingDirection: 'ltr' | 'rtl'; // left-to-right or right-to-left
  comicFitMode: 'fit-width' | 'fit-height' | 'fit-screen' | 'original';
  // Night Mode (Red filter)
  nightModeEnabled: boolean;
  nightModeIntensity: number; // 0-100
  // Speed Reading (RSVP)
  speedReadingWPM: number; // Words per minute
  speedReadingEnabled: boolean;
  // Custom Theme Colors
  customBackgroundColor?: string;
  customTextColor?: string;
  customAccentColor?: string;

  // === Feature 12: Erweitertes Lese-Erlebnis ===
  // Page Animation
  pageAnimation: 'none' | 'flip' | 'slide' | 'curl' | 'fade';
  pageAnimationSpeed: number; // milliseconds
  // Ambient Lighting
  ambientLightingEnabled: boolean;
  ambientLightingMode: 'auto' | 'manual';
  ambientLightingColor: string; // hex color
  ambientLightingIntensity: number; // 0-100
  // Parallax Background
  parallaxEnabled: boolean;
  parallaxBackground: 'none' | 'stars' | 'forest' | 'ocean' | 'mountains' | 'library';
  parallaxIntensity: number; // 0-100
  // Genre Theme
  genreThemeEnabled: boolean;
  bookGenre?: string;
  // Paper Texture
  paperTexture: 'none' | 'old-paper' | 'parchment' | 'newsprint' | 'vellum';
  paperTextureOpacity: number; // 0-100

  // === Feature 17: Ultimative Anpassung ===
  // Custom Fonts
  customFonts: { name: string; url: string; id: string }[];
  // Advanced Theme
  themeBackgroundColor: string;
  themeTextColor: string;
  themeAccentColor: string;
  themeHighlightColor: string;
  themeBorderColor: string;
  // Margin Presets
  marginPreset: 'minimal' | 'balanced' | 'generous' | 'custom';
  customMarginTop: number;
  customMarginBottom: number;
  customMarginLeft: number;
  customMarginRight: number;
  // Reading Mask
  readingMaskEnabled: boolean;
  readingMaskLines: number; // number of lines to show
  readingMaskOpacity: number; // 0-100
  readingMaskColor: string;
  // Gradient Theme
  gradientThemeEnabled: boolean;
  gradientThemeStart: string;
  gradientThemeEnd: string;
  gradientThemeDirection: 'to-right' | 'to-bottom' | 'diagonal';

  // === Feature 19: Accessibility Pro ===
  // Voice Commands
  voiceCommandsEnabled: boolean;
  voiceCommandsLanguage: string;
  // Screen Reader Optimization
  enhancedAriaEnabled: boolean;
  // Keyboard Navigation
  keyboardNavigationEnabled: boolean;
  // High Contrast Pro
  highContrastProEnabled: boolean;
  highContrastProMode: 'black-white' | 'white-black' | 'yellow-black' | 'black-yellow';
  // Reduced Motion Pro
  reducedMotionProEnabled: boolean;
  disableAllAnimations: boolean;
  reduceParallax: boolean;
}
