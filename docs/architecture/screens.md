# 画面一覧

画面は `src/screens/` 配下の3画面です。画面遷移はルーターではなく、`App.tsx` の `screen` state（`"top" | "setting" | "history"`）で切り替えています。切り替え時は対象画面だけがマウントされ、離れた画面はアンマウントされます。

## 一覧

| 画面 | ファイル | export 名 | ヘッダーアイコン | 役割 |
| --- | --- | --- | --- | --- |
| トップ画面 | `src/screens/TopScreen.tsx` | `TopScreen` | `home`(家アイコン) | 残高表示と支出登録 |
| 設定画面 | `src/screens/SettingScreen.tsx` | `BudgetScreen` | `cog`(歯車アイコン) | 収入、リセット日、固定支出の設定 |
| 履歴画面 | `src/screens/HistoryScreen.tsx` | `HistoryScreen` | `history`(履歴アイコン) | 対象月の支出履歴の表示、削除、JSON 入出力 |

> 設定画面のファイル名は `SettingScreen.tsx` ですが、コンポーネント名は `BudgetScreen` です。`App.tsx` でも `BudgetScreen` として import されています。

## トップ画面（TopScreen）

対象月の残高を表示し、日々の支出を登録する画面です。

- マウント時に `load()` を実行する
- `useYearMonth().getTargetYearMonth()` で対象年月（`YYYY-MM`）を求める
- `INCOME` から対象月の収入を取得する。未設定の場合は収入を0円として扱い、警告 Snackbar「今月の収入が設定されていません」を表示する
- `FIXED_COSTS` の全件を合計する
- `PAYMENTS` から対象月の支出を合計する
- `残高 = 収入 - 固定支出合計 - 対象月支出合計` を表示する
- 「使用金額」「何に使ったか」を入力して「追加」を押すと、`PAYMENTS` へ1件 INSERT し、入力欄を空にして再読込する
- アイコン画像をタップすると `OsyaberiFukidashi` の吹き出しを表示する
- 画面タップでキーボードを閉じる

利用するもの:

- コンポーネント: `OsyaberiFukidashi`
- フック: `useYearMonth`
- ストア: `useSnackbarStore`（警告表示）
- テーブル: `INCOME`（読取）、`FIXED_COSTS`（読取）、`PAYMENTS`（読取・追加）

### Props

なし（`App.tsx` から props は渡されません）

### State

| state | 型 | 初期値 | 用途 |
| --- | --- | --- | --- |
| `budget` | `number` | `0` | 表示する残高（円） |
| `tmpPayment` | `string` | `""` | 入力中の使用金額 |
| `tmpName` | `string` | `""` | 入力中の「何に使ったか」 |
| `osyaberi` | `boolean` | `false` | 吹き出しを表示するかどうか |

## 設定画面（BudgetScreen / SettingScreen）

収入、リセット日、固定支出を設定する画面です。

- マウント時に `load()` を実行する
- 対象月の収入を `INCOME` から読み込む
- リセット日を `RESET_DAY` から読み込む
- 固定支出一覧を `FIXED_COSTS` から読み込む
- 収入の保存は `INCOME` への UPSERT（`ON CONFLICT(YEAR_MONTH) DO UPDATE`）
- リセット日は1〜31の範囲を検証し、`RESET_DAY` を全削除してから1件 INSERT する
- 固定支出は名前と金額を入力して `FIXED_COSTS` へ追加できる
- 固定支出一覧の各行から削除できる
- 保存・追加・入力エラーの結果を Snackbar で通知する
- 固定支出入力時は `KeyboardAvoidingView` を有効化し、収入・リセット日入力時は無効化する

利用するもの:

- フック: `useYearMonth`
- ストア: `useSnackbarStore`（成功・エラー表示）
- テーブル: `INCOME`（読取・UPSERT）、`RESET_DAY`（読取・置換）、`FIXED_COSTS`（読取・追加・削除）

### Props

なし（`App.tsx` から props は渡されません）

### State

| state | 型 | 初期値 | 用途 |
| --- | --- | --- | --- |
| `income` | `number \| undefined` | `undefined` | 入力・表示中の今月の収入 |
| `resetDay` | `number \| undefined` | `undefined` | 入力・表示中のリセット日 |
| `tmpFixedName` | `string` | `""` | 入力中の固定支出の名前 |
| `tmpFixedPrice` | `number \| undefined` | `undefined` | 入力中の固定支出の金額 |
| `fixedCosts` | `{ ID: number; NAME: string; PRICE: number }[]` | `[]` | 表示中の固定支出一覧 |
| `isAvoiding` | `boolean` | `false` | `KeyboardAvoidingView` を有効にするかどうか |

## 履歴画面（HistoryScreen）

対象月の支出履歴を表示し、削除と JSON 入出力を行う画面です。

- マウント時に `load()` を実行する
- `PAYMENTS` から対象月の支出を `CREATED_AT DESC` で取得する
- 日付（`MM/DD`）、金額、名前を一覧表示する
- 各行のアイコンボタンでその支出を削除し、再読込する
- エクスポート: 全期間の履歴を `小遣い履歴.json` としてキャッシュに書き出し、共有シートで共有する
- インポート: JSON ファイルを選択し、既存の `PAYMENTS` を保持したまま、JSON の各要素を追加する。`CREATED_AT`・`NAME`・`PRICE` が一致する既存データ（および同一 JSON 内の先行データ）は重複として除外する
- 入出力の成功・失敗を Snackbar で通知する

注意点（現行実装）:

- エクスポート対象は全期間の履歴です（画面表示は対象月のみ）。
- インポートは既存データを削除せず、重複を除いて追加します。追加処理はトランザクション内で実行されます。
- インポート元の `ID` は使わず、`AUTOINCREMENT` で新規採番します。
- 履歴の編集機能はありません。削除のみです。

利用するもの:

- フック: `useYearMonth`
- ストア: `useSnackbarStore`（成功・エラー表示）
- テーブル: `PAYMENTS`（読取・削除・追加）
- 外部モジュール: `expo-document-picker`、`expo-file-system`、`expo-sharing`
- 画面内ローカルコンポーネント: `Divider`（一覧の区切り線）

### Props

なし（`App.tsx` から props は渡されません）

### State

| state | 型 | 初期値 | 用途 |
| --- | --- | --- | --- |
| `payments` | `any[]` | `[]` | 表示中の対象月の支出履歴 |

## 画面とテーブルの対応

| テーブル | トップ | 設定 | 履歴 |
| --- | --- | --- | --- |
| `INCOME` | 読取 | 読取・UPSERT | - |
| `PAYMENTS` | 読取・追加 | - | 読取・削除・追加 |
| `FIXED_COSTS` | 読取（合計） | 読取・追加・削除 | - |
| `RESET_DAY` | フック経由で読取 | 読取・置換 | フック経由で読取 |
