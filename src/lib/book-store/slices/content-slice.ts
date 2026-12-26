// Inhalts-Quellen: RSS-Feeds, Web-Artikel, Zitate-Sammlung, Quiz.
import type { StateCreator } from 'zustand';
import type {
  QuizResult,
  Quote,
  RSSArticle,
  RSSFeed,
  WebArticle,
} from '../types';
import type { BookStore } from '../book-store';
import { generateId } from '../helpers';
import { utf8ToBase64 } from '../../utils';

export interface ContentSlice {
  rssFeeds: RSSFeed[];
  rssArticles: RSSArticle[];
  webArticles: WebArticle[];

  // Feature 13: Content Enhancement
  quotes: Quote[];
  quizResults: QuizResult[];

  // Feature 14: Smart Reading Assistant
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
}

export const createContentSlice: StateCreator<BookStore, [], [], ContentSlice> = (set, get) => ({
      // Content Discovery
      rssFeeds: [],
      rssArticles: [],
      webArticles: [],
      // Feature 13: Content Enhancement
      quotes: [],
      quizResults: [],
      // RSS actions
      addRSSFeed: (feed) => {
        const id = generateId();
        set((state) => ({ rssFeeds: [...state.rssFeeds, { ...feed, id }] }));
        return id;
      },
      removeRSSFeed: (id) => {
        set((state) => ({
          rssFeeds: state.rssFeeds.filter((f) => f.id !== id),
          rssArticles: state.rssArticles.filter((a) => a.feedId !== id),
        }));
      },
      updateRSSFeed: (id, updates) => {
        set((state) => ({
          rssFeeds: state.rssFeeds.map((f) => (f.id === id ? { ...f, ...updates } : f)),
        }));
      },
      addRSSArticle: (article) => {
        const id = generateId();
        set((state) => ({ rssArticles: [...state.rssArticles, { ...article, id }] }));
        return id;
      },
      removeRSSArticle: (id) => {
        set((state) => ({ rssArticles: state.rssArticles.filter((a) => a.id !== id) }));
      },
      saveRSSArticleAsBook: (articleId) => {
        const article = get().rssArticles.find((a) => a.id === articleId);
        if (article) {
          const bookId = get().addBook({
            title: article.title,
            format: 'txt',
            file: `data:text/plain;base64,${utf8ToBase64(article.content)}`,
            fileSize: article.content.length,
          });
          return bookId;
        }
        return '';
      },
      // Web Article actions
      addWebArticle: (article) => {
        const id = generateId();
        set((state) => ({
          webArticles: [...state.webArticles, { ...article, id, savedAt: Date.now() }],
        }));
        return id;
      },
      removeWebArticle: (id) => {
        set((state) => ({ webArticles: state.webArticles.filter((a) => a.id !== id) }));
      },
      saveWebArticleAsBook: (id) => {
        const article = get().webArticles.find((a) => a.id === id);
        if (article) {
          const bookId = get().addBook({
            title: article.title,
            author: article.author,
            format: 'txt',
            file: `data:text/plain;base64,${utf8ToBase64(article.content)}`,
            fileSize: article.content.length,
          });
          return bookId;
        }
        return '';
      },
      // Feature 13: Content Enhancement actions
      addQuote: (quote) => {
        const id = generateId();
        set((state) => ({
          quotes: [...state.quotes, { ...quote, id, createdAt: Date.now() }],
        }));
        return id;
      },
      removeQuote: (id) => {
        set((state) => ({ quotes: state.quotes.filter((q) => q.id !== id) }));
      },
      toggleQuoteFavorite: (id) => {
        set((state) => ({
          quotes: state.quotes.map((q) =>
            q.id === id ? { ...q, isFavorite: !q.isFavorite } : q
          ),
        }));
      },
      getQuotes: (bookId) => {
        if (bookId) {
          return get().quotes.filter((q) => q.bookId === bookId);
        }
        return get().quotes;
      },
      addQuizResult: (result) => {
        const id = generateId();
        set((state) => ({
          quizResults: [...state.quizResults, { ...result, id }],
        }));
        return id;
      },
      getQuizResults: (bookId) => get().quizResults.filter((r) => r.bookId === bookId),
});
