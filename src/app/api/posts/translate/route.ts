import { NextResponse } from 'next/server';
import { Thread, Match, Team } from '@prisma/client';
import axios from 'axios';
import * as t from 'io-ts';
import decode from '@/lib/decode';
import { match } from 'assert';
import { memo } from 'react';


const ResponseData = t.array(t.type({
  translation_text: t.string
}));


// map postId to translation string
const memoryCache = new Map<number, string>();


async function translate(text: string): Promise<string> {
  // Truncate content if too large to avoid API overload
  const maxLength = 1000;
  const truncated = text.length > maxLength ? text.slice(0, maxLength) + '...' : text;

  try {
    const res = await axios.post(
      'https://router.huggingface.co/hf-inference/models/Helsinki-NLP/opus-mt-mul-en',
      { inputs: truncated },
      {
        headers: { 'Authorization': `Bearer ${process.env.HUGGING_FACE_API_KEY}` },
        timeout: 1000 * 10,
      }
    );
    const decoded = decode(res.data, ResponseData);
    const translation_text = decoded[0].translation_text;
    return translation_text;
  } catch (err) {
    return text;
  }
}

/**
 * request body needs `text` field
 */
export async function POST(req: Request) {
  const body = await req.json();
  const { text, postId } = body;
  if (!text)
    return NextResponse.json({ error: 'No text to translate' }, { status: 400 });
  if (!postId)
    return NextResponse.json({ error: 'Missing post id' }, { status: 400 });

  try {
    const cached = memoryCache.get(postId);
    const translationText = cached || await translate(text);
    if (!cached)
      memoryCache.set(postId, translationText);
    if (!translationText)
      return NextResponse.json({ error: 'Translation failed' }, { status: 404 });
    return NextResponse.json({ text: translationText }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error }, { status: 500 });
  }
}
