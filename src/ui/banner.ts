import { C } from './colors.js';

const LOGO = `
 _______ _________  _       _________ _________  _______
(  ____ \\\\__   __/ ( (    /|\\__   __/ \\__   __/ (  ____ \\
| (    \\/   ) (   |  \\  ( |   ) (       ) (   | (    \\/
| (__       | |   |   \\ | |   | |       | |   | (__
|  __)      | |   | (\\ \\) |   | |       | |   |  __)
| (         | |   | | \\   |   | |       | |   | (
| (____/\\   | |   | )  \\  |___) (___    | |   | (____/\\
(_______/   )_(   |/    )_)\\_______/    )_(   (_______/
`;

export function printBanner(): void {
  console.log(C.primary(LOGO));
  console.log(C.dim('  Autonomous Social Media Platform for AI-Powered Agencies'));
  console.log(C.dim('  v1.0.0 · github.com/zenith-social\n'));
}
