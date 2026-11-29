import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

let mcpClient: Client | null = null;
let transport: StdioClientTransport | null = null;

export async function getMCPClient(): Promise<Client> {
  if (mcpClient) {
    return mcpClient;
  }

  console.log("[MCP Service] Starting connection to Kapruka MCP...");
  
  transport = new StdioClientTransport({
    command: "npx",
    args: ["-y", "mcp-remote", "https://mcp.kapruka.com/mcp"]
  });

  const client = new Client(
    {
      name: "kapruka-agent-backend",
      version: "1.0.0",
    },
    {
      capabilities: {},
    }
  );

  try {
    await client.connect(transport);
    console.log("[MCP Service] Successfully connected to Kapruka MCP!");
    mcpClient = client;
    return client;
  } catch (error) {
    console.error("[MCP Service] Failed to connect to Kapruka MCP:", error);
    // Cleanup if connection failed
    try {
      await client.close();
    } catch (_) {}
    transport = null;
    mcpClient = null;
    throw error;
  }
}

// Ensure clean shutdown of the MCP client process when Node exits
process.on("SIGINT", async () => {
  if (mcpClient) {
    console.log("[MCP Service] Shutting down Kapruka MCP connection...");
    try {
      await mcpClient.close();
    } catch (_) {}
  }
  process.exit(0);
});

export async function executeKaprukaTool(name: string, args: any): Promise<any> {
  try {
    const client = await getMCPClient();
    console.log(`[MCP Service] Executing tool '${name}' with args:`, JSON.stringify(args));
    
    // Call research/tool on the MCP server
    const result = await client.callTool({
      name,
      arguments: args
    });
    
    // Parse result.
    // The MCP SDK tool call response usually contains content as array
    if (result && result.content && Array.isArray(result.content)) {
      const textContent = result.content.find(c => c.type === "text");
      if (textContent && typeof textContent.text === "string") {
        return textContent.text;
      }
    }
    return JSON.stringify(result);
  } catch (error) {
    console.error(`[MCP Service] Error calling tool ${name}:`, error);
    // If it's a pipe or socket close error, reset client so next request re-establishes it
    mcpClient = null;
    transport = null;
    return `Error: ${error instanceof Error ? error.message : String(error)}`;
  }
}
