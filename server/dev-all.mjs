import { spawn } from 'node:child_process';
import net from 'node:net';

const nodeCmd = process.execPath;

function canListen(port) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', () => resolve(false));
    tester.once('listening', () => {
      tester.close(() => resolve(true));
    });
    tester.listen(port, '0.0.0.0');
  });
}

const processes = [
  {
    name: 'ai',
    port: 8787,
    command: nodeCmd,
    args: ['server/gemini-server.mjs'],
    shell: false,
  },
  {
    name: 'web',
    port: 8081,
    command: nodeCmd,
    args: ['node_modules/expo/bin/cli', 'start', '--web', '--port', '8081'],
    shell: false,
  },
  {
    name: 'redirect',
    port: 8181,
    command: nodeCmd,
    args: ['server/port-redirect.mjs'],
    shell: false,
  },
];

const runnableProcesses = [];
for (const proc of processes) {
  if (proc.port && !(await canListen(proc.port))) {
    console.log(`[${proc.name}] port ${proc.port} already in use; keeping existing process.`);
    continue;
  }
  runnableProcesses.push(proc);
}

const children = runnableProcesses.map((proc) => {
  const child = spawn(proc.command, proc.args, {
    stdio: 'inherit',
    shell: proc.shell,
    cwd: process.cwd(),
    env: process.env,
  });

  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${proc.name}] exited with code ${code}`);
    }
  });

  return child;
});

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill();
  }
}

process.on('SIGINT', () => {
  shutdown();
  process.exit(0);
});

process.on('SIGTERM', () => {
  shutdown();
  process.exit(0);
});
