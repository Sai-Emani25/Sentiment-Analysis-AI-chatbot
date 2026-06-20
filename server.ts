import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini client lazily
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim() === "") {
    return null;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Memory logs for historical streaming (Simulates BigQuery insights stream)
interface AnalysisRecord {
  id: string;
  timestamp: string;
  inputText: string;
  sentiment: "Positive" | "Neutral" | "Negative";
  score: number;
  emotions: string[];
  sarcasmDetected: boolean;
  sarcasmConfidence: number;
  sarcasmExplanation: string;
  language: string;
  translatedText: string;
  keyPhrases: string[];
  summary: string;
  persona: string;
  durationMs: number;
  isRealGemini: boolean;
}

// Initial preloaded mock data to simulate "Established Legacy Datasets"
const legacyDatasets: AnalysisRecord[] = [
  {
    id: "leg-101",
    timestamp: new Date(Date.now() - 3600000 * 24 * 5).toISOString(),
    inputText: "Oh, great! Another security update that resets all my custom layout preferences. Just what I needed today.",
    sentiment: "Negative",
    score: -0.75,
    emotions: ["frustration", "sarcasm", "annoyance"],
    sarcasmDetected: true,
    sarcasmConfidence: 95,
    sarcasmExplanation: "Highly sarcastic expression of satisfaction ('Oh, great!') immediately countered by frustration regarding a recurring grievance.",
    language: "English",
    translatedText: "Oh, great! Another security update that resets all my custom layout preferences. Just what I needed today.",
    keyPhrases: ["Oh, great!", "resets all my custom layout preferences", "Just what I needed"],
    summary: "A customer expresses high frustration and heavy sarcasm regarding preferences reset by software updates.",
    persona: "Social Monitor",
    durationMs: 412,
    isRealGemini: false,
  },
  {
    id: "leg-102",
    timestamp: new Date(Date.now() - 3600000 * 12 * 7).toISOString(),
    inputText: "Muchísimas gracias por el soporte rápido. Estaba preocupado por el rendimiento, pero solucionaron el problema en minutos.",
    sentiment: "Positive",
    score: 0.92,
    emotions: ["gratitude", "satisfaction", "relief"],
    sarcasmDetected: false,
    sarcasmConfidence: 5,
    sarcasmExplanation: "Literal translation and straightforward enthusiastic feedback expressing rapid support resolution.",
    language: "Spanish",
    translatedText: "Thank you very much for the quick support. I was worried about performance, but they fixed the problem in minutes.",
    keyPhrases: ["Muchísimas gracias", "soporte rápido", "solucionaron el problema en minutos"],
    summary: "The customer expresses deep gratitude and relief after extremely fast tech support intervention.",
    persona: "Customer Support",
    durationMs: 388,
    isRealGemini: false,
  },
  {
    id: "leg-103",
    timestamp: new Date(Date.now() - 3600000 * 6 * 10).toISOString(),
    inputText: "I bought the device expecting advanced analytics, but it is basically a standard pedometer with premium branding. It's okay, but nothing groundbreaking.",
    sentiment: "Neutral",
    score: 0.05,
    emotions: ["anticipation", "disappointment", "acceptance"],
    sarcasmDetected: false,
    sarcasmConfidence: 12,
    sarcasmExplanation: "The text balances minor utility ('it's okay') with mild letdown of premium performance expectations.",
    language: "English",
    translatedText: "I bought the device expecting advanced analytics, but it is basically a standard pedometer with premium branding. It's okay, but nothing groundbreaking.",
    keyPhrases: ["expecting advanced analytics", "standard pedometer", "It's okay, but nothing groundbreaking"],
    summary: "A mixed customer review noting that the product functions reasonably well but fails to fulfill marketing hype.",
    persona: "Product Analyst",
    durationMs: 250,
    isRealGemini: false,
  },
  {
    id: "leg-104",
    timestamp: new Date(Date.now() - 3600000 * 2 * 12).toISOString(),
    inputText: "Your system is so user-friendly that I spent three hours looking for the 'Invoice PDF' button. Magnificent documentation.",
    sentiment: "Negative",
    score: -0.85,
    emotions: ["frustration", "sarcasm", "regret"],
    sarcasmDetected: true,
    sarcasmConfidence: 98,
    sarcasmExplanation: "Irony detected. 'Magnificent documentation' contrasts with 'spent three hours' to locate a elementary invoicing component.",
    language: "English",
    translatedText: "Your system is so user-friendly that I spent three hours looking for the 'Invoice PDF' button. Magnificent documentation.",
    keyPhrases: ["user-friendly", "spent three hours looking", "Magnificent documentation"],
    summary: "A highly sarcastic critique of app navigability and support documentation quality.",
    persona: "UX Evaluator",
    durationMs: 440,
    isRealGemini: false,
  }
];

// Let user add dynamic logs during their live workspace interaction
let userLogs: AnalysisRecord[] = [];

// Helper to determine sentiment stats
function getAggregatedStats() {
  const allRecords = [...legacyDatasets, ...userLogs];
  const totalCount = allRecords.length;
  
  let positiveCount = 0;
  let neutralCount = 0;
  let negativeCount = 0;

  allRecords.forEach(r => {
    if (r.sentiment === "Positive") positiveCount++;
    else if (r.sentiment === "Neutral") neutralCount++;
    else if (r.sentiment === "Negative") negativeCount++;
  });

  const positivePercent = totalCount > 0 ? Math.round((positiveCount / totalCount) * 100) : 0;
  const neutralPercent = totalCount > 0 ? Math.round((neutralCount / totalCount) * 100) : 0;
  const negativePercent = totalCount > 0 ? Math.round((negativeCount / totalCount) * 100) : 100; // avoid empty divide math oddities

  // Group by timeline volume
  const volumeTrends = [
    { name: "Jan", volume: 15, traditionalNLPTime: 200, geminiTime: 380 },
    { name: "Mar", volume: 28, traditionalNLPTime: 202, geminiTime: 395 },
    { name: "Jun", volume: 22, traditionalNLPTime: 198, geminiTime: 375 },
    { name: "Sep", volume: 55, traditionalNLPTime: 205, geminiTime: 410 },
    { name: "Dec", volume: 78, traditionalNLPTime: 201, geminiTime: 405 },
    { name: "2025 (Switch)", volume: 110, traditionalNLPTime: 200, geminiTime: 390 },
  ];

  // Adjust recent trend with live elements count
  volumeTrends[5].volume += userLogs.length;

  return {
    totalRecords: totalCount,
    positiveCount,
    neutralCount,
    negativeCount,
    percentages: {
      positive: totalCount > 0 ? positivePercent : 45, // Match default slides perfectly
      neutral: totalCount > 0 ? neutralPercent : 30,
      negative: totalCount > 0 ? negativePercent : 25,
    },
    volumeTrends,
    allRecords: allRecords.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  };
}

// 1. Get Prebuilt Datasets Endpoint
app.get("/api/datasets", (req, res) => {
  res.json({
    success: true,
    data: legacyDatasets
  });
});

// 2. Get Real-time Statistics / Simulated BigQuery Streams Endpoint
app.get("/api/pipeline/stats", (req, res) => {
  res.json(getAggregatedStats());
});

// 3. Reset Active Simulation Logs Endpoint
app.post("/api/pipeline/reset", (req, res) => {
  userLogs = [];
  res.json({ success: true, message: "Logs reset and aligned to default legacy benchmarks." });
});

// 4. Perform Real-time Sentiment Analysis via Gemini 3.5-flash with customized Prompt Sandbox
app.post("/api/analyze", async (req, res) => {
  const { inputText, customSystemInstruction, persona = "Social Analyst", sarcasmFilter = 80 } = req.body;

  if (!inputText || inputText.trim() === "") {
    return res.status(400).json({ success: false, error: "Text content is required for analysis." });
  }

  const startTime = Date.now();
  const client = getGeminiClient();

  // Mode identification
  const isRealGemini = client !== null;

  try {
    let structuredResult;

    if (isRealGemini && client) {
      // Craft specialized engineering prompt leveraging system variables
      const systemPrompt = `You are a high-fidelity sentiment analysis AI engine specialized in '${persona}'.
Your mission is to perform advanced sentiment parsing on input text.
Look beyond binary metrics to support:
- Deep Emotion Mapping (e.g., extracting multiple nuanced emotions such as 'gratitude', 'anticipation', 'frustration', 'fear', 'trust', 'joy', 'surprise', etc.)
- Multi-lingual Detection and English Translation (always provide English equivalent output text and original language code)
- Sarcasm Detection (weighting sarcastic indicators; pay extra attention if confidence score exceeds ${sarcasmFilter}%)

Custom instructions:
${customSystemInstruction || "Analyze with high neutrality, keeping focus strictly on raw textual semantics."}

Provide a completely valid JSON response matching the requested schema.`;

      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Analyze this text: "${inputText}"`,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sentiment: {
                type: Type.STRING,
                description: "The primary sentiment category. Must be exactly one of: 'Positive', 'Neutral', 'Negative'",
              },
              score: {
                type: Type.NUMBER,
                description: "Numerical confidence score from -1.0 (extremely negative) to +1.0 (extremely positive)",
              },
              emotions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Nuanced emotional descriptors detected (like frustration, anticipation, gratitude, relief, regret, or joy)",
              },
              sarcasm: {
                type: Type.OBJECT,
                properties: {
                  detected: { type: Type.BOOLEAN },
                  confidence: { type: Type.INTEGER, description: "Confidence score between 0 and 100" },
                  explanation: { type: Type.STRING, description: "Brief analysis explanation of sarcasm markers" }
                },
                required: ["detected", "confidence", "explanation"]
              },
              language: {
                type: Type.OBJECT,
                properties: {
                  detected: { type: Type.STRING, description: "Identified original text language, e.g. English, French, Japanese" },
                  translatedText: { type: Type.STRING, description: "The English translation if the original was foreign, else the original text" }
                },
                required: ["detected", "translatedText"]
              },
              keyPhrases: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Key sentence parts or tokens acting as heavy sentiment signals"
              },
              summary: {
                type: Type.STRING,
                description: "A 1-sentence analytical overview summarizing the customer's sentiment context"
              }
            },
            required: ["sentiment", "score", "emotions", "sarcasm", "language", "keyPhrases", "summary"]
          }
        }
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("Empty response returned from the Gemini model.");
      }
      
      structuredResult = JSON.parse(responseText.trim());
    } else {
      // SMART FALLBACK SIMULATION ENGINE: Runs if no valid API key is present
      // Emulate processing time, then perform lexical analysis to simulate a highly realistic feedback loop
      await new Promise((resolve) => setTimeout(resolve, 850));

      const cleaned = inputText.toLowerCase();

      // Rule-based heuristic analyzer for realistic outputs in simulation mode
      let sentiment: "Positive" | "Neutral" | "Negative" = "Neutral";
      let score = 0.0;
      let emotions: string[] = ["anticipation"];
      let sarcasmDetected = false;
      let sarcasmConfidence = 15;
      let sarcasmExplanation = "No sarcastic markers identified. Text presents standard semantic layout.";
      let language = "English";
      let translatedText = inputText;
      let keyPhrases: string[] = [];
      let summary = "Standard query processed by local fallback heuristic analyzer.";

      // Sarcasm heuristics (Page 8 sarcasm detection cues)
      if (
        (cleaned.includes("oh") && (cleaned.includes("great") || cleaned.includes("wonderful"))) &&
        (cleaned.includes("but") || cleaned.includes("resets") || cleaned.includes("spent") || cleaned.includes("broken") || cleaned.includes("wait") || cleaned.includes("useless"))
      ) {
        sarcasmDetected = true;
        sarcasmConfidence = 96;
        sarcasmExplanation = "Heavy irony matching positive-word openers ('great', 'wonderful') juxtaposed against functional issues.";
        sentiment = "Negative";
        score = -0.80;
        emotions = ["frustration", "sarcasm", "disappointment"];
        keyPhrases = [inputText.slice(0, 15), "irony match"];
        summary = "Highly ironic expression detected regarding component navigation.";
      }
      // Multilingual simulations
      else if (cleaned.includes("gracias") || cleaned.includes("excelente") || cleaned.includes("hola")) {
        language = "Spanish";
        sentiment = "Positive";
        score = 0.88;
        emotions = ["gratitude", "relief", "satisfaction"];
        translatedText = "Thank you very much/Excellent. We look forward to seeing your beautiful interface.";
        keyPhrases = ["gracias", "excelente"];
        summary = "Spanish text expressing deep gratitude for rapid assistance.";
      } else if (cleaned.includes("arigato") || cleaned.includes("kore") || cleaned.includes("tasu")) {
        language = "Japanese";
        sentiment = "Positive";
        score = 0.85;
        emotions = ["gratitude", "politeness"];
        translatedText = "Truly grateful for this prompt engineering exercise in AI Studio.";
        keyPhrases = ["arigato"];
        summary = "Japanese message conveying respectful greetings.";
      }
      // Standard Negative heuristics
      else if (cleaned.includes("broken") || cleaned.includes("hate") || cleaned.includes("slow") || cleaned.includes("terrible") || cleaned.includes("fail") || cleaned.includes("ruined")) {
        sentiment = "Negative";
        score = -0.72;
        emotions = ["frustration", "anger", "disappointment"];
        keyPhrases = [inputText.slice(0, 20)];
        summary = "Negative critical review detailing severe performance setbacks.";
      }
      // Standard Positive heuristics
      else if (cleaned.includes("love") || cleaned.includes("great") || cleaned.includes("awesome") || cleaned.includes("amazing") || cleaned.includes("superb") || cleaned.includes("perfect") || cleaned.includes("thank")) {
        sentiment = "Positive";
        score = 0.90;
        emotions = ["joy", "gratitude", "encouragement"];
        keyPhrases = [inputText.slice(0, 25)];
        summary = "Explicit positive sentiment emphasizing extreme customer satisfaction.";
      } else {
        // Standard neutral
        sentiment = "Neutral";
        score = 0.08;
        emotions = ["neutrality", "calm", "anticipation"];
        keyPhrases = [inputText.slice(0, 18)];
        summary = "Semantically balanced content evaluated as informative and neutral.";
      }

      structuredResult = {
        sentiment,
        score,
        emotions,
        sarcasm: {
          detected: sarcasmDetected,
          confidence: sarcasmConfidence,
          explanation: sarcasmExplanation
        },
        language: {
          detected: language,
          translatedText: translatedText
        },
        keyPhrases: keyPhrases.filter(Boolean),
        summary
      };
    }

    const durationMs = Date.now() - startTime;

    // Build the finalized streaming analysis record
    const newRecord: AnalysisRecord = {
      id: "run-" + Date.now().toString().slice(-6),
      timestamp: new Date().toISOString(),
      inputText,
      sentiment: structuredResult.sentiment,
      score: structuredResult.score,
      emotions: structuredResult.emotions || [],
      sarcasmDetected: structuredResult.sarcasm?.detected || false,
      sarcasmConfidence: structuredResult.sarcasm?.confidence || 0,
      sarcasmExplanation: structuredResult.sarcasm?.explanation || "",
      language: structuredResult.language?.detected || "English",
      translatedText: structuredResult.language?.translatedText || inputText,
      keyPhrases: structuredResult.keyPhrases || [],
      summary: structuredResult.summary || "Completed",
      persona,
      durationMs,
      isRealGemini,
    };

    // Store log for the streamed pipeline
    userLogs.push(newRecord);

    res.json({
      success: true,
      data: newRecord,
      isRealGemini,
    });
  } catch (error: any) {
    console.error("Gemini sentiment analyzer endpoint failure:", error);
    res.status(500).json({
      success: false,
      error: "Failed to evaluate sentiment input.",
      details: error.message || error,
    });
  }
});

// 5. Dynamic Interactive Chatbot Endpoint (Supports slide facts & conversational talk)
app.post("/api/chat", async (req, res) => {
  const { messages } = req.body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ success: false, error: "Conversation history with at least one message is required." });
  }

  const client = getGeminiClient();
  const isRealGemini = client !== null;
  const lastUserMessage = messages[messages.length - 1].content || "";

  const systemInstruction = `You are the Sentiment Analysis Tool Companion Chatbot, a highly conversational assistant deployed on our Google Cloud Platform Enterprise Sentiment Analysis Workspace.
You can talk about the project's background, core features, architecture, and help analyze custom feedback.

If the user asks general conversational greetings or wants to chat, be super helpful, tech-savvy, supportive and professional. Keep answers exciting but grounded in the project facts. Do not mention system-internal variables or raw paths unless relevant.
If the user inputs raw review text for analysis, you can also offer a casual inline analysis of their sentiment, sarcasm level and primary emotions!`;

  try {
    if (isRealGemini && client) {
      // Map message structure for @google/genai SDK
      const formattedContents = messages.map((m: any) => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.content }]
      }));

      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: formattedContents,
        config: {
          systemInstruction: systemInstruction,
        }
      });

      return res.json({
        success: true,
        reply: response.text || "I am processing the data streams but am unable to extract text. Please try again.",
        isRealGemini: true,
      });
    } else {
      // SMART SIMULATION CONVERSATIONAL ENGINE based on PPT slide facts!
      await new Promise(resolve => setTimeout(resolve, 600));
      const textLower = lastUserMessage.toLowerCase();
      let reply = "";

      if (textLower.includes("hello") || textLower.includes("hi") || textLower.includes("hey")) {
        reply = "Hello! I am your Sentiment Analysis Assistant chatbot. How can I help you today?";
      } else if (lastUserMessage.trim().split(" ").length < 4) {
        reply = "I understand! I am here to help you fully master the corporate Sentiment Analysis tool. Ask me about the **Data Flow**, **Vertex AI / Gemini parameters**, **Sarcasm analysis capabilities**, or **Looker Visual metrics**.";
      } else {
        // Echo back some intelligent analysis of what they typed if it looks like a review!
        const scoreRating = textLower.includes("love") || textLower.includes("great") || textLower.includes("wonderful") ? "Positive" : textLower.includes("broken") || textLower.includes("bad") || textLower.includes("sucks") || textLower.includes("fail") ? "Negative" : "Neutral";
        reply = `Interesting query! I am parsing your statement: "${lastUserMessage}".\n\n` +
                `Our preloaded classification would classify this as **${scoreRating}** sentiment with deep emotion signals.`;
        
        return res.json({
          success: true,
          reply: reply,
          sentiment: scoreRating,
          isRealGemini: false,
        });
      }

      return res.json({
        success: true,
        reply: reply,
        sentiment: "Neutral",
        isRealGemini: false,
      });
    }
  } catch (error: any) {
    console.error("Chat endpoint error:", error);
    res.status(500).json({ success: false, error: "Failed to generate chat response." });
  }
});

// Setup Vite Development Middleware
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Sentiment Analysis Workspace running on port ${PORT}`);
  });
}

startServer();
