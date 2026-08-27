// src/app/api/sessions/route.ts
// DATA INTO FILE: User authentication state, session configurations, rename payloads.
// DATA OUT OF FILE: CRUD operations yielding active tracking records from MongoDB. Includes context_boost toggle tracking.
// AI CONTEXT: Fixed DELETE method to properly accept and parse JSON body payloads containing session_id.

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import getMongoClient from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const mode = req.nextUrl.searchParams.get('mode') || 'NORMAL_LOCAL';
    try {
        const client = await getMongoClient();
        const sessions = await client.db('atomesus').collection('sessions')
            .find({ user_id: user.id, mode: mode })
            .project({ session_id: 1, title: 1, updated_at: 1, summary: 1, is_context_boost: 1 })
            .sort({ updated_at: -1 })
            .toArray();
        return NextResponse.json({ sessions });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { session_id, mode, title, is_context_boost = false } = await req.json();
    try {
        const client = await getMongoClient();
        await client.db('atomesus').collection('sessions').insertOne({
            session_id, user_id: user.id, mode, title, summary: "", is_context_boost, updated_at: new Date()
        });
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function PUT(req: NextRequest) {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    try {
        const { session_id, title, is_context_boost } = await req.json();
        if (!session_id) return NextResponse.json({ error: 'Missing session keys' }, { status: 400 });

        const updateData: any = { updated_at: new Date() };
        if (title !== undefined) updateData.title = title;
        if (is_context_boost !== undefined) updateData.is_context_boost = is_context_boost;

        const client = await getMongoClient();
        const result = await client.db('atomesus').collection('sessions').updateOne(
            { session_id: session_id, user_id: user.id },
            { $set: updateData }
        );
        return NextResponse.json({ success: result.modifiedCount > 0 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest) {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    try {
        // FIXED: Extracting session_id from the JSON body instead of the URL
        const body = await req.json();
        const sessionId = body.session_id;

        if (!sessionId) return NextResponse.json({ error: 'Missing session ID' }, { status: 400 });

        const client = await getMongoClient();
        await client.db('atomesus').collection('messages').deleteMany({ session_id: sessionId, user_id: user.id });
        await client.db('atomesus').collection('sessions').deleteOne({ session_id: sessionId, user_id: user.id });
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
