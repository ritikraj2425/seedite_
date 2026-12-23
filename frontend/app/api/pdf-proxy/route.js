import { NextResponse } from 'next/server';

// Hosts our PDFs are served from. To add one without a code change, set PDF_ALLOWED_HOSTS
// (comma-separated host names).
const ALLOWED_HOSTS = new Set([
    'dr6ydg7wb58lc.cloudfront.net',
    'd3hn6oc6q0o5gi.cloudfront.net',
    'cdn.seedite.in',
    ...(process.env.PDF_ALLOWED_HOSTS || '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean),
]);

function parseAllowedUrl(value) {
    try {
        const url = new URL(value);
        const ok = url.protocol === 'https:' && !url.port && !url.username && !url.password
            && ALLOWED_HOSTS.has(url.hostname);
        return ok ? url : null;
    } catch {
        return null;
    }
}

export async function GET(request) {
    const value = new URL(request.url).searchParams.get('url');
    if (!value) {
        return NextResponse.json({ error: 'Missing PDF URL' }, { status: 400 });
    }

    const url = parseAllowedUrl(value);
    if (!url) {
        return NextResponse.json({ error: 'PDF URL not allowed' }, { status: 400 });
    }

    try {
        // No redirects: an allowed host must not be able to send us somewhere else.
        const response = await fetch(url, { redirect: 'error' });

        if (!response.ok) {
            console.error(`PDF Proxy Fetch Error: ${response.status} ${response.statusText}`);
            return NextResponse.json({ error: 'Failed to fetch PDF from source' }, { status: response.status });
        }

        return new NextResponse(response.body, {
            headers: {
                'Content-Type': 'application/pdf',
                'Cache-Control': 'public, max-age=3600',
                'X-Content-Type-Options': 'nosniff',
            },
        });
    } catch (error) {
        console.error('PDF Proxy Internal Error:', error);
        return NextResponse.json({ error: 'Internal Server Error refreshing PDF' }, { status: 500 });
    }
}
