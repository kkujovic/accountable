import { ApiError } from "../../lib/api";
import { applyServerErrors } from "./serverErrors";

const messageFor = (reason: string) => applyServerErrors(new ApiError(0, reason), vi.fn(), []);

test.each([
  ["Deal not found", "Not saved. Deal not found."],
  ["Deal not found.", "Not saved. Deal not found."],
  ["Can't reach the server. Is it running?", "Not saved. Can't reach the server. Is it running?"],
  ["The server is busy!", "Not saved. The server is busy!"],
])("ends the message for %j with a single punctuation mark", (reason, message) => {
  expect(messageFor(reason)).toBe(message);
});
