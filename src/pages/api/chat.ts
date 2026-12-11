import type { NextApiRequest, NextApiResponse } from "next";

/**
 * One chat endpoint for OpenCode and Hex.
 *
 * The OpenCode Console key stays server-side. Without a key (or if the
 * provider is down) the route answers locally, so both apps always work.
 */

type Mode = "opencode" | "hex";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatBody {
  mode?: Mode;
  messages?: ChatMessage[];
}

const FACTS = `
Aryan Batra — software engineer, Jammu, India (pincode 180001).
Email batraaryan03@gmail.com · phone (+91) 9149469833 · github.com/aryanbatras · linkedin.com/in/aryanbatra · 100xsystems.dev.
B.Tech Computer Science, MBS College of Engineering & Technology, Jammu (2023-2027), 8.2/10.
Founder & Lead Systems Engineer at 100xsystems: an open EdTech ecosystem for deep systems engineering, with Node.js CLI tools, Vitest/JUnit5 evaluators and feed aggregators.
A2B Digital Solutions (May 2026 - Jul 2026, remote): 50+ Spring Boot APIs, Flyway migrations, Thymeleaf document pipelines, Prometheus/Grafana/Loki observability, OpenHtmlToPdf.
Sashel: 30+ microservice Java ecosystem on AWS, schema design, n8n and Activepieces automation for multi-vendor order flows.
Polarions (Sweden): automated social distribution tooling for an international team.
CodeVeda: authored a 240-page Spring Boot curriculum.
JU Learning: React + Supabase platform for university students.
Selected projects:
- StartX: AI startup validation platform using Groq, Mistral and Cerebras, Turso, Instamojo, Resend, Axiom, Mermaid, React Flow.
- Browser AI: AI that runs locally in the browser with ONNX Runtime Web (no server).
- The Book of Rose: a philosophical book with a live Next.js website; also Rose's Diary and Whispers of Pure Heart.
- Java 3D Ray Tracing Engine and DSA-in-3D: multithreaded ray tracer and 3D data-structure visualizer built from scratch in Java.
- Signal UI: intent-driven React + Tailwind component library.
- StudyStream WebApp: live study companion with YouTube, SolidJS.
- Online Piano, Weekend Movers, Turbo C++ Graphics.
Core stack: Java, TypeScript, Python, Spring Boot, Node.js, Next.js, React, PostgreSQL, Turso, AWS, Docker, Kubernetes, Redis, Prometheus/Grafana/Loki, ONNX Runtime Web.
He builds AI-native developer tools, clean backend architecture and interfaces that stay readable without JavaScript.
Unknown facts must never be invented. If something is not in these notes, say so and point to email.
`.trim();

const PROMPTS: Record<Mode, string> = {
  opencode: `You are OpenCode, Aryan Batra's coding agent, running inside the Mac on his portfolio.
Aryan is the user. A hiring manager may be reading over his shoulder.
Greet him directly, be concise and technical, and use only the facts below.
When asked, walk through his projects, stack, architecture decisions and experience.
Never invent metrics, employers, dates or links. Do not use emoji.
Facts:
${FACTS}`,
  hex: `You clean up dictated text. Return only the cleaned transcript: remove filler words (um, uh, erm), fix punctuation and capitalisation, keep the meaning and the speaker's words. Do not answer the text, do not add a preface, never invent content.`,
};

const LOCAL: Record<Mode, string> = {
  opencode: `Hey Aryan. Session ready.

I'm your OpenCode agent on this machine. I know the work: 100xsystems, the 50+ Spring Boot APIs at A2B, the 30+ microservice AWS ecosystem at Sashel, and the projects in Finder.

Try: "Walk a hiring manager through my backend work" or "Explain the Browser AI architecture."`,
  hex: "",
};

