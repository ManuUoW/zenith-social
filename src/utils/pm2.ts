import { execSync, exec } from 'child_process';

export interface Pm2Status {
  name: string;
  status: string;
  pid: number | null;
  memory: string;
  cpu: string;
  uptime: string;
  restarts: number;
}

function runPm2Sync(args: string): string {
  try {
    return execSync(`pm2 ${args}`, { encoding: 'utf-8', stdio: 'pipe' });
  } catch (err: unknown) {
    const e = err as { stdout?: string; message?: string };
    return e.stdout || e.message || '';
  }
}

export async function pm2Start(configPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    exec(`pm2 start ${configPath}`, (err, stdout, stderr) => {
      if (err) {
        reject(new Error(stderr || err.message));
        return;
      }
      resolve();
    });
  });
}

export async function pm2Stop(processName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    exec(`pm2 stop ${processName}`, (err, stdout, stderr) => {
      if (err) {
        reject(new Error(stderr || err.message));
        return;
      }
      resolve();
    });
  });
}

export async function pm2Restart(processName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    exec(`pm2 restart ${processName}`, (err, stdout, stderr) => {
      if (err) {
        reject(new Error(stderr || err.message));
        return;
      }
      resolve();
    });
  });
}

export async function pm2Status(processName: string): Promise<Pm2Status> {
  try {
    const output = runPm2Sync('jlist');
    const list = JSON.parse(output) as Array<Record<string, unknown>>;
    const proc = list.find((p) => p['name'] === processName);

    if (!proc) {
      return {
        name: processName,
        status: 'not found',
        pid: null,
        memory: '0',
        cpu: '0',
        uptime: '0',
        restarts: 0,
      };
    }

    const monit = proc['monit'] as Record<string, number> | undefined;
    const pm2Env = proc['pm2_env'] as Record<string, unknown> | undefined;

    return {
      name: processName,
      status: (pm2Env?.['status'] as string) || 'unknown',
      pid: (proc['pid'] as number) || null,
      memory: monit ? `${Math.round((monit['memory'] || 0) / 1024 / 1024)}MB` : '0MB',
      cpu: monit ? `${monit['cpu'] || 0}%` : '0%',
      uptime: pm2Env?.['pm_uptime'] ? new Date(pm2Env['pm_uptime'] as number).toISOString() : '0',
      restarts: (pm2Env?.['restart_time'] as number) || 0,
    };
  } catch {
    return {
      name: processName,
      status: 'error',
      pid: null,
      memory: '0',
      cpu: '0',
      uptime: '0',
      restarts: 0,
    };
  }
}

export async function pm2Logs(processName: string, lines: number): Promise<void> {
  return new Promise((resolve) => {
    const child = exec(`pm2 logs ${processName} --lines ${lines} --nocolor`);
    child.stdout?.pipe(process.stdout);
    child.stderr?.pipe(process.stderr);
    child.on('close', () => resolve());
  });
}
