# コンポーネント一覧

`src/components/` 配下の共通コンポーネントは1件です。これに加え、ルートコンポーネントの `App` と、画面ファイル内に定義された小さなローカルコンポーネントがあります。

## 一覧

| コンポーネント | ファイル | 種別 | 利用箇所 | 役割 |
| --- | --- | --- | --- | --- |
| `App` | `App.tsx` | ルート | `index.ts` | DB 初期化、画面切替、ヘッダー、Snackbar 表示 |
| `OsyaberiFukidashi` | `src/components/OsyaberiFukidashi.tsx` | 共通 | `TopScreen` | 吹き出しとタイプライター表示 |
| `Divider` | `src/screens/HistoryScreen.tsx` 内 | ローカル | `HistoryScreen` の `FlatList` | 履歴行の区切り線 |

画面コンポーネント自体（`TopScreen` / `BudgetScreen` / `HistoryScreen`）は [screens.md](./screens.md) を参照してください。

## App

アプリ全体のルートコンポーネントです。

- 初回マウント時に `initDB()` で SQLite テーブルを初期化する
- `ready` state が `true` になるまで何も表示しない
- `screen` state（`"top" | "setting" | "history"`）で表示画面を切り替える
- React Native Paper の `PaperProvider`（`MD3LightTheme`）で全体を包む
- `Appbar.Header` にタイトル「おこづかい管理」と、`home`(家アイコン)／`cog`(歯車アイコン)／`history`(履歴アイコン)のアイコンボタンを表示する
- `useSnackbarStore` の状態を購読し、画面上部に `Snackbar` を表示する（表示時間3秒、アイコン押下または自動で閉じる）

## OsyaberiFukidashi

トップ画面のアイコン画像の上に表示される吹き出しコンポーネントです。

- Props: `osyaberi: boolean`
- `osyaberi` が `true` のときだけ吹き出しを表示する
- 吹き出し本文は固定文「おはよう！！！」を `react-native-typewriter` でタイプライター表示する
- 吹き出し本体と下向きの三角形（外側・内側の2枚重ね）は `StyleSheet` で描画する
- 表示領域の高さは固定（100）で、非表示時もレイアウト上の場所は確保される

現行実装では、表示文や表示タイミングを props で変えることはできません。トップ画面側で一度 `true` になると、画面を離れるまで `false` に戻る経路はありません。

## Divider（HistoryScreen 内）

履歴一覧の行間に引く、灰色の下境界線だけの小さなコンポーネントです。`FlatList` の `ItemSeparatorComponent` として使われています。

## ライブラリ提供コンポーネントの主な利用

| ライブラリ | 主なコンポーネント | 利用箇所 |
| --- | --- | --- |
| react-native-paper | `Appbar`、`Snackbar` | `App` |
| react-native-paper | `TextInput`、`Button` | トップ画面、設定画面 |
| react-native-paper | `Button`、`IconButton` | 履歴画面、設定画面 |
| react-native | `View`、`Text`、`Image`、`Pressable`、`FlatList`、`KeyboardAvoidingView` など | 各画面・コンポーネント |
| react-native-typewriter | `TypeWriter` | `OsyaberiFukidashi` |
