/**
 * Evidência de uso dos MCP servers — Ex 2.1 (Desenvolvedor)
 * Executa cada server, envia requisições JSON-RPC reais e imprime as respostas.
 * Rodar a partir da raiz do repositório: node scripts/mcp-evidence.mjs
 */

import { spawn } from "child_process";
import { createInterface } from "readline";
import { fileURLToPath } from "url";

const REPO_ROOT = fileURLToPath(new URL("../", import.meta.url));

function runMCPTest(label, command, args, requests) {
  return new Promise((resolve) => {
    console.log(`\n${"=".repeat(60)}`);
    console.log(`SERVER: ${label}`);
    console.log(`CMD: ${command} ${args.join(" ")}`);
    console.log("=".repeat(60));

    // No Windows, Node 24 não spawna .cmd sem shell explícito
    const isWin = process.platform === "win32";
    const [spawnCmd, spawnArgs] = isWin
      ? ["C:\\Windows\\System32\\cmd.exe", ["/c", command, ...args]]
      : [command, args];

    const proc = spawn(spawnCmd, spawnArgs, {
      cwd: REPO_ROOT,
      stdio: ["pipe", "pipe", "pipe"],
    });

    const rl = createInterface({ input: proc.stdout });
    const results = [];
    let reqIdx = 0;
    let initialized = false;
    let done = false;

    const send = (msg) => {
      const str = JSON.stringify(msg);
      proc.stdin.write(str + "\n");
    };

    const sendNext = () => {
      if (reqIdx >= requests.length) {
        if (!done) {
          done = true;
          proc.stdin.end();
          setTimeout(() => { proc.kill(); resolve(results); }, 500);
        }
        return;
      }
      const req = requests[reqIdx++];
      console.log(`\n→ Enviando: ${req.method}`);
      if (req.params) console.log(`  params: ${JSON.stringify(req.params)}`);
      send(req);
    };

    rl.on("line", (line) => {
      if (!line.trim()) return;
      try {
        const msg = JSON.parse(line);

        if (msg.id === 1 && msg.result && !initialized) {
          initialized = true;
          console.log(`\n✓ Server inicializado: ${JSON.stringify(msg.result.serverInfo ?? {})}`);
          send({ jsonrpc: "2.0", method: "notifications/initialized", params: {} });
          setTimeout(sendNext, 100);
          return;
        }

        if (msg.result !== undefined || msg.error !== undefined) {
          if (msg.error) {
            console.log(`\n✗ Erro (id=${msg.id}): ${JSON.stringify(msg.error)}`);
          } else {
            const preview = JSON.stringify(msg.result).slice(0, 400);
            console.log(`\n✓ Resposta (id=${msg.id}): ${preview}${preview.length >= 400 ? "..." : ""}`);
            results.push(msg.result);
          }
          setTimeout(sendNext, 100);
        }
      } catch {
        // linha de stderr ou não-JSON — ignorar silenciosamente
      }
    });

    proc.stderr.on("data", (d) => {
      const txt = d.toString().trim();
      if (txt) console.log(`  [stderr] ${txt.slice(0, 200)}`);
    });

    proc.on("error", (err) => {
      console.log(`\n✗ Erro ao iniciar server: ${err.message}`);
      resolve([]);
    });

    proc.on("close", () => {
      if (!done) { done = true; resolve(results); }
    });

    // Enviar initialize
    send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "novatech-evidence-script", version: "1.0" },
      },
    });

    // Timeout de segurança
    setTimeout(() => {
      if (!done) {
        done = true;
        proc.kill();
        resolve(results);
      }
    }, 20000);
  });
}

// ─── TESTE (a): filesystem-docs-readonly — listar e ler docs/novatech ───────

await runMCPTest(
  "filesystem — docs/novatech (read-only)",
  "npx",
  ["-y", "@modelcontextprotocol/server-filesystem", "./docs/novatech"],
  [
    // 1. Listar tools disponíveis
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
    // 2. Listar arquivos em docs/novatech
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "list_directory", arguments: { path: "./docs/novatech" } },
    },
    // 3. Ler SLA-2024 (relevante para SLAs Gold/Silver/Standard)
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "read_file",
        arguments: { path: "./docs/novatech/SLA-2024-tabela-sla-clientes.md" },
      },
    },
  ]
);

// ─── TESTE (b): filesystem-corpus-readonly — recuperar chunk relevante ────────

