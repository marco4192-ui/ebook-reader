// Soziale Features: Buchclubs, Kommentare, Freunde, Empfehlungen, Social-Challenges.
import type { StateCreator } from 'zustand';
import type {
  Book,
  BookClub,
  BookComment,
  BookCommentReply,
  BookRecommendation,
  ClubMessage,
  Friend,
  SocialChallenge,
} from '../types';
import type { BookStore } from '../book-store';
import { generateId } from '../helpers';

export interface SocialSlice {
  bookClubs: BookClub[];
  clubMessages: ClubMessage[];
  recommendations: BookRecommendation[];
  friends: Friend[];
  bookComments: BookComment[];
  socialChallenges: SocialChallenge[];

  // Feature 8: Organisation & Verwaltung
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
}

export const createSocialSlice: StateCreator<BookStore, [], [], SocialSlice> = (set, get) => ({
      // Social features state
      bookClubs: [],
      clubMessages: [],
      recommendations: [],
      friends: [],
      bookComments: [],
      socialChallenges: [],
      // Social features - Book Clubs
      addBookClub: (club) => {
        const id = generateId();
        set((state) => ({ bookClubs: [...state.bookClubs, { ...club, id }] }));
        return id;
      },
      updateBookClub: (id, updates) => {
        set((state) => ({
          bookClubs: state.bookClubs.map((c) => (c.id === id ? { ...c, ...updates } : c)),
        }));
      },
      removeBookClub: (id) => {
        set((state) => ({
          bookClubs: state.bookClubs.filter((c) => c.id !== id),
          clubMessages: state.clubMessages.filter((m) => m.clubId !== id),
        }));
      },
      joinBookClub: (clubId, userId) => {
        set((state) => ({
          bookClubs: state.bookClubs.map((c) =>
            c.id === clubId && !c.memberIds.includes(userId)
              ? { ...c, memberIds: [...c.memberIds, userId] }
              : c
          ),
        }));
      },
      leaveBookClub: (clubId, userId) => {
        set((state) => ({
          bookClubs: state.bookClubs.map((c) =>
            c.id === clubId ? { ...c, memberIds: c.memberIds.filter((id) => id !== userId) } : c
          ),
        }));
      },
      getBookClubs: () => get().bookClubs,
      // Social features - Club Messages
      addClubMessage: (message) => {
        const id = generateId();
        set((state) => ({
          clubMessages: [...state.clubMessages, { ...message, id, createdAt: Date.now() }],
        }));
        return id;
      },
      getClubMessages: (clubId) => get().clubMessages.filter((m) => m.clubId === clubId),
      // Social features - Recommendations
      addRecommendation: (rec) => {
        const id = generateId();
        set((state) => ({ recommendations: [...state.recommendations, { ...rec, id }] }));
        return id;
      },
      removeRecommendation: (id) => {
        set((state) => ({ recommendations: state.recommendations.filter((r) => r.id !== id) }));
      },
      getRecommendations: () => get().recommendations,
      generateAIRecommendations: async (bookId) => {
        const book = get().books.find((b) => b.id === bookId);
        if (!book) return;

        try {
          const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bookTitle: book.title, author: book.author, forRecommendations: true }),
          });
          const data = await response.json();

          if (data.recommendations) {
            data.recommendations.forEach((rec: { title: string; author: string; reason: string; score: number }) => {
              get().addRecommendation({
                bookId: '',
                title: rec.title,
                author: rec.author,
                reason: rec.reason,
                score: rec.score,
                source: 'ai',
              });
            });
          }
        } catch (error) {
          console.error('Failed to generate recommendations:', error);
        }
      },
      // Social features - Friends
      addFriend: (friend) => {
        const id = generateId();
        set((state) => ({ friends: [...state.friends, { ...friend, id }] }));
        return id;
      },
      removeFriend: (id) => {
        set((state) => ({ friends: state.friends.filter((f) => f.id !== id) }));
      },
      getFriends: () => get().friends,
      // Social features - Comments
      addBookComment: (comment) => {
        const id = generateId();
        set((state) => ({
          bookComments: [...state.bookComments, { ...comment, id, createdAt: Date.now(), likes: 0, replies: [] }],
        }));
        return id;
      },
      removeBookComment: (id) => {
        set((state) => ({ bookComments: state.bookComments.filter((c) => c.id !== id) }));
      },
      likeBookComment: (id) => {
        set((state) => ({
          bookComments: state.bookComments.map((c) =>
            c.id === id ? { ...c, likes: c.likes + 1 } : c
          ),
        }));
      },
      addCommentReply: (commentId, reply) => {
        set((state) => ({
          bookComments: state.bookComments.map((c) =>
            c.id === commentId
              ? { ...c, replies: [...c.replies, { ...reply, id: generateId(), createdAt: Date.now() }] }
              : c
          ),
        }));
      },
      getBookComments: (bookId) => get().bookComments.filter((c) => c.bookId === bookId),
      // Social features - Challenges
      addSocialChallenge: (challenge) => {
        const id = generateId();
        set((state) => ({
          socialChallenges: [...state.socialChallenges, { ...challenge, id, current: 0, completed: false, leaderboard: [] }],
        }));
        return id;
      },
      updateSocialChallengeProgress: (id, progress) => {
        set((state) => ({
          socialChallenges: state.socialChallenges.map((c) =>
            c.id === id ? { ...c, current: progress, completed: progress >= c.target } : c
          ),
        }));
      },
      removeSocialChallenge: (id) => {
        set((state) => ({ socialChallenges: state.socialChallenges.filter((c) => c.id !== id) }));
      },
      shareChallenge: (id) => {
        set((state) => ({
          socialChallenges: state.socialChallenges.map((c) =>
            c.id === id ? { ...c, isShared: true } : c
          ),
        }));
      },
      getSocialChallenges: () => get().socialChallenges,
});
