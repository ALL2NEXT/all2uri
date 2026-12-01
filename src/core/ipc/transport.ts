import { invoke } from "@tauri-apps/api/core";
import type { NativeCommands } from "../../shared/model/native-contracts.ts";
import { failureFrom } from "../../shared/util/failure.ts";

export class NativeCommandError extends Error {
  readonly code: string;
  readonly status: number | null;

  constructor(code: string, message: string, status: number | null) {
    super(message);
    this.name = "NativeCommandError";
    this.code = code;
    this.status = status;
  }
}

export async function invokeNative<K extends keyof NativeCommands>(
  command: K,
  args: NativeCommands[K]["args"],
): Promise<NativeCommands[K]["response"]> {
  try {
    return await invoke<NativeCommands[K]["response"]>(command, args === undefined ? undefined : { ...args });
  } catch (error) {
    const failure = failureFrom(error);
    const status = error !== null && typeof error === "object" && "status" in error &&
      typeof error.status === "number" ? error.status : null;
    throw new NativeCommandError(failure.code, failure.message, status);
  }
}