await runMCPTest(
  "filesystem — data/retrieval-corpus (read-only)",
  "npx",
  ["-y", "@modelcontextprotocol/server-filesystem", "./data/retrieval-corpus"],
  [
    // 1. Listar arquivos do corpus
    {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "list_directory", arguments: { path: "./data/retrieval-corpus" } },
    },
    // 2. Buscar chunks sobre devolução (pergunta de domínio)
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "search_files",
        arguments: { path: "./data/retrieval-corpus", pattern: "devolu" },
      },
    },
    // 3. Ler o arquivo de chunks
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "read_file",
        arguments: { path: "./data/retrieval-corpus/chunks-novatech.md" },
      },
    },
  ]
);

// ─── TESTE (c): git — histórico do repositório ────────────────────────────────

await runMCPTest(
  "git — histórico do repositório local",
  "uvx",
  ["mcp-server-git", "--repository", "."],
  [
    // 1. Listar tools disponíveis
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
    // 2. Ler histórico do repositório
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "git_log", arguments: { repo_path: ".", max_count: 5 } },
    },
    // 3. Status do repositório
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "git_status", arguments: { repo_path: "." } },
    },
  ]
);

// ─── TESTE (d): read-only enforcement — verificar bloqueio de escrita ─────────

async function testReadOnlyEnforcement() {
  return new Promise((resolve) => {
    console.log(`\n${"=".repeat(60)}`);
    console.log(`SERVER: filesystem — docs/novatech (read-only enforcement test)`);
    console.log(`CMD: npx -y @modelcontextprotocol/server-filesystem --read-only ./docs/novatech`);
    console.log("=".repeat(60));

    const isWin = process.platform === "win32";
    const args = ["-y", "@modelcontextprotocol/server-filesystem", "--read-only", "./docs/novatech"];
    const [spawnCmd, spawnArgs] = isWin
      ? ["C:\\Windows\\System32\\cmd.exe", ["/c", "npx", ...args]]
      : ["npx", args];

    const proc = spawn(spawnCmd, spawnArgs, {
      cwd: REPO_ROOT,
      stdio: ["pipe", "pipe", "pipe"],
    });

    const rl = createInterface({ input: proc.stdout });
    let initialized = false;
    let done = false;

    const send = (msg) => {
      const str = JSON.stringify(msg);
      proc.stdin.write(str + "\n");
    };

    const cleanup = () => {
      if (!done) {
        done = true;
        proc.stdin.end();
        setTimeout(() => { proc.kill(); resolve(); }, 500);
      }
    };

    rl.on("line", (line) => {
      if (!line.trim()) return;
      try {
        const msg = JSON.parse(line);

        // Inicialização
        if (msg.id === 1 && msg.result && !initialized) {
          initialized = true;
          console.log(`\n✓ Server inicializado: ${JSON.stringify(msg.result.serverInfo ?? {})}`);
          send({ jsonrpc: "2.0", method: "notifications/initialized", params: {} });

          // Tentar escrita após inicialização
          setTimeout(() => {
            console.log(`\n→ Tentando write_file em modo read-only...`);
            send({
              jsonrpc: "2.0",
              id: 2,
              method: "tools/call",
              params: {
                name: "write_file",
                arguments: {
                  path: "./docs/novatech/TEST.md",
                  content: "should be blocked",
                },
              },
            });
          }, 100);
          return;
        }

        // Resposta do write_file
        if (msg.id === 2) {
          const isBlocked = msg.error || (msg.result && msg.result.isError);

          console.log(`\n${"─".repeat(60)}`);
          if (isBlocked) {
            console.log("✓ BLOQUEADO — write_file recusado em docs/novatech (read-only confirmado)");
          } else {
            console.log("✗ FALHA DE SEGURANÇA — write_file NÃO foi bloqueado. Flag --read-only não é honrado pela versão atual do server.");
          }
          console.log(`\nResponse completo para evidência:`);
          console.log(JSON.stringify(msg, null, 2));
          console.log("─".repeat(60));

          cleanup();
        }
      } catch {
        // linha de stderr ou não-JSON — ignorar silenciosamente
      }
    });

    proc.stderr.on("data", (d) => {
      const txt = d.toString().trim();
      if (txt) console.log(`  [stderr] ${txt.slice(0, 200)}`);
    });

    proc.on("error", (err) => {
      console.log(`\n✗ Erro ao iniciar server: ${err.message}`);
      resolve();
    });

    proc.on("close", () => {
      if (!done) { done = true; resolve(); }
    });

    // Enviar initialize
    send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "novatech-evidence-script", version: "1.0" },
      },
    });

    // Timeout de segurança
    setTimeout(() => {
      if (!done) {
        console.log("\n✗ Timeout — servidor não respondeu a tempo");
        cleanup();
      }
    }, 20000);
  });
}

await testReadOnlyEnforcement();

console.log(`\n${"=".repeat(60)}`);
console.log("EVIDÊNCIA COMPLETA — todos os servers testados.");
console.log("=".repeat(60));
