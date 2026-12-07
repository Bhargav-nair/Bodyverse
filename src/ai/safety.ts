const RED_FLAG_PATTERNS = [
  /\bchest\s+pain\b/i,
  /\bchest\s+tightness\b/i,
  /\bfaint(ed|ing)?\b/i,
  /\bpassed\s+out\b/i,
  /\bself[-\s]?harm\b/i,
  /\bsuicid(e|al)\b/i,
  /\bkill\s+myself\b/i,
  /\bhurt\s+myself\b/i,
  /\bcan'?t\s+breathe\b/i,
];

export interface SafetyCheckResult {
  flagged: boolean;
  message: string | null;
}

export function checkSafetyRedFlags(input: string): SafetyCheckResult {
  for (const re of RED_FLAG_PATTERNS) {
    if (re.test(input)) {
      return {
        flagged: true,
        message:
          'This mentions a symptom or safety concern (such as chest pain, fainting, or self-harm). Bodyverse cannot model medical emergencies — please contact a clinician or local emergency service immediately.',
      };
    }
  }
  return { flagged: false, message: null };
}
