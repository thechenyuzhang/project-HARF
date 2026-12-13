import { randomBytes } from "node:crypto";
import { PARTICIPANT_CODE_ALPHABET } from "../../../src/lib/harf";

export function newParticipantCode(): string {
  const bytes = randomBytes(12);
  const chars = Array.from(bytes, (b) => PARTICIPANT_CODE_ALPHABET[b % PARTICIPANT_CODE_ALPHABET.length]);
  return `HARF-${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8, 12).join("")}`;
}
