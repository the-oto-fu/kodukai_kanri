import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useEffect, useState } from "react";
import { FlatList, Text, View } from "react-native";
import { Button, IconButton } from "react-native-paper";
import { db } from "../db/database";
import { useCarryOver } from "../hooks/useCarryOver";
import { useYearMonth } from "../hooks/useYearMonth";
import { useSnackbarStore } from "../stores/snackbarStore";

// YYYY-MM形式の年月を、指定した月数だけずらす
const shiftYearMonth = (yearMonth: string, diff: number) => {
  const [year, month] = yearMonth.split("-").map(Number);
  const date = new Date(year, month - 1 + diff, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

export default function HistoryScreen() {
  const [payments, setPayments] = useState<any[]>([]);

  const { getTargetYearMonth } = useYearMonth();
  const { carryOverNegative } = useCarryOver();
  const targetYearMonth = getTargetYearMonth();
  const [displayYearMonth, setDisplayYearMonth] = useState(targetYearMonth);
  const [resetDaySet, setResetDaySet] = useState(true);

  const checkResetDay = () => {
    const resetDay = db.getFirstSync<any>("SELECT DAY FROM RESET_DAY");
    setResetDaySet(!!resetDay);
    return !!resetDay;
  };

  const load = (yearMonth: string = displayYearMonth) => {
    const payments = db.getAllSync<any>(
      "SELECT * FROM PAYMENTS WHERE YEAR_MONTH = ? ORDER BY CREATED_AT DESC",
      [yearMonth],
    );
    setPayments(payments);
  };

  const changeMonth = (diff: number) => {
    const next = shiftYearMonth(displayYearMonth, diff);
    setDisplayYearMonth(next);
    load(next);
  };

  const { showSnackbar } = useSnackbarStore();

  useEffect(() => {
    load();
    if (!checkResetDay()) {
      showSnackbar(
        "リセット日が設定されていません。設定画面でリセット日を設定してください",
        "warn",
      );
    }
  }, []);

  const remove = (id: number) => {
    db.runSync("DELETE FROM PAYMENTS WHERE ID=?", [id]);
    load();
  };

  const exportFile = async () => {
    try {
      const file = new File(Paths.cache, "小遣い履歴.json");
      // 1. 既存ファイル削除（あれば）
      if (file.info().exists) {
        file.delete();
      }

      // 2. 全期間の履歴を取得してファイルへ書き込み
      const allPayments = db.getAllSync<any>(
        "SELECT * FROM PAYMENTS ORDER BY CREATED_AT ASC, ID ASC",
      );
      file.write(JSON.stringify(allPayments));

      // 3. 共有可能かチェック（iOS対策）
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        throw new Error("Sharing is not available on this platform");
      }

      // 4. 共有
      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        dialogTitle: "履歴データを共有",
      });

      showSnackbar(
        "「小遣い履歴.json」として履歴をエクスポートしました",
        "success",
      );
    } catch (e) {
      showSnackbar("履歴のエクスポートに失敗しました", "error");
      console.error("share failed:", e);
    }
  };

  const importFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/json",
        copyToCacheDirectory: true,
      });
      if (!result.canceled) {
        const { uri } = result.assets[0];
        const file = new File(uri);
        const content = file.textSync();
        const json = JSON.parse(content);
        if (!Array.isArray(json)) {
          throw new Error("Imported JSON is not an array");
        }

        let importedCount = 0;
        let skippedCount = 0;

        // インポートで対象月の履歴が1件以上になる前に、持ち越し判定を挟む。
        // インポートデータ自体に対象月の「前月マイナス分」が含まれる場合は、
        // 二重に登録しないよう判定を行わない。
        const hasCarryOverInJson = json.some(
          (e: any) =>
            e.YEAR_MONTH === targetYearMonth && e.NAME === "前月マイナス分",
        );
        if (!hasCarryOverInJson) {
          carryOverNegative(targetYearMonth);
        }

        // 既存データを保持したまま、重複を除いて追加する。
        // IDはインポート元の値を使わず、AUTOINCREMENTで新規採番する。
        db.withTransactionSync(() => {
          json.forEach((e: any) => {
            const duplicate = db.getFirstSync<any>(
              `SELECT ID FROM PAYMENTS
               WHERE CREATED_AT IS ? AND NAME IS ? AND PRICE IS ?
               LIMIT 1`,
              [e.CREATED_AT, e.NAME, e.PRICE],
            );

            if (duplicate) {
              skippedCount += 1;
              return;
            }

            db.runSync(
              "INSERT INTO PAYMENTS (YEAR_MONTH, NAME, PRICE, CREATED_AT) VALUES (?, ?, ?, ?)",
              [e.YEAR_MONTH, e.NAME, e.PRICE, e.CREATED_AT],
            );
            importedCount += 1;
          });
        });

        showSnackbar(
          `履歴のインポートが完了しました（追加${importedCount}件、重複スキップ${skippedCount}件）`,
          "success",
        );

        if (!checkResetDay()) {
          showSnackbar(
            "リセット日が設定されていないため、履歴が正しく表示されない場合があります。設定画面でリセット日を設定してください",
            "warn",
          );
        }

        load();
      }
    } catch (error) {
      showSnackbar("履歴のインポートに失敗しました", "error");
      console.error(error);
    }
  };

  function Divider() {
    return <View style={{ borderBottomWidth: 1, borderColor: "gray" }} />;
  }

  return (
    <>
      {!resetDaySet && (
        <Text
          style={{
            textAlign: "center",
            color: "#b3261e",
            paddingTop: 10,
            paddingHorizontal: 20,
          }}
        >
          リセット日が設定されていません。設定画面でリセット日を設定してください。
        </Text>
      )}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          paddingTop: 10,
        }}
      >
        <IconButton icon="chevron-left" onPress={() => changeMonth(-1)} />
        <Text style={{ fontSize: 20, fontWeight: "bold" }}>
          {displayYearMonth.replace("-", "年")}月
          {displayYearMonth === targetYearMonth ? "（対象月）" : ""}
        </Text>
        <IconButton
          icon="chevron-right"
          onPress={() => changeMonth(1)}
          disabled={displayYearMonth >= targetYearMonth}
        />
      </View>
      <Text
        style={{ textAlign: "center", fontSize: 18, paddingBottom: 5 }}
      >
        合計: {payments.reduce((sum, e) => sum + e.PRICE, 0).toLocaleString()}
        円（{payments.length}件）
      </Text>
      <View style={{ flex: 1, padding: 20 }}>
        <FlatList
          contentContainerStyle={{ paddingBottom: 120 }}
          data={payments}
          //一意となるkeyをidで管理
          keyExtractor={(item) => item.ID}
          ItemSeparatorComponent={Divider}
          //レンダリングされるViewを定義
          renderItem={({ item }) => {
            return (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <Text style={{ width: "10%", fontSize: 10 }}>
                  {item.CREATED_AT.slice(5, 10).replace("-", "/")}
                </Text>
                <Text style={{ width: "30%", fontSize: 25 }}>
                  {item.PRICE}円
                </Text>
                <Text style={{ width: "50%", fontSize: 20 }}>{item.NAME}</Text>
                <IconButton
                  style={{ width: "10%" }}
                  icon="bomb"
                  onPress={() => remove(item.ID)}
                  iconColor="#ee1473"
                  size={30}
                />
              </View>
            );
          }}
        />
      </View>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "center",
          paddingVertical: 20,
          position: "absolute",
          bottom: 20,
          width: "100%",
        }}
      >
        <Button
          mode="contained"
          onPress={importFile}
          icon="import"
          style={{ width: 150, marginRight: 10 }}
        >
          インポート
        </Button>
        <Button
          mode="contained"
          onPress={exportFile}
          icon="export"
          style={{ width: 150 }}
        >
          エクスポート
        </Button>
      </View>
    </>
  );
}
