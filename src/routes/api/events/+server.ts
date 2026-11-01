import { listen } from '#lib/server/state.ts';
import type { RequestHandler } from './$types';

/** Server-sent events: one `data:` line of JSON per ServerEvent. */
export const GET: RequestHandler = ({ request }) => {
	let stop = () => {};
	const stream = new ReadableStream<string>({
		start(controller) {
			const send = (e: unknown) => controller.enqueue(`data: ${JSON.stringify(e)}\n\n`);
			const ping = setInterval(() => controller.enqueue(': ping\n\n'), 15000);
			const off = listen(send);
			stop = () => {
				clearInterval(ping);
				off();
			};
			request.signal.addEventListener('abort', () => {
				stop();
				try {
					controller.close();
				} catch {
					// Already closed.
				}
			});
			controller.enqueue(': open\n\n');
		},
		cancel() {
			stop();
		}
	});
	return new Response(stream.pipeThrough(new TextEncoderStream()), {
		headers: {
			'content-type': 'text/event-stream',
			'cache-control': 'no-cache',
			connection: 'keep-alive'
		}
	});
};
