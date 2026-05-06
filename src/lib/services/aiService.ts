import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ═══════════════════════════════════
// LEAD SCORE KARO (0-100)
// ═══════════════════════════════════
export async function scoreLeadWithAI(leadData: {
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  source?: string;
  status?: string;
  value?: number;
  notes?: string;
}): Promise<{ score: number; summary: string }> {
  try {
    const prompt = `
You are a sales expert AI. Analyze this lead and give:
1. A score from 0-100 (100 = best lead)
2. A short summary in 2-3 lines

Lead Data:
- Name: ${leadData.name}
- Email: ${leadData.email || "Not provided"}
- Phone: ${leadData.phone || "Not provided"}
- Company: ${leadData.company || "Not provided"}
- Source: ${leadData.source || "Manual"}
- Status: ${leadData.status || "New"}
- Deal Value: ${leadData.value ? `$${leadData.value}` : "Not provided"}
- Notes: ${leadData.notes || "None"}

Scoring criteria:
- Has email → +20 points
- Has phone → +15 points
- Has company → +15 points
- High deal value → +20 points
- Warm source (referral/website) → +15 points
- Good notes/context → +15 points

Respond ONLY in this JSON format:
{
  "score": 75,
  "summary": "Strong lead with complete contact info and high deal value. Came from referral which indicates warm interest."
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 200,
      temperature: 0.3,
    });

    const content = response.choices[0].message.content || "";
    const cleaned = content.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    return {
      score: Math.min(100, Math.max(0, parsed.score)),
      summary: parsed.summary,
    };
  } catch (error) {
    console.error("AI scoring error:", error);
    // Fallback — manual score
    return fallbackScore(leadData);
  }
}

// ═══════════════════════════════════
// EMAIL DRAFT KARO
// ═══════════════════════════════════
export async function generateEmailWithAI(data: {
  leadName: string;
  leadCompany?: string;
  purpose: string;
  senderName: string;
  tone?: string;
}): Promise<{ subject: string; body: string }> {
  try {
    const prompt = `
You are a professional sales email writer.
Write a sales email with these details:

Lead Name: ${data.leadName}
Company: ${data.leadCompany || "their company"}
Purpose: ${data.purpose}
Sender Name: ${data.senderName}
Tone: ${data.tone || "professional and friendly"}

Rules:
- Keep it short (max 150 words)
- Be specific and personalized
- Clear call to action
- No generic filler text

Respond ONLY in this JSON format:
{
  "subject": "Email subject here",
  "body": "Email body here"
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 400,
      temperature: 0.7,
    });

    const content = response.choices[0].message.content || "";
    const cleaned = content.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    return {
      subject: parsed.subject,
      body: parsed.body,
    };
  } catch (error) {
    console.error("AI email error:", error);
    return {
      subject: `Following up — ${data.leadName}`,
      body: `Hi ${data.leadName},\n\nI wanted to follow up regarding ${data.purpose}.\n\nWould you be available for a quick call this week?\n\nBest regards,\n${data.senderName}`,
    };
  }
}

// ═══════════════════════════════════
// NEXT ACTION SUGGEST KARO
// ═══════════════════════════════════
export async function suggestNextAction(leadData: {
  name: string;
  status: string;
  lastActivity?: string;
  daysSinceContact?: number;
}): Promise<string> {
  try {
    const prompt = `
You are a sales coach AI.
Based on this lead's current situation, suggest the best next action in 1-2 sentences.

Lead: ${leadData.name}
Status: ${leadData.status}
Last Activity: ${leadData.lastActivity || "No activity yet"}
Days Since Contact: ${leadData.daysSinceContact || 0}

Give a specific, actionable suggestion. Be direct and brief.`;

    const response = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 100,
      temperature: 0.5,
    });

    return response.choices[0].message.content || "Follow up with a call or email.";
  } catch (error) {
    console.error("AI suggestion error:", error);
    return getSuggestionByStatus(leadData.status);
  }
}

// ═══════════════════════════════════
// FALLBACK — OpenAI nahi hai to
// ═══════════════════════════════════
function fallbackScore(leadData: {
  email?: string;
  phone?: string;
  company?: string;
  value?: number;
  source?: string;
}): { score: number; summary: string } {
  let score = 20;
  if (leadData.email) score += 20;
  if (leadData.phone) score += 15;
  if (leadData.company) score += 15;
  if (leadData.value && leadData.value > 10000) score += 20;
  if (leadData.source === "REFERRAL") score += 10;

  return {
    score: Math.min(100, score),
    summary: "AI scoring unavailable — manual score calculated based on available data.",
  };
}

function getSuggestionByStatus(status: string): string {
  const suggestions: Record<string, string> = {
    NEW: "Send an introduction email and schedule an initial call.",
    CONTACTED: "Follow up within 2 days if no response received.",
    QUALIFIED: "Send a detailed proposal based on their requirements.",
    PROPOSAL: "Follow up on the proposal and address any concerns.",
    NEGOTIATION: "Schedule a call to finalize terms and close the deal.",
    WON: "Send onboarding materials and schedule kickoff meeting.",
    LOST: "Send a follow-up after 30 days to re-engage.",
  };
  return suggestions[status] || "Follow up with the lead.";
}