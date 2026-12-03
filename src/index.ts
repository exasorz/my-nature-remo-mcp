import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const ACCESS_TOKEN = process.env.NATURE_REMO_ACCESS_TOKEN;

if (!ACCESS_TOKEN) {
  console.error("Error: NATURE_REMO_ACCESS_TOKEN environment variable is required.");
  process.exit(1);
}

const API_BASE = "https://api.nature.global/1";

// Nature Remo API 呼び出し用ヘルパー
async function callRemoApi(
  endpoint: string,
  method: "GET" | "POST" = "GET",
  bodyParams?: Record<string, string>
) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${ACCESS_TOKEN}`,
  };

  let body: string | undefined;
  if (method === "POST" && bodyParams) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(bodyParams).toString();
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers,
    body,
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Nature Remo API Error (${res.status}): ${errorText}`);
  }

  return res.json();
}

// MCPサーバーの初期化
const server = new McpServer({
  name: "nature-remo-custom",
  version: "1.0.0",
});

// 1. 家電一覧取得ツール（エアコン・テレビのIDやボタン一覧、現在の設定を確認）
server.tool(
  "list_appliances",
  "登録されている家電（エアコン、テレビなど）の一覧とID、操作可能なボタン、現在の状態を取得します。操作前に必ずこれでIDを確認してください。",
  {},
  async () => {
    try {
      const appliances = await callRemoApi("/appliances");
      
      // AIが読み取りやすいように必要な情報だけを抽出・整形
      const formatted = appliances.map((app: any) => ({
        id: app.id,
        nickname: app.nickname,
        type: app.type, // "AC" (エアコン) や "TV" (テレビ) など
        // エアコンの場合は現在の設定と対応モード一覧を返す
        ...(app.type === "AC" && {
          current_settings: app.settings,
          available_modes: app.aircon?.range?.modes,
        }),
        // テレビの場合は押せるボタン一覧を返す
        ...(app.type === "TV" && {
          buttons: app.tv?.buttons?.map((b: any) => ({
            name: b.name,
            label: b.label,
          })),
        }),
      }));

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(formatted, null, 2),
          },
        ],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `取得エラー: ${error.message}` }],
        isError: true,
      };
    }
  }
);

// 2. エアコン操作ツール
server.tool(
  "control_aircon",
  "エアコンを操作します。指定したパラメータのみ変更されます。",
  {
    appliance_id: z.string().describe("list_appliancesで取得したエアコンのID"),
    button: z
      .enum(["", "power-off"])
      .optional()
      .describe("電源を切る場合は 'power-off' を指定。電源を入れる・設定変更時は空文字 '' または省略"),
    operation_mode: z
      .enum(["cool", "warm", "dry", "blow", "auto"])
      .optional()
      .describe("運転モード (cool:冷房, warm:暖房, dry:除湿, blow:送風, auto:自動)"),
    temperature: z
      .string()
      .optional()
      .describe("設定温度（例: '24', '26.5'）。自動運転時などは機種により無効な場合あり"),
    air_volume: z
      .string()
      .optional()
      .describe("風量（例: 'auto', '1', '2', '3', '4' など。available_modes内のvolを参照）"),
    air_direction: z
      .string()
      .optional()
      .describe("風向（例: 'auto', 'swing' など。available_modes内のdirを参照）"),
  },
  async ({ appliance_id, button, operation_mode, temperature, air_volume, air_direction }) => {
    try {
      const params: Record<string, string> = {};
      if (button !== undefined) params.button = button;
      if (operation_mode !== undefined) params.operation_mode = operation_mode;
      if (temperature !== undefined) params.temperature = temperature;
      if (air_volume !== undefined) params.air_volume = air_volume;
      if (air_direction !== undefined) params.air_direction = air_direction;

      const result = await callRemoApi(
        `/appliances/${appliance_id}/aircon_settings`,
        "POST",
        params
      );

      return {
        content: [
          {
            type: "text",
            text: `エアコンを操作しました。現在の設定:\n${JSON.stringify(result, null, 2)}`,
          },
        ],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `エアコン操作エラー: ${error.message}` }],
        isError: true,
      };
    }
  }
);

// 3. テレビ操作ツール
server.tool(
  "control_tv",
  "テレビのボタンを押して操作します。",
  {
    appliance_id: z.string().describe("list_appliancesで取得したテレビのID"),
    button: z
      .string()
      .describe("押すボタンのname（例: 'power', 'ch-up', 'ch-down', 'vol-up', 'vol-down', '1', '2' など。list_appliancesのbuttons.nameを参照）"),
  },
  async ({ appliance_id, button }) => {
    try {
      const result = await callRemoApi(
        `/appliances/${appliance_id}/tv`,
        "POST",
        { button }
      );

      return {
        content: [
          {
            type: "text",
            text: `テレビのボタン「${button}」を送信しました。\nレスポンス: ${JSON.stringify(result)}`,
          },
        ],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `テレビ操作エラー: ${error.message}` }],
        isError: true,
      };
    }
  }
);

// サーバー起動
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Nature Remo MCP Server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
