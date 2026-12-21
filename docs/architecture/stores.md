# ストア一覧

グローバル状態管理には Zustand を使っています。ストアは `src/stores/` 配下の1件のみです。

## 一覧

| ストア | ファイル | 利用箇所 | 役割 |
| --- | --- | --- | --- |
| `useSnackbarStore` | `src/stores/snackbarStore.tsx` | `App`（表示）、全画面（通知） | Snackbar の表示状態と見た目 |

## useSnackbarStore

画面をまたいで通知メッセージを表示するためのストアです。表示自体は `App.tsx` の `Snackbar` が担当し、各画面は `showSnackbar` を呼ぶだけです。

### 状態

| フィールド | 型 | 説明 |
| --- | --- | --- |
| `snackbarVisible` | `boolean` | 表示中かどうか |
| `snackbarMessage` | `string` | 表示メッセージ |
| `snackbarBackGroundColor` | `string \| undefined` | 背景色 |
| `snackbarTextColor` | `string \| undefined` | 文字色 |
| `snackbarIcon` | `string` | アイコン名 |

### アクション

| アクション | 説明 |
| --- | --- |
| `showSnackbar(message, type)` | メッセージと種別（`success` / `warn` / `error`）を受け取り、表示状態と色・アイコンをセットする |
| `hideSnackbar()` | 非表示にし、メッセージや色を初期化する |

### 種別ごとの見た目

| 種別 | 背景色 | 文字色 | アイコン | 主な利用場面 |
| --- | --- | --- | --- | --- |
| `success` | green | white | `check-circle-outline` | 保存・追加・入出力の成功 |
| `warn` | yellow | black | `alert-circle-outline` | 収入未設定の警告 |
| `error` | red | white | `alert-circle-outline` | 入力エラー、入出力の失敗 |

### 利用箇所の内訳

| 利用箇所 | 使い方 |
| --- | --- |
| `App` | 状態を購読して `Snackbar` を描画。閉じる操作で `hideSnackbar` を呼ぶ |
| トップ画面 | 収入未設定時の警告 |
| 設定画面 | 保存・追加の成功、リセット日入力エラー |
| 履歴画面 | エクスポート／インポートの成功・失敗 |

## ストアに置かれていない状態

以下はストアではなく、各画面のローカル state または SQLite で管理されています。

- 表示中の画面（`App` のローカル state）
- 残高、入力中の金額・名前（トップ画面のローカル state）
- 収入、リセット日、固定支出一覧（設定画面のローカル state。永続化は SQLite）
- 支出履歴一覧（履歴画面のローカル state。永続化は SQLite）

そのため、画面を切り替えると各画面は再マウントされ、SQLite から最新データを読み直します。
