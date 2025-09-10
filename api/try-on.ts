// This file is a Vercel Serverless Function.
// It runs on the server, not in the browser.
// API requests to /api/try-on will be handled by this function.

import { GoogleGenAI, Modality } from "@google/genai";

// Utility to convert a data URL to a gemini-compatible part
const fileToGenerativePart = (dataUrl: string) => {
  const match = dataUrl.match(/^data:(.+);base64,(.+)$/);
  if (!match) {
    throw new Error("Invalid data URL format. Expected 'data:mime/type;base64,data'.");
  }
  const mimeType = match[1];
  const data = match[2];
  return {
    inlineData: {
      data,
      mimeType,
    },
  };
};

// Define the poses for the 3 generated images
const poses = [
  "full-body shot, standing casually, looking at the camera with a relaxed expression.",
  "full-body shot, taking a slight step forward as if walking, with a gentle smile.",
  "full-body shot, turned slightly to one side, looking just off-camera, with a pleasant expression.",
];


// This is the core logic, now running securely on the server.
const performVirtualTryOnInternal = async (
  customerImageDataUrl: string,
  garmentImageDataUrl: string,
  backgroundTheme: string
): Promise<string[]> => {
  if (!process.env.API_KEY) {
    // This error is for the server logs, not the client.
    throw new Error("API_KEY environment variable not set on the server.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const customerImagePart = fileToGenerativePart(customerImageDataUrl);
  const garmentImagePart = fileToGenerativePart(garmentImageDataUrl);

  const generateImageForPose = async (pose: string): Promise<string> => {
    const instructionPrompt = `
### INSTRUCTIONS: VIRTUAL TRY-ON BLUEPRINT ###

**OBJECTIVE:** Generate a photorealistic image of the person from IMAGE_PERSON wearing the garment from IMAGE_GARMENT in a new scene. Follow these rules with zero deviation. This is a technical blueprint, not a creative request.

**ASSET ANALYSIS:**
-   **PERSON_ASSETS (from IMAGE_PERSON):**
    -   Head & Face (MUST PRESERVE)
    -   Skin Tone (MUST PRESERVE)
    -   Hands & Arms (MUST PRESERVE)
    -   Pants / Lower Garment (MUST PRESERVE)
    -   Shoes (MUST PRESERVE)
    -   Original Shirt (TARGET FOR REPLACEMENT)
-   **GARMENT_ASSETS (from IMAGE_GARMENT):**
    -   Main Garment / Shirt (MUST EXTRACT)
    -   Mannequin (MUST DISCARD COMPLETELY)
    -   Mannequin Hands (ABSOLUTELY MUST DISCARD)
    -   Mannequin Pants (ABSOLUTELY MUST DISCARD)
    -   Background (MUST DISCARD)

**EXECUTION STEPS:**
1.  **Deconstruct IMAGE_PERSON:** Isolate the PERSON_ASSETS. Mentally separate the person's shirt from their body, hands, pants, etc.
2.  **Deconstruct IMAGE_GARMENT:** Isolate the GARMENT_ASSETS. Extract ONLY the main garment.
3.  **Reconstruct Scene:**
    a.  Generate a new, high-quality, photorealistic background matching this theme: **"${backgroundTheme}"**.
    b.  Place the preserved assets from IMAGE_PERSON (Head, Hands, Pants, Shoes) into the new background.
    c.  Fit the extracted garment from IMAGE_GARMENT onto the person's body, replacing their original shirt. **CRITICAL: The garment must appear UNDER the person's hands if their hands are in front.**
    d.  The final pose of the person must be: **"${pose}"**.

**FINAL VALIDATION (MANDATORY):**
-   Is the person's face from IMAGE_PERSON? (YES)
-   Are the hands the person's original hands from IMAGE_PERSON? (YES)
-   Are the pants the person's original pants from IMAGE_PERSON? (YES)
-   Is the mannequin 100% GONE (including hands and pants)? (YES)

**FAILURE to meet these conditions is a critical error. Start over. Produce ONLY the final, perfect image.**
`;
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image-preview',
      contents: {
        parts: [
          { text: "IMAGE_PERSON:" },
          customerImagePart,
          { text: "IMAGE_GARMENT:" },
          garmentImagePart,
          { text: `\n\n**BLUEPRINT:**\n${instructionPrompt}` },
        ],
      },
      config: {
        responseModalities: [Modality.IMAGE],
        temperature: 0,
        seed: 42,
      },
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        const base64ImageBytes = part.inlineData.data;
        if (base64ImageBytes && base64ImageBytes.length > 1000) {
          return `data:${part.inlineData.mimeType};base64,${base64ImageBytes}`;
        }
      }
    }
    throw new Error("The AI failed to generate a valid image for one of the poses. The result was empty or incomplete.");
  };

  try {
    const results = await Promise.all(poses.map(pose => generateImageForPose(pose)));
    const validResults = results.filter(r => r);
    if (validResults.length < poses.length) {
      throw new Error(`The AI only generated ${validResults.length} out of ${poses.length} images successfully.`);
    }
    return validResults;
  } catch (error) {
    console.error("Error calling Gemini API in serverless function:", error);
    if (error instanceof Error) {
        if (error.message.includes("safety policy")) {
            throw new Error("The AI was unable to process this request due to its safety policy. Please try different images.");
        }
        if (error.message.includes("valid image")) {
            throw new Error("The AI failed to generate a valid image. The result was empty or incomplete.");
        }
    }
    throw new Error("A failure occurred while communicating with the AI. Please check your network and try again.");
  }
};


// The default export is the Vercel handler for this serverless function.
export default async function handler(req: any, res: any) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  try {
    const { customerImageDataUrl, garmentImageDataUrl, backgroundTheme } = req.body;

    if (!customerImageDataUrl || !garmentImageDataUrl || !backgroundTheme) {
      return res.status(400).json({ error: 'Missing required parameters in request body.' });
    }

    // Call the internal function with the validated data
    const results = await performVirtualTryOnInternal(customerImageDataUrl, garmentImageDataUrl, backgroundTheme);
    
    // Send the successful results back to the client
    return res.status(200).json({ results });

  } catch (error: any) {
    // Log the detailed error on the server for debugging
    console.error("Error in /api/try-on handler:", error);
    
    // Send a generic, user-friendly error message to the client
    const errorMessage = error.message || "An internal server error occurred.";
    return res.status(500).json({ error: errorMessage });
  }
}
