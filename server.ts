import express from "express";
import path from "path";
import multer from "multer";
import { TextToSpeechClient } from "@google-cloud/text-to-speech";
import { SpeechClient, protos } from "@google-cloud/speech";
import { createServer as createViteServer } from "vite";
import fs from "fs";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Initialize GCP Clients
  let ttsClient: TextToSpeechClient | null = null;
  let speechClient: SpeechClient | null = null;

  const credentialsStr = process.env.GOOGLE_CREDENTIALS;
  if (credentialsStr) {
    try {
      const credentials = JSON.parse(credentialsStr);
      ttsClient = new TextToSpeechClient({ credentials });
      speechClient = new SpeechClient({ credentials });
      console.log("Initialized GCP clients with GOOGLE_CREDENTIALS");
    } catch (e) {
      console.error("Failed to parse GOOGLE_CREDENTIALS json. Ensure it's correctly formatted stringified JSON.");
    }
  }

  // Multer for STT uploads
  const upload = multer({ storage: multer.memoryStorage() });

  // --- API Routes ---

  // 1. Fetch all voices
  app.get("/api/voices", async (req, res) => {
    if (!ttsClient) {
      return res.status(400).json({ error: "Missing GOOGLE_CREDENTIALS in Environment Variables. Please add your Google Cloud Service Account JSON to the Secrets panel." });
    }
    try {
      const [result] = await ttsClient.listVoices({});
      const voices = result.voices || [];
      res.json(voices);
    } catch (error: any) {
      console.error("Error fetching voices:", error);
      res.status(500).json({ error: error.message || "Failed to fetch voices" });
    }
  });

  // 2. Synthesize Speech
  app.post("/api/synthesize", async (req, res) => {
    if (!ttsClient) {
      return res.status(400).json({ error: "Missing GOOGLE_CREDENTIALS in Environment Variables." });
    }
    try {
      const { text, voice, audioConfig, isSSML } = req.body;
      
      const request: any = {
        input: isSSML ? { ssml: text } : { text: text },
        voice: voice, // { languageCode, name }
        audioConfig: audioConfig, // { audioEncoding: 'MP3', pitch, speakingRate }
      };

      const [response] = await ttsClient.synthesizeSpeech(request);
      
      if (response.audioContent) {
        // Send back base64 string
        res.json({ audioContent: response.audioContent.toString("base64") });
      } else {
        res.status(500).json({ error: "No audio content generated" });
      }
    } catch (error: any) {
      console.error("Error synthesizing speech:", error);
      res.status(500).json({ error: error.message || "Failed to synthesize speech" });
    }
  });

  // 3. Multi-character synthesize
  app.post("/api/synthesize-multi", async (req, res) => {
     if (!ttsClient) {
       return res.status(400).json({ error: "Missing GOOGLE_CREDENTIALS in Environment Variables." });
     }
     try {
        const { blocks } = req.body; // Array of { text, voice, audioConfig, isSSML }
        
        const audioContents = [];
        for (const block of blocks) {
           const request: any = {
              input: block.isSSML ? { ssml: block.text } : { text: block.text },
              voice: block.voice,
              audioConfig: block.audioConfig,
           };
           const [response] = await ttsClient.synthesizeSpeech(request);
           if (response.audioContent) {
              audioContents.push(response.audioContent.toString("base64"));
           }
        }
        res.json({ audioContents });
     } catch (error: any) {
        console.error("Error synthesizing multi-character speech:", error);
        res.status(500).json({ error: error.message || "Failed to synthesize multi-character speech" });
     }
  });

  // 4. Speech to Text (Transcribe uploaded audio)
  app.post("/api/transcribe", upload.single("audio"), async (req, res) => {
    if (!speechClient) {
      return res.status(400).json({ error: "Missing GOOGLE_CREDENTIALS in Environment Variables." });
    }
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No audio file uploaded" });
      }

      const audioBytes = req.file.buffer.toString("base64");
      const encoding = req.body.encoding || "WEBM_OPUS";
      const sampleRateHertz = parseInt(req.body.sampleRateHertz || "48000");
      const languageCode = req.body.languageCode || "en-US"; // default, or ar-EG
      
      const request: any = {
        audio: {
          content: audioBytes,
        },
        config: {
          encoding: protos.google.cloud.speech.v1.RecognitionConfig.AudioEncoding[encoding as keyof typeof protos.google.cloud.speech.v1.RecognitionConfig.AudioEncoding],
          sampleRateHertz: sampleRateHertz,
          languageCode: languageCode,
          alternativeLanguageCodes: ["ar-EG", "en-US"], // Add alternative just in case
        },
      };

      const [response] = await speechClient.recognize(request);
      const transcription = response.results
        ?.map((result) => result.alternatives?.[0]?.transcript)
        .join("\n");
        
      res.json({ transcription });
    } catch (error: any) {
      console.error("Error transcribing audio:", error);
      res.status(500).json({ error: error.message || "Failed to transcribe audio" });
    }
  });


  // 5. Auto SSML with Gemini
  app.post("/api/auto-ssml", async (req, res) => {
    try {
      const { text } = req.body;
      if (!process.env.GEMINI_API_KEY) {
         return res.status(400).json({ error: "Missing GEMINI_API_KEY in Environment Variables." });
      }
      
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

      const prompt = `You are an expert audio director and voice actor coach. Analyze the following text and wrap the sentences or phrases with appropriate SSML <prosody> tags to precisely reflect their emotional tone. 
Return ONLY the raw SSML code without any markdown formatting or code blocks.
The output MUST start with <speak> and end with </speak>.

Emotions to map to prosody (you can adjust the percentages slightly if needed):
- Happy/Excited: <prosody pitch="+10%" rate="110%">
- Sad/Depressed: <prosody pitch="-10%" rate="80%">
- Angry/Furious: <prosody pitch="+5%" rate="120%" volume="loud">
- Fear/Anxious: <prosody pitch="+15%" rate="125%">
- Neutral: No prosody tag needed.

Text to analyze:
${text}`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt
      });
      
      const ssml = response.text?.replace(/```xml|```ssml|```html|```/g, "").trim();
      res.json({ ssml });
    } catch (error: any) {
      console.error("Error generating SSML:", error);
      res.status(500).json({ error: error.message || "Failed to generate SSML" });
    }
  });

  // --- Vite Middleware for Development ---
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
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
