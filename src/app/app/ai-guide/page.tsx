import { AiGuidePanel } from "@/components/features/ai-guide/ai-guide-panel";
import { isAiConfigured } from "@/server/ai/provider";

export default function AiGuidePage() {
  return <AiGuidePanel configured={isAiConfigured()} />;
}
