// Kombiniertes State-Interface des Gesamtstores – Summe aller Slices.
import type {
  Achievement,
  Book,
  BookClub,
  BookComment,
  BookCommentReply,
  BookLocation,
  BookRecommendation,
  Bookmark,
  BookmarkFolder,
  Character,
  CloudSyncStatus,
  ClubMessage,
  CrossReference,
  CustomTheme,
  FocusModeSession,
  Friend,
  GlobalSearchResult,
  Highlight,
  Note,
  PomodoroSession,
  QRSyncData,
  QuizResult,
  Quote,
  RSSArticle,
  RSSFeed,
  ReaderSettings,
  ReadingChallenge,
  ReadingFlowData,
  ReadingGoal,
  ReadingHourRecord,
  ReadingList,
  ReadingSession,
  ReadingSpeedRecord,
  ReadingStats,
  SmartReminder,
  SmartShelf,
  SocialChallenge,
  TimelineEvent,
  WebArticle,
} from './types';

export interface BookStore {
  books: Book[];
  bookmarks: Bookmark[];
  highlights: Highlight[];
  notes: Note[];
  crossReferences: CrossReference[];
  readingSessions: ReadingSession[];
  readingStats: ReadingStats;
  challenges: ReadingChallenge[];
  readingLists: ReadingList[];
  achievements: Achievement[];
  currentBook: Book | null;
  settings: ReaderSettings;
  searchQuery: string;
  selectedTags: string[];
  selectedCategory: string | null;

  // Cloud sync state
  qrSyncData: QRSyncData | null;
  cloudSyncStatus: CloudSyncStatus;
  autoSyncEnabled: boolean;

  // Social features state
  bookClubs: BookClub[];
  clubMessages: ClubMessage[];
  recommendations: BookRecommendation[];
  friends: Friend[];
  bookComments: BookComment[];
  socialChallenges: SocialChallenge[];

  // Feature 8: Organisation & Verwaltung
  smartShelves: SmartShelf[];
  bookmarkFolders: BookmarkFolder[];
  readingGoals: ReadingGoal[];
  readingSpeedRecords: ReadingSpeedRecord[];
  readingHourRecords: ReadingHourRecord[];
  
  // Interactive Features
  characters: Character[];
  locations: BookLocation[];
  timelineEvents: TimelineEvent[];
  customThemes: CustomTheme[];
  
  // Content Discovery
  rssFeeds: RSSFeed[];
  rssArticles: RSSArticle[];
  webArticles: WebArticle[];

  // Feature 13: Content Enhancement
  quotes: Quote[];
  quizResults: QuizResult[];

  // Feature 14: Smart Reading Assistant
  readingFlowData: ReadingFlowData[];
  smartReminders: SmartReminder[];
  focusModeSessions: FocusModeSession[];
  pomodoroSessions: PomodoroSession[];
  currentPomodoro: PomodoroSession | null;

  // Feature 16: Advanced Search
  globalSearchResults: GlobalSearchResult[];
  searchHistory: string[];
  
  // Book actions
  addBook: (book: Omit<Book, 'id' | 'addedAt' | 'progress' | 'tags'>) => string;
  removeBook: (id: string) => void;
  updateBook: (id: string, updates: Partial<Book>) => void;
  setCurrentBook: (book: Book | null) => void;
  updateProgress: (bookId: string, progress: number, location?: string, page?: number) => void;
  addTagToBook: (bookId: string, tag: string) => void;
  removeTagFromBook: (bookId: string, tag: string) => void;
  setCategory: (bookId: string, category: string) => void;
  setSeries: (bookId: string, series: string, index: number) => void;
  rateBook: (bookId: string, rating: number) => void;
  togglePin: (bookId: string) => void;
  
  // Bookmark actions
  addBookmark: (bookmark: Omit<Bookmark, 'id' | 'createdAt'>) => string;
  removeBookmark: (id: string) => void;
  getBookmarks: (bookId: string) => Bookmark[];
  
  // Highlight actions
  addHighlight: (highlight: Omit<Highlight, 'id' | 'createdAt'>) => string;
  updateHighlight: (id: string, updates: Partial<Highlight>) => void;
  removeHighlight: (id: string) => void;
  getHighlights: (bookId: string) => Highlight[];
  
