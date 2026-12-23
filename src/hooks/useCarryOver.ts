import { useCallback } from "react";
import { db } from "../db/database";

// 対象月の履歴が1件もない場合だけ、前月の残高がマイナスなら
// その分を「前月マイナス分」として対象月の履歴に1レコード追加して持ち越す。
// 「前月マイナス分」を手動で削除して履歴が0件になった場合は再追加される。
// 前月の収入が未設定の場合は判定できないため何もしない。
// すでに対象月に「前月マイナス分」がある場合は追加しない（重複防止）。
export const useCarryOver = () => {
  const carryOverNegative = useCallback((targetYearMonth: string) => {
    const targetPayments = db.getAllSync<any>(
      "SELECT ID FROM PAYMENTS WHERE YEAR_MONTH = ? LIMIT 1",
      [targetYearMonth],
    );
    if (targetPayments.length > 0) {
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
      return;
    }

    const existing = db.getFirstSync<any>(
      "SELECT ID FROM PAYMENTS WHERE YEAR_MONTH = ? AND NAME = ?",
      [targetYearMonth, "前月マイナス分"],
    );
    if (existing) {
      return;
    }

    db.runSync(
      "INSERT INTO PAYMENTS (YEAR_MONTH, NAME, PRICE) VALUES (?, ?, ?)",
      [targetYearMonth, "前月マイナス分", -prevBalance],
    );
    },
    [],
  );

  return { carryOverNegative };
};
