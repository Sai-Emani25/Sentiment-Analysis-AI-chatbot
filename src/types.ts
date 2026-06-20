export interface AnalysisRecord {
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

export interface PipelineStats {
  totalRecords: number;
  positiveCount: number;
  neutralCount: number;
  negativeCount: number;
  percentages: {
    positive: number;
    neutral: number;
    negative: number;
  };
  volumeTrends: {
    name: string;
    volume: number;
    traditionalNLPTime: number;
    geminiTime: number;
  }[];
  allRecords: AnalysisRecord[];
}

export interface WorkspaceConfig {
  customSystemInstruction: string;
  persona: string;
  sarcasmFilter: number;
}
