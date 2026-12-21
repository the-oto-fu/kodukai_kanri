# 全体のつながり

画面、コンポーネント、フック、テーブル、ストアの関係を図で示します。矢印は「利用する／読み書きする」方向です。

## 全体構成図

```mermaid
flowchart TD
    index["index.ts<br/>エントリーポイント"]
    app["App.tsx<br/>ルートコンポーネント"]
    top["TopScreen<br/>トップ画面"]
    setting["BudgetScreen<br/>設定画面"]
    history["HistoryScreen<br/>履歴画面"]
    fukidashi["OsyaberiFukidashi<br/>吹き出し"]
    hook["useYearMonth<br/>対象年月の算出"]
    store["useSnackbarStore<br/>Zustand"]
    dbmod["src/db/database.ts<br/>db / initDB"]
    sqlite[("SQLite: kodukai.db")]

    index --> app
    app -->|"initDB()"| dbmod
    app -->|"screen state で切替"| top
    app -->|"screen state で切替"| setting
    app -->|"screen state で切替"| history
    app -->|"状態を購読して Snackbar 描画"| store

    top --> fukidashi
    top --> hook
    setting --> hook
    history --> hook

    top -->|"showSnackbar"| store
    setting -->|"showSnackbar"| store
    history -->|"showSnackbar"| store

    top -->|"SQL 直接実行"| dbmod
    setting -->|"SQL 直接実行"| dbmod
    history -->|"SQL 直接実行"| dbmod
    hook -->|"RESET_DAY 読取"| dbmod
    dbmod --> sqlite
```

ポイント:

- 画面遷移はルーターではなく、`App` の `screen` state による条件分岐レンダリング
- 3画面すべてが `useYearMonth` と `useSnackbarStore` と `db` に依存する
- DB アクセス層はなく、各画面が SQL を直接実行する
- 画面間で共有される状態は Snackbar ストアのみ

## 画面遷移図

```mermaid
stateDiagram-v2
    [*] --> top: 起動（初期画面）
    top --> setting: ヘッダー cog(歯車アイコン)
    top --> history: ヘッダー history(履歴アイコン)
    setting --> top: ヘッダー home(家アイコン)
    setting --> history: ヘッダー history(履歴アイコン)
    history --> top: ヘッダー home(家アイコン)
    history --> setting: ヘッダー cog(歯車アイコン)
```

どの画面からでも、ヘッダーの3アイコンで任意の画面へ直接移動できます。画面を離れるとアンマウントされ、戻るとマウント時の読込が再実行されます。

## 画面とテーブルの読み書き

```mermaid
flowchart LR
    top["TopScreen"]
    setting["BudgetScreen<br/>(SettingScreen)"]
    history["HistoryScreen"]
    hook["useYearMonth"]

    income[("INCOME<br/>月ごとの収入")]
    payments[("PAYMENTS<br/>支出履歴")]
    fixed[("FIXED_COSTS<br/>固定支出")]
    reset[("RESET_DAY<br/>リセット日")]

    top -->|"読取"| income
    top -->|"読取（合計）"| fixed
    top -->|"読取・追加"| payments

    setting -->|"読取・UPSERT"| income
    setting -->|"読取・追加・削除"| fixed
    setting -->|"読取・置換"| reset

    history -->|"読取・削除・全置換"| payments

    hook -->|"読取"| reset
    top -.->|"対象年月を取得"| hook
    setting -.->|"対象年月を取得"| hook
    history -.->|"対象年月を取得"| hook
```

## 対象年月の決定フロー

収入と支出は「対象年月（`YYYY-MM`）」をキーに扱われます。対象年月はリセット日で決まります。

```mermaid
flowchart TD
    start["画面が getTargetYearMonth() を呼ぶ"]
    read["RESET_DAY を読む"]
    exists{"リセット日が<br/>設定されている？"}
    compare{"今日の日付 >=<br/>リセット日？"}
    now["対象年月 = 当月"]
    next["対象年月 = 翌月"]

    start --> read --> exists
    exists -->|"いいえ"| now
    exists -->|"はい"| compare
    compare -->|"いいえ"| now
    compare -->|"はい"| next
```

