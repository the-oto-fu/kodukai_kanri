# テーブル一覧

データベースは expo-sqlite の同期 API で開かれる端末内 SQLite です。

- DB ファイル名: `kodukai.db`
- 接続と初期化: `src/db/database.ts`
  - `db`: `SQLite.openDatabaseSync("kodukai.db")` のシングルトン
  - `initDB()`: `CREATE TABLE IF NOT EXISTS` で全テーブルを作成（`App` の初回マウント時に実行）
- 各画面・フックは `db` を直接 import し、SQL を直接実行する（リポジトリ層や ORM はない）
- 外部キー制約、インデックス（主キー以外）、マイグレーションの仕組みは現行コードにない

## 一覧

| テーブル | 役割 | 主キー | 主な利用箇所 |
| --- | --- | --- | --- |
| `INCOME` | 月ごとの収入 | `YEAR_MONTH` | トップ画面（読取）、設定画面（読取・UPSERT） |
| `PAYMENTS` | 日々の支出履歴 | `ID` | トップ画面（読取・追加）、履歴画面（読取・削除・追加） |
| `FIXED_COSTS` | 毎月共通の固定支出 | `ID` | トップ画面（合計）、設定画面（読取・追加・削除） |
| `RESET_DAY` | 月次サイクルの切り替わり日 | `DAY` | 設定画面（読取・置換）、`useYearMonth`（読取） |

## INCOME（月ごとの収入）

| カラム | 型 | 説明 |
| --- | --- | --- |
| `YEAR_MONTH` | `TEXT`（主キー） | 対象年月。`YYYY-MM` 形式 |
| `INCOME_PRICE` | `INTEGER` | その月の収入額（円） |

- 1か月につき1行
- 設定画面から UPSERT されるため、同じ月の保存は上書きになる
- トップ画面では対象月の行がなければ収入0円として扱い、警告を表示する

## PAYMENTS（支出履歴）

| カラム | 型 | 説明 |
| --- | --- | --- |
| `ID` | `INTEGER`（主キー、AUTOINCREMENT） | 支出の識別子 |
| `YEAR_MONTH` | `TEXT` | 支出が属する対象年月。`YYYY-MM` 形式 |
| `NAME` | `TEXT` | 何に使ったか |
| `PRICE` | `INTEGER` | 使用金額（円） |
| `CREATED_AT` | `TEXT` | 登録日時。デフォルトは `DATETIME('now', 'localtime')` |

- トップ画面の「追加」で1行 INSERT される
- 残高計算と履歴表示は `YEAR_MONTH` が対象年月と一致する行だけを対象にする
- 履歴画面では `CREATED_AT DESC` で表示し、行単位で削除できる
- インポート時は既存データを保持し、`CREATED_AT`・`NAME`・`PRICE` が一致する重複を除いて追加する（`ID` はインポート元の値を使わず再採番される）
- エクスポート JSON はこのテーブルの全期間の行をそのまま文字列化したもの

## FIXED_COSTS（固定支出）

| カラム | 型 | 説明 |
| --- | --- | --- |
| `ID` | `INTEGER`（主キー、AUTOINCREMENT） | 固定支出の識別子 |
| `NAME` | `TEXT` | 固定支出の名前 |
| `PRICE` | `INTEGER` | 金額（円） |

- 年月の概念はなく、登録された全件が毎月の残高計算で差し引かれる
- 設定画面で追加・削除する
- トップ画面では全件の `PRICE` 合計だけを使う

## RESET_DAY（リセット日）

| カラム | 型 | 説明 |
| --- | --- | --- |
| `DAY` | `INTEGER`（主キー） | 月次サイクルが切り替わる日（1〜31） |

- 実質1行だけを保持する設定テーブル
- 設定画面の保存時は全削除してから1行 INSERT する
- `useYearMonth` が読み、今日の日付がこの日以降なら対象年月を翌月にする
- 行がなければ対象年月は当月になる

## テーブル間の関係

外部キーによる参照関係はありません。関係はアプリ側のロジックで結ばれています。

- `INCOME.YEAR_MONTH` と `PAYMENTS.YEAR_MONTH` は、同じ対象年月の文字列で対応する
- `RESET_DAY.DAY` は、`useYearMonth` を通じて「対象年月が当月か翌月か」を決める
- `FIXED_COSTS` は年月と無関係に、常に対象月の残高から差し引かれる

```mermaid
erDiagram
    INCOME {
        TEXT YEAR_MONTH PK "YYYY-MM"
        INTEGER INCOME_PRICE
    }
    PAYMENTS {
        INTEGER ID PK
        TEXT YEAR_MONTH "YYYY-MM"
        TEXT NAME
        INTEGER PRICE
        TEXT CREATED_AT
    }
    FIXED_COSTS {
        INTEGER ID PK
        TEXT NAME
        INTEGER PRICE
    }
    RESET_DAY {
        INTEGER DAY PK "1-31"
    }
    INCOME ||--o{ PAYMENTS : "YEAR_MONTH が同じ対象月（FKなし）"
```

## 残高の計算式

トップ画面で表示される残高は、保存される値ではなく都度計算されます。

```text
残高 = INCOME（対象月）
     - FIXED_COSTS 全件の合計
     - PAYMENTS（対象月）の合計
```
