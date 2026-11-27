import { CreateWebWorkerMLCEngine, type InitProgressReport, type WebWorkerMLCEngine, type ChatCompletionMessageParam } from "@mlc-ai/web-llm";

// The model we'll use - Qwen 2.5 0.5B is very small and fast for mobile/web
const DEFAULT_MODEL = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";

export type AIStatus = "idle" | "loading" | "ready" | "error";

class AIManager {
  private engine: WebWorkerMLCEngine | null = null;
  private status: AIStatus = "idle";
  private onProgress: ((report: InitProgressReport) => void) | null = null;

  async init(progressCallback?: (report: InitProgressReport) => void) {
    if (this.engine) return;
    
    this.status = "loading";
    this.onProgress = progressCallback || null;

    try {
      // Use CreateWebWorkerMLCEngine for worker-based initialization
      const worker = new Worker(new URL("./worker.ts", import.meta.url), {
        type: "module",
      });

      this.engine = await CreateWebWorkerMLCEngine(
        worker,
        DEFAULT_MODEL,
        {
          initProgressCallback: (report) => {
            console.log("AI Init Progress:", report.text);
            if (this.onProgress) this.onProgress(report);
          },
        }
      );
      this.status = "ready";
      console.log("AI Engine Ready");
    } catch (err) {
      this.status = "error";
      console.error("Failed to initialize AI Engine:", err);
      throw err;
    }
  }

  async chat(message: string, onUpdate?: (text: string) => void) {
    if (!this.engine) throw new Error("AI Engine not initialized");

    const messages = [
      { role: "system", content: "You are an AI assistant in the DisasterNet emergency communication system. Provide helpful, concise survival and first aid advice even when offline. Be professional and direct." },
      { role: "user", content: message },
    ];

    let fullText = "";
    
    const chunks = await this.engine.chat.completions.create({
      messages: messages as ChatCompletionMessageParam[],
      stream: true,
    });

    for await (const chunk of chunks) {
      const content = chunk.choices[0]?.delta?.content || "";
      fullText += content;
      if (onUpdate) onUpdate(fullText);
    }

    return fullText;
  }

  getStatus() {
    return this.status;
  }
}

export const aiManager = new AIManager();
