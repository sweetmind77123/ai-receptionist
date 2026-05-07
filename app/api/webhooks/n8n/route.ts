import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    if (!body.secret || body.secret !== process.env.WEBHOOK_SECRET) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    if (!body.tenant_id || !body.outcome) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const { error: callError } = await supabase
      .from('calls')
      .insert({
        tenant_id:      body.tenant_id,
        retell_call_id: body.retell_call_id ?? null,
        caller_number:  body.caller_number ?? null,
        duration_secs:  body.duration_secs ?? null,
        outcome:        body.outcome,
        summary:        body.summary ?? null,
        transcript:     body.transcript ?? null,
        called_at:      body.called_at ?? new Date().toISOString()
      })

    if (callError) {
      console.error('Supabase insert error:', callError)
      return NextResponse.json(
        { error: 'Database error' },
        { status: 500 }
      )
    }

    const today = new Date().toISOString().split('T')[0]

    await supabase.rpc('upsert_daily_metric', {
      p_tenant_id: body.tenant_id,
      p_date:      today,
      p_outcome:   body.outcome,
      p_duration:  body.duration_secs ?? 0
    })

    return NextResponse.json({ ok: true }, { status: 200 })

  } catch (err) {
    console.error('Webhook error:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}