import ora, { Ora } from 'ora';
import { C } from './colors.js';

export function spin(text: string): Ora {
  return ora({ text, color: 'cyan' }).start();
}

export function succeed(spinner: Ora, text: string): void {
  spinner.succeed(C.success(text));
}

export function fail(spinner: Ora, text: string): void {
  spinner.fail(C.error(text));
}
