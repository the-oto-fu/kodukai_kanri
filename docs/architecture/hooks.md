# フック一覧

カスタムフックは `src/hooks/` 配下の1件です。各画面ではこれに加えて React 標準の `useState` / `useEffect` を使っています。

## 一覧

| フック | ファイル | 利用箇所 | 役割 |
| --- | --- | --- | --- |
| `useYearMonth` | `src/hooks/useYearMonth.ts` | トップ画面、設定画面、履歴画面 | 対象年月（`YYYY-MM`）の算出 |

## useYearMonth

「いま扱うべき月」を `YYYY-MM` 形式の文字列で求めるためのフックです。収入と支出はこの年月をキーに保存・取得されます。

### 戻り値

| 値 | 型 | 説明 |
| --- | --- | --- |
| `nowYearMonth` | `string` | 当月の `YYYY-MM` |
| `nextYearMonth` | `string` | 翌月の `YYYY-MM` |
| `getTargetYearMonth` | `() => string` | リセット日を考慮した対象年月を返す関数 |

### 対象年月の決め方

`getTargetYearMonth()` は `RESET_DAY` テーブルを読み、現在の日付と比較します。

| 条件 | 対象年月 |
| --- | --- |
| リセット日が未設定 | 当月 |
| 今日の日付 < リセット日 | 当月 |
| 今日の日付 >= リセット日 | 翌月 |

例: リセット日が25日の場合、1月24日までは対象年月は `YYYY-01`、1月25日からは `YYYY-02` になります。つまり「25日から翌月分として扱う」月次サイクルです。

### 実装上の特徴

- 年月文字列は `toLocaleDateString("ja-JP", { year: "numeric", month: "2-digit" })` の結果の `/` を `-` に置換して作る
- 翌月算出時は、日を1日にしてから月を進める（月末日付で月が2つ進む問題への対処）
- React の state や effect は使っておらず、呼び出し時点の `new Date()` と DB の値から都度計算する
- `getTargetYearMonth()` を呼ぶたびに `RESET_DAY` を読み直す

現行コードでは、3画面とも戻り値のうち `getTargetYearMonth` だけを使っています。`nowYearMonth` と `nextYearMonth` は外部から未使用です。

## React 標準フックの利用箇所

| フック | 利用箇所 | 用途 |
| --- | --- | --- |
| `useState` | `App` | 初期化完了フラグ、表示画面 |
| `useEffect` | `App` | 初回の `initDB()` |
| `useState` / `useEffect` | トップ画面 | 残高、入力値、吹き出し表示、マウント時の読込 |
| `useState` / `useEffect` | 設定画面 | 収入、リセット日、固定支出、入力値、マウント時の読込 |
| `useState` / `useEffect` | 履歴画面 | 支出一覧、マウント時の読込 |

画面データは各画面のローカル state に保持され、画面を切り替えると再マウント時に DB から読み直されます。画面間で共有される状態は Snackbar のストアのみです（[stores.md](./stores.md) 参照）。
