import { C } from '../ui/colors.js';
import { loadEnv } from '../utils/env.js';

export async function runDashboard(): Promise<void> {
  try {
    loadEnv();
    console.log(C.dim('\n  Starting ZENITH dashboard...\n'));
    const { launchDashboard } = await import('../ui/dashboard/index.js');
    await launchDashboard();
  } catch (err) {
    console.error(C.error('\nDashboard failed: ' + String(err)));
    console.error(C.dim('  Make sure you have configured your environment with: zenith init'));
    process.exit(1);
  }
}
