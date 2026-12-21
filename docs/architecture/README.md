# kodukai_kanri アーキテクチャ概要

このドキュメント群は、改修前の現状把握を目的として、リポジトリの画面・コンポーネント・フック・テーブル・ストアと、それらのつながりを整理したものです。

対象は `main` ブランチの現行コードです。コードから確認できない仕様は推測で補わず、現行実装の挙動として記載しています。

## アプリ概要

「おこづかい管理」は、Expo / React Native / TypeScript で作られた、月単位のおこづかい管理アプリです。

- 月ごとの収入を設定する
- 毎月共通の固定支出を設定する
- 日々の支出を登録する
- `収入 - 固定支出合計 - 対象月の支出合計` を残高として表示する
- 対象月の支出履歴を表示・削除する
- 支出履歴を JSON でエクスポート／インポートする
- 「リセット日」により、月が切り替わる基準日を変更できる

データは端末内の SQLite（`kodukai.db`）に保存されます。サーバー通信や認証は現行コードにはありません。

## ドキュメント一覧

| ファイル | 内容 |
| --- | --- |
| [screens.md](./screens.md) | 画面の一覧と役割 |
| [components.md](./components.md) | コンポーネントの一覧と役割 |
| [hooks.md](./hooks.md) | カスタムフックの一覧と役割 |
| [database.md](./database.md) | SQLite テーブルの一覧、カラム、利用箇所 |
| [stores.md](./stores.md) | Zustand ストアの一覧と役割 |
| [relationships.md](./relationships.md) | 全体の依存関係、画面遷移、データの流れを図示 |

## 技術構成

| 区分 | 採用技術 | 用途 |
| --- | --- | --- |
| フレームワーク | Expo 54 / React Native 0.81 / React 19.1 | アプリ本体 |
| 言語 | TypeScript 5.9 | 型付き実装 |
| UI | React Native Paper 5 | Appbar、TextInput、Button、Snackbar など |
| DB | expo-sqlite | 端末内 SQLite への同期アクセス |
| 状態管理 | Zustand 5 | Snackbar のグローバル状態 |
| ファイル入出力 | expo-file-system / expo-document-picker / expo-sharing | 履歴 JSON のインポート／エクスポート |
| アニメーション表示 | react-native-typewriter | 吹き出し文のタイプライター表示 |

## ディレクトリ構成

```text
.
├── index.ts                 # Expo のエントリーポイント
├── App.tsx                  # ルートコンポーネント、画面切替、Snackbar 表示
├── app.json                 # Expo アプリ設定
├── assets/                  # アイコン、スプラッシュ等の画像
└── src/
    ├── components/
    │   └── OsyaberiFukidashi.tsx
    ├── db/
    │   └── database.ts      # SQLite 接続とテーブル初期化
    ├── hooks/
    │   └── useYearMonth.ts  # 対象年月（YYYY-MM）の算出
    ├── screens/
    │   ├── TopScreen.tsx
    │   ├── SettingScreen.tsx
    │   └── HistoryScreen.tsx
    └── stores/
        └── snackbarStore.tsx
```

## 起動から表示までの流れ

1. `index.ts` が `App` をルートコンポーネントとして登録する。
2. `App.tsx` の初回 `useEffect` で `initDB()` を実行し、必要なテーブルを作成する。
3. 初期画面として `TopScreen` を表示する。
4. ヘッダーのアイコン（`home`(家アイコン)／`cog`(歯車アイコン)／`history`(履歴アイコン)）で `top` / `setting` / `history` の画面状態を切り替える。React Navigation 等のルーターは使っていない。
5. 各画面はマウント時に SQLite から必要なデータを読み込む。
6. 成功・警告・エラーの通知は Zustand の `useSnackbarStore` を経由し、`App.tsx` の `Snackbar` に表示される。

全体の関係図は [relationships.md](./relationships.md) を参照してください。
