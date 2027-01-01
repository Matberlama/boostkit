// BOOSTKIT V3 — Cloudflare Worker
// Configure OPENAI_API_KEY as a Worker secret. Never put it in index.html.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*", // For production, replace * with your exact GitHub Pages origin.
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (request.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
    if (!env.OPENAI_API_KEY) return json({ error: "Le serveur n'a pas encore sa clé IA." }, 503);

    let body;
    try { body = await request.json(); } catch { return json({ error: "Requête JSON invalide." }, 400); }
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 5000) return json({ error: "Message vide ou trop long (5 000 caractères maximum)." }, 400);

    try {
      const upstream = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.OPENAI_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "gpt-6-luna",
          instructions: "Tu es l'assistant de BOOSTKIT. Réponds en français, de manière claire, honnête et utile. N'invente pas de caractéristiques de produits, de résultats garantis ou de revenus. Pour les idées commerciales, explique les hypothèses et les risques.",
          input: prompt,
          max_output_tokens: 900
        })
      });
      const data = await upstream.json();
      if (!upstream.ok) return json({ error: data?.error?.message || "Erreur du fournisseur IA." }, upstream.status);
      const text = (data.output || [])
        .flatMap(item => item.content || [])
        .filter(part => part.type === "output_text")
        .map(part => part.text)
        .join("\n");
      return json({ text: text || "L'IA n'a pas renvoyé de texte." }, 200);
    } catch {
      return json({ error: "Le serveur n'a pas réussi à joindre le service IA." }, 502);
    }
  }
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}