## 主なデータフロー

### 残高表示（トップ画面）

```mermaid
sequenceDiagram
    participant User as ユーザー
    participant Top as TopScreen
    participant Hook as useYearMonth
    participant DB as SQLite
    participant Store as useSnackbarStore
    participant App as App (Snackbar)

    User->>Top: トップ画面を開く
    Top->>Hook: getTargetYearMonth()
    Hook->>DB: SELECT DAY FROM RESET_DAY
    Hook-->>Top: 対象年月 YYYY-MM
    Top->>DB: SELECT INCOME（対象月）
    alt 収入が未設定
        Top->>Store: showSnackbar(警告)
        Store-->>App: 状態更新
        App-->>User: 警告 Snackbar 表示
    end
    Top->>DB: SELECT FIXED_COSTS（全件）
    Top->>DB: SELECT PAYMENTS（対象月）
    Top-->>User: 残高 = 収入 - 固定支出合計 - 支出合計
```

### 支出登録（トップ画面）

```mermaid
sequenceDiagram
    participant User as ユーザー
    participant Top as TopScreen
    participant Hook as useYearMonth
    participant DB as SQLite

    User->>Top: 金額と名前を入力して「追加」
    Top->>Hook: getTargetYearMonth()
    Hook-->>Top: 対象年月 YYYY-MM
    Top->>DB: INSERT INTO PAYMENTS
    Top->>Top: 入力欄をクリアして load() 再実行
    Top-->>User: 更新後の残高を表示
```

### 設定の保存（設定画面）

```mermaid
flowchart TD
    incomeSave["収入を保存"] --> incomeUpsert["INCOME へ UPSERT<br/>（対象年月キー）"]
    resetSave["リセット日を保存"] --> validate{"1〜31？"}
    validate -->|"いいえ"| errorSnack["エラー Snackbar"]
    validate -->|"はい"| resetReplace["RESET_DAY を全削除して INSERT"]
    fixedAdd["固定支出を追加"] --> fixedInsert["FIXED_COSTS へ INSERT"]
    fixedRemove["固定支出を削除"] --> fixedDelete["FIXED_COSTS から DELETE"]
    incomeUpsert --> successSnack["成功 Snackbar"]
    resetReplace --> successSnack
    fixedInsert --> successSnack
```

### 履歴の入出力（履歴画面）

```mermaid
flowchart LR
    payments[("PAYMENTS")]
    screen["HistoryScreen<br/>対象月の履歴"]
    exportFile["小遣い履歴.json<br/>（キャッシュ）"]
    share["共有シート"]
    picker["ファイル選択<br/>DocumentPicker"]
    importJson["選択した JSON"]

    payments -->|"読取（対象月）"| screen
    screen -->|"エクスポート: JSON 書き出し"| exportFile
    exportFile --> share
    picker --> importJson
    importJson -->|"インポート: 全削除後に INSERT"| payments
```

注意: エクスポートは対象月分のみ、インポートは `PAYMENTS` 全件の置き換えです（[screens.md](./screens.md) 参照）。

## 依存関係のまとめ

| モジュール | 依存先 |
| --- | --- |
| `index.ts` | `App` |
| `App.tsx` | 3画面、`initDB`、`useSnackbarStore`、react-native-paper |
| `TopScreen` | `OsyaberiFukidashi`、`useYearMonth`、`useSnackbarStore`、`db` |
| `BudgetScreen`（SettingScreen） | `useYearMonth`、`useSnackbarStore`、`db` |
| `HistoryScreen` | `useYearMonth`、`useSnackbarStore`、`db`、expo-file-system 等 |
| `OsyaberiFukidashi` | react-native-typewriter |
| `useYearMonth` | `db`（`RESET_DAY` 読取） |
| `useSnackbarStore` | zustand |
| `database.ts` | expo-sqlite |
