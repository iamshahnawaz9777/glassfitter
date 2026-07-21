// src/utils/aiService.ts

export async function askGlassAI(prompt: string, contextData?: any): Promise<string> {
  const provider = localStorage.getItem('AI_PROVIDER') || 'auto';
  const openRouterKey = localStorage.getItem('OPENROUTER_API_KEY') || '';
  const geminiKey = localStorage.getItem('GEMINI_API_KEY') || '';
  const openRouterModel = localStorage.getItem('OPENROUTER_MODEL') || 'google/gemini-pro-1.5';
  const autoSwitchEnabled = localStorage.getItem('AI_AUTO_SWITCH') !== 'false';

  const systemMessage = `You are Glass Fitter AI Engine. You assist window fabricators and engineers with deduction formula calculations, material optimization, and profile matching. Be concise, precise, and practical with measurements.`;

  const fullPrompt = `${systemMessage}\n\nUser Request: ${prompt}\nContext Data: ${JSON.stringify(contextData || {})}`;

  // Helper for OpenRouter call
  const callOpenRouter = async (): Promise<string> => {
    if (!openRouterKey) throw new Error('OpenRouter API key is missing.');
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openRouterKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: openRouterModel,
        messages: [
          { role: 'system', content: systemMessage },
          { role: 'user', content: `${prompt}\nContext Data: ${JSON.stringify(contextData || {})}` }
        ]
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenRouter Error (${res.status}): ${errText}`);
    }
    const data = await res.json();
    return data.choices[0]?.message?.content || 'No content returned from OpenRouter.';
  };

  // Helper for Gemini Pro Direct call
  const callGeminiDirect = async (): Promise<string> => {
    if (!geminiKey) throw new Error('Google Gemini API key is missing.');
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent?key=${geminiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: fullPrompt }]
        }]
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini Direct API Error (${res.status}): ${errText}`);
    }
    const data = await res.json();
    return data.candidates[0]?.content?.parts[0]?.text || 'No content returned from Gemini API.';
  };

  // Auto-switch strategy execution
  if (provider === 'gemini') {
    try {
      return await callGeminiDirect();
    } catch (primaryErr: any) {
      if (autoSwitchEnabled && openRouterKey) {
        console.warn('Gemini Direct failed. Auto-switching to OpenRouter fallback...', primaryErr);
        try {
          const fallbackResult = await callOpenRouter();
          return `[⚡ Auto-Switched to OpenRouter Engine]\n\n${fallbackResult}`;
        } catch (fallbackErr: any) {
          throw new Error(`Primary (Gemini Direct): ${primaryErr.message} | Fallback (OpenRouter): ${fallbackErr.message}`);
        }
      }
      throw primaryErr;
    }
  } else {
    // Default / 'openrouter' / 'auto'
    try {
      return await callOpenRouter();
    } catch (primaryErr: any) {
      if (autoSwitchEnabled && geminiKey) {
        console.warn('OpenRouter failed. Auto-switching to Google Gemini Direct fallback...', primaryErr);
        try {
          const fallbackResult = await callGeminiDirect();
          return `[⚡ Auto-Switched to Google Gemini Direct]\n\n${fallbackResult}`;
        } catch (fallbackErr: any) {
          throw new Error(`Primary (OpenRouter): ${primaryErr.message} | Fallback (Gemini Direct): ${fallbackErr.message}`);
        }
      }
      throw primaryErr;
    }
  }
}
