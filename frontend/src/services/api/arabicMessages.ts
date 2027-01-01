/** Arabic for the server messages and alerts staff meet most. Anything not listed is shown as the server sent it. */
const MESSAGES: Array<[RegExp, string]> = [
  [/^Insufficient stock for '(.+)': requested (\d+) .+ only (\d+) base units available(?:\. (\d+) expired.*)?$/, "الكمية غير كافية من «$1»: المتاح $3 وحدة فقط."],
  [/^Insufficient stock: .+ only has (\d+) units$/, "التشغيلة بها $1 وحدة فقط."],
  [/^Incorrect username or password$/, "اسم المستخدم أو كلمة المرور غير صحيحة."],
  [/^Too many failed login attempts/, "محاولات دخول خاطئة كثيرة. انتظر 60 ثانية ثم حاول."],
  [/^User account is disabled$/, "هذا الحساب موقوف."],
  [/^Credit limit exceeded: current debt \((.+?)\).+limit \((.+?)\)$/, "تجاوز حد الآجل: المديونية الحالية $1 والحد المسموح $2."],
  [/^Customer credit account is /, "حساب الآجل لهذا العميل غير مفعّل."],
  [/^Payment amount .+ balance \((.+)\)$/, "المبلغ أكبر من المديونية الحالية ($1)."],
  [/^Cannot return .+ only (\d+) of/, "لا يمكن إرجاع هذه الكمية: المتبقي القابل للإرجاع $1."],
  [/^Discount cannot exceed/, "الخصم أكبر من إجمالي الفاتورة."],
  [/^Only today's sales can be cancelled/, "يمكن إلغاء مبيعات اليوم فقط. استخدم المرتجع."],
  [/^The shift of this sale is closed/, "وردية هذه الفاتورة مغلقة. استخدم المرتجع."],
  [/^Only a sale without returns/, "لا يمكن إلغاء فاتورة بها مرتجع."],
  [/^The (claim for this sale|insurance claim of this sale) was already sent/, "تم إرسال مطالبة التأمين لهذه الفاتورة. سوّها مع الشركة أولاً."],
  [/^Count '(.+)' \(batch (.+)\) again/, "أعد عدّ «$1» (تشغيلة $2): تم البيع منها بعد العد."],
  [/^Nothing has been counted yet$/, "لم يتم عدّ شيء بعد."],
  [/^You already have an open shift$/, "لديك وردية مفتوحة بالفعل."],
  [/^This shift is already closed$/, "هذه الوردية مغلقة بالفعل."],
  [/^There is not that much cash/, "لا توجد هذه النقدية في الدرج."],
  [/^Only (.+) is left to pay/, "المتبقي على هذا الأمر $1 فقط."],
  [/^Cannot receive \d+: only (\d+)/, "المتوقع استلامه من هذا البند $1 فقط."],
  [/^This purchase has already been received$/, "تم استلام هذا الأمر من قبل."],
  [/^This conflicts with existing data/, "البيانات تتعارض مع بيانات مسجلة. حدّث الصفحة وحاول مرة أخرى."],
  [/^(A|Another) (medicine|product).+barcode/, "هذا الباركود مسجل لصنف آخر."],
  [/^Requires one of roles/, "ليس لديك صلاحية لهذا الإجراء."],
  // Alerts
  [/^Low Stock: (.+)$/, "رصيد منخفض: $1"],
  [/^(.+) has (\d+) unit\(s\) remaining \(minimum: (\d+)\)\./, "المتبقي من $1: $2 وحدة (الحد الأدنى $3)."],
  [/^Expiring Soon: (.+) \(Batch (.+)\)$/, "قرب انتهاء الصلاحية: $1 (تشغيلة $2)"],
  [/^Batch (.+?) of (.+) expires on (\S+) \((-?\d+) day\(s\) remaining\)\. Quantity: (\d+)\.$/, "تشغيلة $1 من $2 تنتهي في $3 (باقي $4 يوم). الكمية: $5."],
  [/^Expired Stock: (.+) \(Batch (.+)\)$/, "منتهي الصلاحية: $1 (تشغيلة $2)"],
  [/^Batch (.+?) of (.+) expired (\d+) day\(s\) ago \(expiry: (.+?)\)\. Quantity remaining: (\d+)\./, "تشغيلة $1 من $2 انتهت منذ $3 يوم ($4). الكمية المتبقية: $5. يرجى إعدامها."],
  [/^Predicted Stockout: (.+)$/, "متوقع نفاده: $1"],
  [/^(.+) is currently out of stock\.$/, "$1 نفد من المخزون."],
  [/^(.+) is predicted to run out of stock in (\d+) day\(s\) \(on (.+?)\)\. Current stock: (\d+), estimated demand: (.+)\/day\.$/, "متوقع نفاد $1 خلال $2 يوم ($3). الرصيد: $4، والطلب اليومي: $5."],
  [/^Reorder Recommendation: (.+)$/, "يُنصح بإعادة الطلب: $1"],
  [/^Recommended to reorder (\d+) unit\(s\) of (.+)\. Current stock: (\d+), estimated daily demand: (.+)\/day\.$/, "يُنصح بطلب $1 وحدة من $2. الرصيد: $3، والطلب اليومي: $4."],
];

export function toArabic(message: string): string {
  const text = message.replace(/\s+/g, " ");
  for (const [pattern, arabic] of MESSAGES) {
    const found = text.match(pattern);
    if (found) return arabic.replace(/\$(\d)/g, (_, i) => found[Number(i)] ?? "");
  }
  return message;
}
