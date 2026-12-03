# my-nature-remo-mcp

Nature Remo のクラウド API を [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) 経由で操作するための MCP サーバーです。
Claude Desktop や VS Code (GitHub Copilot) などの MCP 対応クライアントから、自然言語でエアコンやテレビを操作できます。

## 特徴

- **家電一覧の取得** — 登録済み家電の ID・種類・現在の設定・操作可能なボタンをまとめて取得
- **エアコン操作** — 電源、運転モード、温度、風量、風向を個別に変更
- **テレビ操作** — 任意のリモコンボタンを送信

## 必要なもの

- Node.js 20 以上
- Nature Remo のアクセストークン

### アクセストークンの取得

1. [Nature Remo のホームページ](https://home.nature.global/) にログイン
2. 「アクセストークンを作成する」からトークンを発行
3. 発行されたトークンを控える（再表示はできません）

## MCP クライアントへの登録

環境変数 `NATURE_REMO_ACCESS_TOKEN` の設定が必須です。未設定の場合、サーバーは起動時にエラー終了します。

```json
{
  "mcpServers": {
    "nature-remo": {
      "command": "npx",
      "args": ["-y", "my-nature-remo-mcp"],
      "env": {
        "NATURE_REMO_ACCESS_TOKEN": "<your-access-token>"
      }
    }
  }
}
```

## 提供ツール

### `list_appliances`

登録されている家電の一覧を取得します。**操作前に必ずこのツールで対象の `id` を確認してください。**

家電の種類に応じて、以下の情報が含まれます。

| フィールド | 内容 |
| --- | --- |
| `id` | 家電 ID（操作時に指定） |
| `nickname` | 家電のニックネーム |
| `type` | `AC`（エアコン）、`TV`（テレビ）など |
| `current_settings` | エアコンの現在の設定（`AC` のみ） |
| `available_modes` | 利用可能な運転モード・風量・風向（`AC` のみ） |
| `buttons` | 送信可能なボタン一覧（`TV` のみ） |

### `control_aircon`

エアコンを操作します。指定したパラメータのみが変更され、省略した項目は現在の設定が維持されます。

| パラメータ | 必須 | 説明 |
| --- | --- | --- |
| `appliance_id` | ✅ | `list_appliances` で取得したエアコンの ID |
| `button` | | 電源を切る場合は `power-off`。電源を入れる／設定変更時は省略 |
| `operation_mode` | | `cool` / `warm` / `dry` / `blow` / `auto` |
| `temperature` | | 設定温度（例: `"24"`, `"26.5"`） |
| `air_volume` | | 風量（例: `"auto"`, `"1"`, `"2"` …） |
| `air_direction` | | 風向（例: `"auto"`, `"swing"` …） |

### `control_tv`

テレビのリモコンボタンを送信します。

| パラメータ | 必須 | 説明 |
| --- | --- | --- |
| `appliance_id` | ✅ | `list_appliances` で取得したテレビの ID |
| `button` | ✅ | ボタンの `name`（例: `power`, `ch-up`, `vol-down`, `1` …） |

## 使用例

MCP クライアント上でのプロンプト例:

- 「家電の一覧を見せて」
- 「リビングのエアコンを冷房 26 度にして」
- 「エアコンの電源を切って」
- 「テレビの音量を上げて」

## 仕組み

```mermaid
flowchart LR
    A[MCP クライアント] -->|stdio| B[my-nature-remo-mcp]
    B -->|Bearer 認証| C[Nature Remo Cloud API]
    C --> D[エアコン / テレビ]
```

- エンドポイント: `https://api.nature.global/1`
- 認証: `Authorization: Bearer <NATURE_REMO_ACCESS_TOKEN>`
- 書き込み系のリクエストは `application/x-www-form-urlencoded` で送信

## 注意事項

- アクセストークンの扱いにはご注意ください。
- Nature Remo の API レート制限に従います。短時間に大量のリクエストを送らないようにしてください。
- 機種によっては一部のパラメータ（温度・風量・風向など）が無効な場合があります。`list_appliances` の `available_modes` を確認してください。

## ライセンス

MIT
