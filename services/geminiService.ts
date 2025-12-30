import { GoogleGenAI, Type } from "@google/genai";
import { ExtractedSubscription } from "../types";

// Initialize client lazily to ensure environment is ready
const getAiClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

export const parseSubscriptionText = async (
  text: string,
  existingNames: string[]
): Promise<ExtractedSubscription[]> => {
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `
        Extract subscription details from the following text: "${text}".
        
        Context on existing people in the group: ${existingNames.join(", ")}.
        
        Instructions:
        1. **Names**: If a name in the text closely matches an existing person, use the exact existing name. 
           **CRITICAL**: If the text mentions names NOT in the existing list (e.g. "Obi", "Desmond"), you MUST include them as new names in the output. Do not ignore them.
           "Me" or "I" refers to the speaker.
        2. **Sharers**: If the text says "with X and Y", the sharers list should include the speaker ("Me") AND X AND Y.
        3. **Currency**: Detect currency codes. Example: "naira" = "NGN", "$" = "USD". Default to USD if unsure.
        4. **Billing**: Default to monthly.
        
        Output JSON.
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING, description: "Name of the service" },
              cost: { type: Type.NUMBER, description: "Cost amount" },
              currency: { type: Type.STRING, description: "Currency code (e.g. USD, NGN)" },
              billingCycle: { type: Type.STRING, enum: ["monthly", "yearly"] },
              payerName: { type: Type.STRING, description: "Name of payer (use 'Me' if speaker)" },
              sharedByNames: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                description: "List of ALL people sharing (including payer if applicable)" 
              },
              startDate: { type: Type.STRING, description: "Start date in YYYY-MM-DD if mentioned, otherwise null" }
            },
            required: ["name", "cost", "currency", "billingCycle", "payerName", "sharedByNames"],
          },
        },
      },
    });

    if (response.text) {
      try {
        return JSON.parse(response.text) as ExtractedSubscription[];
      } catch (e) {
        throw new Error("Failed to parse the AI response. The model returned invalid JSON.");
      }
    }
    return [];
  } catch (error: any) {
    console.error("Error parsing subscription text with Gemini:", error);
    
    const errorMessage = error.message || error.toString();

    // Check for specific API errors
    if (errorMessage.includes("API_KEY") || errorMessage.includes("401") || errorMessage.includes("403")) {
      throw new Error("Authentication failed. Please check your API key configuration.");
    }
    
    if (errorMessage.includes("429") || errorMessage.includes("Resource has been exhausted")) {
      throw new Error("Rate limit exceeded. Please wait a moment before trying again.");
    }

    if (errorMessage.includes("503") || errorMessage.includes("Overloaded")) {
      throw new Error("The AI service is currently overloaded. Please try again later.");
    }

    if (errorMessage.includes("fetch failed") || errorMessage.includes("NetworkError")) {
      throw new Error("Network connection failed. Please check your internet connection.");
    }

    // Pass through custom errors or default to generic
    if (errorMessage.includes("Failed to parse the AI response")) {
        throw error;
    }
    
    throw new Error("An unexpected error occurred while processing your request with AI.");
  }
};

export const suggestOptimizations = async (
  subscriptions: { name: string; cost: number; billingCycle: string }[]
): Promise<string> => {
    try {
        const ai = getAiClient();
        const response = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: `
                Review these subscriptions and suggest 1-2 quick tips to save money (e.g., family plans, annual billing discounts, duplicate services).
                Keep it brief (max 50 words).
                Subscriptions: ${JSON.stringify(subscriptions)}
            `,
        });
        return response.text || "No suggestions available.";
    } catch (e) {
        console.error("Error getting suggestions", e);
        return "";
    }
}