  // Note actions
  addNote: (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updateNote: (id: string, updates: Partial<Note>) => void;
  removeNote: (id: string) => void;
  getNotes: (bookId: string) => Note[];
  linkNotes: (noteId: string, targetNoteId: string) => void;
  linkNoteToBook: (noteId: string, bookId: string) => void;
  
  // Cross-reference actions
  addCrossReference: (ref: Omit<CrossReference, 'id' | 'createdAt'>) => string;
  removeCrossReference: (id: string) => void;
  getCrossReferences: (bookId: string) => CrossReference[];
  
  // Reading session actions
  startReadingSession: (bookId: string) => string;
  endReadingSession: (sessionId: string, pagesRead: number) => void;
  
  // Stats actions
  updateReadingStats: (pages: number, time: number) => void;
  
  // Challenge actions
  addChallenge: (challenge: Omit<ReadingChallenge, 'id' | 'current' | 'completed'>) => string;
  updateChallenge: (id: string, progress: number) => void;
  removeChallenge: (id: string) => void;
  
  // Reading list actions
  addReadingList: (list: Omit<ReadingList, 'id' | 'createdAt'>) => string;
  updateReadingList: (id: string, updates: Partial<ReadingList>) => void;
  removeReadingList: (id: string) => void;
  addBookToList: (listId: string, bookId: string) => void;
  removeBookFromList: (listId: string, bookId: string) => void;
  
  // Achievement actions
  checkAchievements: () => void;
  unlockAchievement: (type: Achievement['type']) => void;
  
  // Settings actions
  updateSettings: (settings: Partial<ReaderSettings>) => void;
  
  // Filter actions
  setSearchQuery: (query: string) => void;
  setSelectedTags: (tags: string[]) => void;
  setSelectedCategory: (category: string | null) => void;
  
  // Export/Import
  exportData: () => string;
  importData: (data: string) => boolean;
  
  // Cloud sync actions (echt: Push/Pull gegen den selbst-gehosteten Sync-Server)
  setQRSyncData: (data: QRSyncData | null) => void;
  setCloudSyncStatus: (status: Partial<CloudSyncStatus>) => void;
  toggleAutoSync: () => void;
  syncWithCloud: () => Promise<boolean>;
  pullFromCloud: () => Promise<boolean>;
  generateQRData: (bookId: string) => string;
  importFromQRData: (data: string) => boolean;

  // Smart Shelf actions
  addSmartShelf: (shelf: Omit<SmartShelf, 'id' | 'createdAt' | 'bookIds'>) => string;
  updateSmartShelf: (id: string, updates: Partial<SmartShelf>) => void;
  removeSmartShelf: (id: string) => void;
  refreshSmartShelves: () => void;

  // Bookmark Folder actions
  addBookmarkFolder: (folder: Omit<BookmarkFolder, 'id' | 'createdAt' | 'bookmarkIds'>) => string;
  updateBookmarkFolder: (id: string, updates: Partial<BookmarkFolder>) => void;
  removeBookmarkFolder: (id: string) => void;
  moveBookmarkToFolder: (bookmarkId: string, folderId: string | null) => void;

  // Reading Goal actions
  addReadingGoal: (goal: Omit<ReadingGoal, 'id' | 'current'>) => string;
  updateReadingGoal: (id: string, updates: Partial<ReadingGoal>) => void;
  removeReadingGoal: (id: string) => void;
  updateGoalProgress: (goalId: string, progress: number) => void;

  // Reading Speed Record actions
  addReadingSpeedRecord: (record: ReadingSpeedRecord) => void;

  // Reading Hour Record actions (for heatmap)
  addReadingHourRecord: (hour: number, day: number, minutes: number) => void;

  // Character actions
  addCharacter: (character: Omit<Character, 'id'>) => string;
  updateCharacter: (id: string, updates: Partial<Character>) => void;
  removeCharacter: (id: string) => void;
  getCharacters: (bookId: string) => Character[];
  addCharacterRelationship: (characterId: string, targetId: string, type: Character['relationships'][0]['type']) => void;
  
  // Social features - Book Clubs
  addBookClub: (club: Omit<BookClub, 'id'>) => string;
  updateBookClub: (id: string, updates: Partial<BookClub>) => void;
  removeBookClub: (id: string) => void;
  joinBookClub: (clubId: string, userId: string) => void;
  leaveBookClub: (clubId: string, userId: string) => void;
  getBookClubs: () => BookClub[];

  // Social features - Club Messages
  addClubMessage: (message: Omit<ClubMessage, 'id' | 'createdAt'>) => string;
  getClubMessages: (clubId: string) => ClubMessage[];

  // Social features - Recommendations
  addRecommendation: (rec: Omit<BookRecommendation, 'id'>) => string;
  removeRecommendation: (id: string) => void;
  getRecommendations: () => BookRecommendation[];
  generateAIRecommendations: (bookId: string) => Promise<void>;

  // Social features - Friends
  addFriend: (friend: Omit<Friend, 'id'>) => string;
  removeFriend: (id: string) => void;
  getFriends: () => Friend[];

  // Social features - Comments
  addBookComment: (comment: Omit<BookComment, 'id' | 'createdAt' | 'likes' | 'replies'>) => string;
  removeBookComment: (id: string) => void;
  likeBookComment: (id: string) => void;
  addCommentReply: (commentId: string, reply: Omit<BookCommentReply, 'id' | 'createdAt'>) => void;
  getBookComments: (bookId: string) => BookComment[];

  // Social features - Challenges
  addSocialChallenge: (challenge: Omit<SocialChallenge, 'id' | 'current' | 'completed' | 'leaderboard'>) => string;
  updateSocialChallengeProgress: (id: string, progress: number) => void;
  removeSocialChallenge: (id: string) => void;
  shareChallenge: (id: string) => void;
  getSocialChallenges: () => SocialChallenge[];

  // Location actions
  addLocation: (location: Omit<BookLocation, 'id' | 'createdAt' | 'mentions'>) => string;
  updateLocation: (id: string, updates: Partial<BookLocation>) => void;
  removeLocation: (id: string) => void;
  getLocations: (bookId: string) => BookLocation[];

  // Timeline actions
  addTimelineEvent: (event: Omit<TimelineEvent, 'id' | 'createdAt'>) => string;
  updateTimelineEvent: (id: string, updates: Partial<TimelineEvent>) => void;
  removeTimelineEvent: (id: string) => void;
  getTimelineEvents: (bookId: string) => TimelineEvent[];

  // Custom Theme actions
  addCustomTheme: (theme: Omit<CustomTheme, 'id' | 'createdAt'>) => string;
  removeCustomTheme: (id: string) => void;
  applyCustomTheme: (id: string) => void;

  // RSS actions
  addRSSFeed: (feed: Omit<RSSFeed, 'id'>) => string;
  removeRSSFeed: (id: string) => void;
  updateRSSFeed: (id: string, updates: Partial<RSSFeed>) => void;
  addRSSArticle: (article: Omit<RSSArticle, 'id'>) => string;
  removeRSSArticle: (id: string) => void;
  saveRSSArticleAsBook: (articleId: string) => string;

  // Web Article actions
  addWebArticle: (article: Omit<WebArticle, 'id' | 'savedAt'>) => string;
  removeWebArticle: (id: string) => void;
  saveWebArticleAsBook: (id: string) => string;

  // Feature 13: Content Enhancement actions
  addQuote: (quote: Omit<Quote, 'id' | 'createdAt'>) => string;
  removeQuote: (id: string) => void;
  toggleQuoteFavorite: (id: string) => void;
  getQuotes: (bookId?: string) => Quote[];
  addQuizResult: (result: Omit<QuizResult, 'id'>) => string;
  getQuizResults: (bookId: string) => QuizResult[];

  // Feature 14: Smart Reading Assistant actions
  startReadingFlowSession: (bookId: string) => string;
  recordPause: (sessionId: string, position: number, duration: number) => void;
  recordSpeedVariation: (sessionId: string, position: number, wpm: number) => void;
  endReadingFlowSession: (sessionId: string) => void;
  getReadingFlowData: (bookId: string) => ReadingFlowData[];
  
  addSmartReminder: (reminder: Omit<SmartReminder, 'id'>) => string;
  updateSmartReminder: (id: string, updates: Partial<SmartReminder>) => void;
  removeSmartReminder: (id: string) => void;
  
  startFocusModeSession: (bookId: string, blurIntensity: number, highlightIntensity: number) => string;
  endFocusModeSession: (sessionId: string) => void;
  
  startPomodoroSession: (bookId: string, workDuration: number, breakDuration: number) => string;
  updatePomodoroStatus: (sessionId: string, status: PomodoroSession['status']) => void;
  completePomodoro: (sessionId: string) => void;
  getPomodoroSessions: (bookId: string) => PomodoroSession[];

  // Feature 16: Advanced Search actions
  searchAllBooks: (query: string, type?: 'all' | 'characters' | 'locations' | 'quotes' | 'text') => Promise<GlobalSearchResult[]>;
  addSearchToHistory: (query: string) => void;
  clearSearchHistory: () => void;
  getSearchHistory: () => string[];
}
