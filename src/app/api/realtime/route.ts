import { NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/auth-session';
import { realtimeBus } from '@/lib/local-db';

export async function GET(req: NextRequest) {
  const { user } = await getCurrentUser();
  if (!user) {
    return new Response('Unauthorized', { status: 401 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      send('connected', { status: 'connected', timestamp: new Date().toISOString() });

      const onUpdate = (payload: unknown) => {
        send('warehouse_update', payload);
      };

      realtimeBus.on('warehouse_update', onUpdate);

      const heartbeat = setInterval(() => {
        send('ping', { timestamp: new Date().toISOString() });
      }, 15000);

      req.signal.addEventListener('abort', () => {
        clearInterval(heartbeat);
        realtimeBus.off('warehouse_update', onUpdate);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
