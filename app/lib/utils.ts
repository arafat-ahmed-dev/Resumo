import {type ClassValue, clsx} from "clsx";
import {twMerge} from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

export function formatSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];

    // Determine the appropriate unit by calculating the log
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    // Format with 2 decimal places and round
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export const generateUUID = () => crypto.randomUUID();

function normalizeCategory(
    section: unknown,
    hasExplanation = true
): { score: number; tips: any[] } {
    if (!section || typeof section !== "object") {
        return {score: 0, tips: []};
    }
    const obj = section as Record<string, unknown>;
    const score = typeof obj.score === "number" ? obj.score : Number(obj.score) || 0;
    const rawTips = Array.isArray(obj.tips) ? obj.tips : [];
    const tips = rawTips
        .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === "object"))
        .map((t) => ({
            type: t.type === "good" ? "good" : "improve",
            tip: typeof t.tip === "string" ? t.tip : "",
            ...(hasExplanation
                ? {explanation: typeof t.explanation === "string" ? t.explanation : ""}
                : {}),
        }));
    return {score, tips};
}

export function parseFeedbackPayload(raw: unknown, depth = 0): Feedback | null {
    if (raw === null || raw === undefined || raw === "" || depth > 5) {
        return null;
    }

    if (Array.isArray(raw)) {
        const textBlock = raw.find(
            (item) => item && typeof item === "object" && "text" in item
        ) as { text?: unknown } | undefined;
        return parseFeedbackPayload(textBlock?.text ?? raw[0], depth + 1);
    }

    if (typeof raw === "string") {
        const trimmed = raw.trim();
        if (!trimmed) return null;

        // Strip markdown code fences if the AI included them
        const unfenced = trimmed
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/i, "")
            .trim();

        try {
            const parsed = JSON.parse(unfenced);
            return parseFeedbackPayload(parsed, depth + 1);
        } catch {
            // Fallback: extract outermost JSON object if surrounded by prose
            const firstBrace = unfenced.indexOf("{");
            const lastBrace = unfenced.lastIndexOf("}");
            if (firstBrace !== -1 && lastBrace > firstBrace) {
                try {
                    const sliced = JSON.parse(unfenced.slice(firstBrace, lastBrace + 1));
                    return parseFeedbackPayload(sliced, depth + 1);
                } catch {
                    return null;
                }
            }
            return null;
        }
    }

    if (typeof raw === "object") {
        const obj = raw as Record<string, unknown>;

        if ("text" in obj && !("overallScore" in obj)) {
            return parseFeedbackPayload(obj.text, depth + 1);
        }

        const hasFeedbackShape =
            "overallScore" in obj ||
            "ATS" in obj ||
            "toneAndStyle" in obj ||
            "content" in obj ||
            "structure" in obj ||
            "skills" in obj;

        if (!hasFeedbackShape) return null;

        return {
            overallScore:
                typeof obj.overallScore === "number"
                    ? obj.overallScore
                    : Number(obj.overallScore) || 0,
            ATS: normalizeCategory(obj.ATS, false),
            toneAndStyle: normalizeCategory(obj.toneAndStyle, true),
            content: normalizeCategory(obj.content, true),
            structure: normalizeCategory(obj.structure, true),
            skills: normalizeCategory(obj.skills, true),
        };
    }

    return null;
}