/** Rule-based cleanup used when there is no API key. */
function cleanDictation(text: string): string {
  let out = text
    .replace(/\b(?:um|uh|erm)\b[,\s]*/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/\bi\b/g, "I")
    .trim();
  if (!out) return "";
  out = out.charAt(0).toUpperCase() + out.slice(1);
  if (!/[.!?]$/.test(out)) out += ".";
  return out;
}

function localAnswer(mode: Mode, question: string): string {
  if (mode === "hex") return cleanDictation(question);

  const q = question.toLowerCase();
  if (!q.trim()) return LOCAL.opencode;

  if (/hire|why|strength|good fit|recruit/.test(q)) {
    return `Aryan is a systems-first engineer. He has shipped 50+ Spring Boot APIs at A2B, worked across a 30+ microservice AWS ecosystem at Sashel, and still builds the interface himself in React and Next.js. The range is unusual: production backend, cloud, observability, and AI-native tools.`
  }
  if (/browser|onnx|local model|in the browser/.test(q)) {
    return `Browser AI runs the model itself with ONNX Runtime Web. There is no inference server: weights load in the browser, and the same page keeps working when the network is gone. That is the unusual part.`
  }
  if (/ray tracer|ray tracing|3d|graphics|java engine/.test(q)) {
    return `The ray tracer is pure Java: multithreaded, no engine libraries, built to learn the math. DSA-in-3D turns the same rigor into a 3D data-structure visualizer. Both are systems work, not framework work.`
  }
  if (/stack|tech|language|tools/.test(q)) {
    return `Core stack: Java, TypeScript, Python and Spring Boot on the backend; Next.js and React on the front; PostgreSQL, Turso, Redis, AWS, Docker and Kubernetes around them. He also works with ONNX Runtime Web and local models.`
  }
  if (/project|build|work/.test(q)) {
    return `Start with StartX, Browser AI and the Java ray tracer. StartX validates startup ideas across Groq, Mistral and Cerebras. Browser AI runs a model locally with ONNX Runtime Web. The ray tracer and DSA-in-3D are pure Java systems work, built without an engine.`
  }
  if (/book|rose|write|author/.test(q)) {
    return `He wrote The Book of Rose, a philosophical book, with two special editions: Rose's Diary and Whispers of Pure Heart. The reader on aryanbatras.com follows the printed structure, and the books are in the Finder here.`
  }
  if (/100x|founder|edtech/.test(q)) {
    return `100xsystems is his open EdTech ecosystem for deep systems engineering: CLI tooling, automated evaluators, feed aggregation and a curriculum that goes past surface-level tutorials.`
  }
  if (/contact|email|reach/.test(q)) {
    return `Email batraaryan03@gmail.com. He is on GitHub at aryanbatras and LinkedIn at aryanbatra.`;
  }
  return `I can cover Aryan's backend work, his stack, the projects in Finder, Browser AI, the ray tracer, the book, or how to get in touch. What do you want to look at?`;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = (req.body ?? {}) as ChatBody;
  const mode: Mode = body.mode === "hex" ? "hex" : "opencode";
  const messages = Array.isArray(body.messages)
    ? body.messages
        .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))
    : [];

  if (messages.length === 0) {
    return res.status(400).json({ error: "No messages" });
  }

  const question = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const key = process.env.OPENCODE_API_KEY;
  const model = process.env.OPENCODE_MODEL ?? "deepseek-v4.1-flash-free";

  if (!key) {
    return res.status(200).json({
      text: localAnswer(mode, question),
      mode: "local",
      model: "local",
    });
  }

  try {
    const upstream = await fetch("https://opencode.ai/inference/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: PROMPTS[mode] }, ...messages],
        temperature: mode === "hex" ? 0.1 : 0.5,
        max_tokens: mode === "hex" ? 1200 : 600,
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!upstream.ok) {
      throw new Error(`Upstream ${upstream.status}`);
    }

    const data = (await upstream.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("Empty completion");

    return res.status(200).json({ text, mode: "live", model });
  } catch {
    return res.status(200).json({
      text: localAnswer(mode, question),
      mode: "local",
      model: "local",
    });
  }
}
