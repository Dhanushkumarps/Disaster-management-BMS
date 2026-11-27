import { WebWorkerMLCEngineHandler } from "@mlc-ai/web-llm";

/**
 * WebWorkerMLCEngineHandler handles messages from the main thread
 * and translates them into calls to the MLCEngine.
 */
const handler = new WebWorkerMLCEngineHandler();

self.onmessage = (msg: MessageEvent) => {
  handler.onmessage(msg);
};
