import { NextRequest, NextResponse } from 'next/server';
import { buildGutendexUrl, mapGutendexResponse, type GutendexResponse } from '@/lib/gutenberg';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const languages = searchParams.get('languages') || 'de,en';

    // Use Gutenberg API (Format-Mapping geteilt mit dem Panel in src/lib/gutenberg.ts)
    const response = await fetch(
      buildGutendexUrl('https://gutendex.com/books', { page, languages, search }),
    );

    if (!response.ok) {
      throw new Error('Failed to fetch from Gutenberg');
    }

    const data = (await response.json()) as GutendexResponse;
    return NextResponse.json(mapGutendexResponse(data));
  } catch (error) {
    console.error('Gutenberg API error:', error);
    return NextResponse.json({
      books: [],
      count: 0,
      error: 'Fehler beim Laden der Bücher',
    });
  }
}
