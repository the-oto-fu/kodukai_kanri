import React, { useEffect, useState } from "react";
import {
  Image,
  Keyboard,
  Pressable,
  Text,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { Button, TextInput } from "react-native-paper";
import OsyaberiFukidashi from "../components/OsyaberiFukidashi";
import { db } from "../db/database";
import { useYearMonth } from "../hooks/useYearMonth";
import { useSnackbarStore } from "../stores/snackbarStore";

export default function TopScreen() {
  const [budget, setBudget] = useState(0);
  const [tmpPayment, setTmpPayment] = useState("");
  const [tmpName, setTmpName] = useState("");
  const [osyaberi, setOsyaberi] = useState(false);

  const { getTargetYearMonth } = useYearMonth();
  const { showSnackbar } = useSnackbarStore();

  // 月が切り替わった初回だけ、前月の残高がマイナスの場合に
  // その分を「前月マイナス分」として対象月の履歴に1レコード追加して持ち越す。
  // 初回判定は CARRY_OVER_CHECKS に対象月の記録があるかどうかで行う。
  // 対象月にすでに履歴レコードがある場合も初回ではないものとして扱う。
  // 一度判定したら記録を残すため、「前月マイナス分」を手動で削除しても再追加されない。
  // 前月の収入が未設定の場合は判定できないため何もしない（記録も残さない）。
  // すでに対象月に「前月マイナス分」がある場合は追加しない（重複防止）。
  const carryOverNegative = (targetYearMonth: string) => {
    const checked = db.getFirstSync<any>(
      "SELECT YEAR_MONTH FROM CARRY_OVER_CHECKS WHERE YEAR_MONTH = ?",
      [targetYearMonth],
    );
    if (checked) {
      return;
    }

    const markChecked = () => {
      db.runSync(
        "INSERT OR IGNORE INTO CARRY_OVER_CHECKS (YEAR_MONTH) VALUES (?)",
        [targetYearMonth],
      );
    };

    const targetPayments = db.getAllSync<any>(
      "SELECT ID FROM PAYMENTS WHERE YEAR_MONTH = ? LIMIT 1",
      [targetYearMonth],
    );
    if (targetPayments.length > 0) {
      markChecked();
      return;
    }

    const [year, month] = targetYearMonth.split("-").map(Number);
    const prevDate = new Date(year, month - 2, 1);
    const prevYearMonth = `${prevDate.getFullYear()}-${String(
      prevDate.getMonth() + 1,
    ).padStart(2, "0")}`;

    const prevIncome = db.getFirstSync<any>(
      "SELECT INCOME_PRICE FROM INCOME WHERE YEAR_MONTH = ?",
      [prevYearMonth],
    );
    if (!prevIncome) {
      return;
    }

    const fixedCosts = db.getAllSync<any>("SELECT PRICE FROM FIXED_COSTS");
    const totalCosts = fixedCosts.reduce((sum, f) => sum + f.PRICE, 0);

    const prevPayments = db.getAllSync<any>(
      "SELECT PRICE FROM PAYMENTS WHERE YEAR_MONTH = ?",
      [prevYearMonth],
    );
    const totalPrevPayments = prevPayments.reduce(
      (sum, e) => sum + e.PRICE,
      0,
    );

    const prevBalance =
      prevIncome.INCOME_PRICE - totalCosts - totalPrevPayments;
    if (prevBalance >= 0) {
      markChecked();
      return;
    }

    const existing = db.getFirstSync<any>(
      "SELECT ID FROM PAYMENTS WHERE YEAR_MONTH = ? AND NAME = ?",
      [targetYearMonth, "前月マイナス分"],
    );
    if (existing) {
      markChecked();
      return;
    }

    db.runSync(
      "INSERT INTO PAYMENTS (YEAR_MONTH, NAME, PRICE) VALUES (?, ?, ?)",
      [targetYearMonth, "前月マイナス分", -prevBalance],
    );
    markChecked();
  };

  const load = () => {
    const targertYearMonth = getTargetYearMonth();
    carryOverNegative(targertYearMonth);

    // 現日時に対応する収入を取得
    const income = db.getFirstSync<any>(
      "SELECT INCOME_PRICE FROM INCOME WHERE YEAR_MONTH = ?",
      [targertYearMonth],
    );
    let incomePrice;
    if (income) {
      incomePrice = income.INCOME_PRICE;
    } else {
      incomePrice = 0;
      showSnackbar("今月の収入が設定されていません", "warn");
    }

    // 固定費の合計を取得
    const fixedCosts = db.getAllSync<any>("SELECT PRICE FROM FIXED_COSTS");
    const totalCosts = fixedCosts.reduce((sum, f) => sum + f.PRICE, 0);

    // 現在日時に対応する支出の合計を取得
    const payments = db.getAllSync<any>(
      "SELECT PRICE FROM PAYMENTS WHERE YEAR_MONTH = ?",
      [targertYearMonth],
    );
    const totalPayments = payments.reduce((sum, e) => sum + e.PRICE, 0);

    setBudget(incomePrice - totalCosts - totalPayments);
  };

  useEffect(() => {
    load();
  }, []);

  const addPayment = () => {
    db.runSync(
      "INSERT INTO PAYMENTS (YEAR_MONTH, NAME, PRICE) VALUES (?, ?, ?)",
      [getTargetYearMonth(), tmpName, Number(tmpPayment)],
    );
    setTmpPayment("");
    setTmpName("");
    load();
  };

  return (
    <TouchableWithoutFeedback
      onPress={() => {
        Keyboard.dismiss();
      }}
    >
      {/* 画面全体をタップ可能にして、タップしたらキーボードを閉じるためのView */}
      <View style={{ height: "100%" }}>
        <View style={{ alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: 50, fontWeight: "bold" }}>
            残高: {budget.toLocaleString()} 円
          </Text>
        </View>

        <View style={{ padding: 20 }}>
          <View style={{ paddingBottom: 20 }}>
            <TextInput
              label="使用金額"
              keyboardType="numeric"
              value={tmpPayment}
              onChangeText={setTmpPayment}
              mode="outlined"
            />

            <TextInput
              label="何に使ったか"
              value={tmpName}
              onChangeText={setTmpName}
              mode="outlined"
            />
          </View>

          <Button mode="contained" onPress={addPayment}>
            追加
          </Button>
        </View>

        <OsyaberiFukidashi osyaberi={osyaberi} />

        <Pressable
          style={{ alignItems: "center" }}
          onPress={() => setOsyaberi(true)}
        >
          <Image
            style={{ width: 250, height: 250 }}
            source={require("../../assets/icon.png")}
          />
        </Pressable>
      </View>
    </TouchableWithoutFeedback>
  );
}
