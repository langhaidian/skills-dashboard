import { NextResponse } from 'next/server';
import { SKILLS_BASE_URL } from '../../../lib/skill-slug';
import { searchFallbackSkills } from '../../../lib/skills-fallback';

const SEARCH_TIMEOUT_MS = 5000;

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q')?.trim() || '';
    const parsedLimit = Number.parseInt(searchParams.get('limit') || '10', 10);
    const limit = Number.isNaN(parsedLimit) ? 10 : Math.min(Math.max(parsedLimit, 1), 50);

    if (!q) {
        return NextResponse.json({ skills: [] });
    }

    if (process.env.SKILLS_ALLOW_REMOTE === '0') {
        return NextResponse.json({
            skills: searchFallbackSkills(q, limit),
            fallback: true,
        });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS);

    try {
        const res = await fetch(
            `${SKILLS_BASE_URL}/api/search?q=${encodeURIComponent(q)}&limit=${limit}`,
            { signal: controller.signal }
        );
        if (!res.ok) {
            return NextResponse.json({
                skills: searchFallbackSkills(q, limit),
                fallback: true,
            });
        }
        const data = await res.json();
        return NextResponse.json(data);
    } catch {
        return NextResponse.json({
            skills: searchFallbackSkills(q, limit),
            fallback: true,
        });
    } finally {
        clearTimeout(timer);
    }
}
