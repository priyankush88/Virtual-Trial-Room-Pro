export const performVirtualTryOn = async (
  customerImageDataUrl: string,
  garmentImageDataUrl: string,
  backgroundTheme: string
): Promise<string[]> => {
  try {
    const response = await fetch('/api/try-on', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        customerImageDataUrl,
        garmentImageDataUrl,
        backgroundTheme,
      }),
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'An unknown server error occurred.' }));
        // Use the error message provided by the serverless function
        throw new Error(errorData.error || `Request failed with status ${response.status}`);
    }

    const data = await response.json();
    if (!data.results || !Array.isArray(data.results)) {
        throw new Error("Invalid response format from server.");
    }
    
    return data.results;

  } catch (error) {
    console.error("Error calling internal virtual try-on API:", error);
    // Re-throw the error with a user-friendly message, preserving the original error if possible
    if (error instanceof Error) {
        throw new Error(error.message);
    }
    throw new Error("An unexpected communication error occurred with the server.");
  }
};
