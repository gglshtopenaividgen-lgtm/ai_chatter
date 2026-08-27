// src/app/api/messages/route.ts
// DATA INTO FILE: HTTP GET request with a sessionId search parameter.
// DATA OUT OF FILE: Array of message objects corresponding to the session.
// AI CONTEXT: Safe extraction logic with extensive Try/Catch for timeout debugging.

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import getMongoClient from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const sessionId = req.nextUrl.searchParams.get('sessionId');
        if (!sessionId) return NextResponse.json({ error: 'Missing sessionId parameter' }, { status: 400 });

        const client = await getMongoClient();
        
        // Ensure the db name perfectly matches your setup ('atomesus' or 'ai-chatter')
        const messages = await client.db('atomesus').collection('messages')
            .find({ session_id: sessionId, user_id: user.id })
            .sort({ timestamp: 1 }) // Chronological order
            .toArray();

        return NextResponse.json({ messages });

    } catch (error: any) {
        console.error("MongoDB Messages Error:", error.message);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
