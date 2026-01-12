
import { GoogleGenAI, Type } from "@google/genai";
import { Subject, FineConfig, AIAdvice } from "../types";

// Always use named parameter for apiKey and use process.env.API_KEY directly
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const getBunkAdvice = async (
  subjects: Subject[],
  fineConfig: FineConfig
): Promise<AIAdvice | null> => {
  try {
    const prompt = `
      Analyze the following student attendance data and provide strategic bunking advice.
      Goal: Maximize free time (bunks) without falling below the required attendance threshold of ${fineConfig.threshold}%.
      Calculate potential fines if current trends continue based on a penalty of ${fineConfig.finePerPercentBelow} ${fineConfig.currency} per 1% below ${fineConfig.threshold}%.

      Data:
      ${subjects.map(s => `ID: ${s.id}, Name: ${s.name}: ${s.attended}/${s.total} (${((s.attended / Math.max(s.total, 1)) * 100).toFixed(1)}%)`).join('\n')}

      Requirements:
      1. Identify which subjects are "safe" to bunk (well above threshold).
      2. Identify "critical" subjects where attendance is mandatory.
      3. Predict fine if the student misses the next 2 lectures for all subjects.
      4. Always use the provided subject IDs in the recommendations.
    `;

    // Using gemini-3-pro-preview for advanced reasoning tasks like strategy and fine projection
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { 
              type: Type.STRING,
              description: "A brief strategic overview of the student's attendance situation."
            },
            projectedFine: { 
              type: Type.NUMBER,
              description: "The calculated fine if current trends continue."
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  subjectId: { 
                    type: Type.STRING,
                    description: "The unique ID of the subject."
                  },
                  action: { 
                    type: Type.STRING, 
                    enum: ['bunk', 'attend'],
                    description: "Whether the student should bunk or attend the next lecture."
                  },
                  reason: { 
                    type: Type.STRING,
                    description: "The reasoning behind this specific recommendation."
                  }
                },
                required: ['subjectId', 'action', 'reason']
              }
            }
          },
          required: ['summary', 'projectedFine', 'recommendations']
        }
      }
    });

    if (!response.text) return null;
    const data = JSON.parse(response.text.trim());
    
    return data as AIAdvice;
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return null;
  }
};
