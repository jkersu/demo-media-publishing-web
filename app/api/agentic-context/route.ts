import { NextRequest, NextResponse } from 'next/server';
import { Signals } from '@snowplow/signals-node';

// The agentic context configured in Snowplow Console. It captures the reader's
// recent session activity and pairs it with a prompt so it can be dropped
// straight into an LLM.
const AGENTIC_CONTEXT_NAME = 'media_agentic_contexts';

export async function POST(request: NextRequest) {
  try {
    // The client reads the current domain_sessionid (see getSessionId in
    // recommendations.ts) and passes it here — fetching an agentic context is a
    // server-side operation.
    const { sessionId } = await request.json();

    if (!sessionId) {
      return NextResponse.json(
        { error: 'Session ID is required' },
        { status: 400 }
      );
    }

    const baseUrl = process.env.SIGNALS_API_URL;
    const apiKey = process.env.SNOWPLOW_CONSOLE_API_KEY;
    const apiKeyId = process.env.SNOWPLOW_CONSOLE_API_KEY_ID;
    const organizationId = process.env.SNOWPLOW_CONSOLE_ORG_ID;

    if (!baseUrl || !apiKey || !apiKeyId || !organizationId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Signals environment variables are not configured. Required: SIGNALS_API_URL, SNOWPLOW_CONSOLE_API_KEY, SNOWPLOW_CONSOLE_API_KEY_ID, SNOWPLOW_CONSOLE_ORG_ID',
          context: null,
          narrative: null,
        },
        { status: 500 }
      );
    }

    const signals = new Signals({
      baseUrl,
      apiKey,
      apiKeyId,
      organizationId,
    });

    // Retrieve the agentic context in both formats:
    //   - json      -> structured AgenticContextResponse (context.events)
    //   - narrative -> LLM-ready plain-text summary
    const context = await signals.getAgenticContext({
      name: AGENTIC_CONTEXT_NAME,
      identifier: sessionId,
      format: 'json',
    });

    const narrative = await signals.getAgenticContext({
      name: AGENTIC_CONTEXT_NAME,
      identifier: sessionId,
      format: 'narrative',
    });

    // Print the results to the (server) console.
    console.log('=== Agentic context (json) ===');
    console.log(JSON.stringify(context, null, 2));
    console.log('=== Agentic context (narrative) ===');
    console.log(narrative);

    return NextResponse.json({
      success: true,
      context,
      narrative,
    });

  } catch (error) {
    console.error('Error in agentic context API route:', error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        context: null,
        narrative: null,
      },
      { status: 500 }
    );
  }
}
