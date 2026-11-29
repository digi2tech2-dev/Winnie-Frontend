import { CheckCircle2, Clock3, XCircle } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

const copy = {
  success: { icon: CheckCircle2, title: "تم استلام نتيجة الدفع", body: "نؤكد حالة الدفع من Tamara على الخادم ثم يبدأ تنفيذ طلبك. لا يتم خصم أو إضافة أي رصيد للمحفظة في هذه العملية." },
  cancel: { icon: XCircle, title: "لم يكتمل الدفع عبر Tamara", body: "لم يتم تنفيذ الطلب. يمكنك العودة لاختيار طريقة الدفع أو مراجعة طلباتك." },
};

export default function TamaraReturnPage({ variant = "success" }) {
  const [params] = useSearchParams();
  const orderId = params.get("orderId") || "";
  const current = copy[variant] || copy.success;
  const Icon = current.icon;

  return (
    <div className="page-frame py-8 text-slate-950 dark:text-white sm:py-12" dir="rtl">
      <section className="mx-auto max-w-[560px] rounded-[20px] border border-slate-200 bg-white/92 p-5 text-center shadow-soft backdrop-blur-xl dark:border-white/10 dark:bg-[#080d1e]/[0.96] sm:p-7">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-violet-500/12 text-violet-700 dark:text-violet-300"><Icon className="h-7 w-7" /></span>
        <h1 className="mt-4 text-2xl font-black sm:text-3xl">{current.title}</h1>
        <p className="mx-auto mt-3 max-w-[440px] text-sm font-semibold leading-6 text-slate-600 dark:text-white/60">{current.body}</p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-xl border border-sky-500/25 bg-sky-500/10 px-3 py-2 text-xs font-bold text-sky-800 dark:text-sky-200"><Clock3 className="h-4 w-4" />قد يستغرق تحديث حالة الطلب لحظات قليلة.</p>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <Link to={orderId ? `/customer/order/${orderId}` : "/customer/orders"} className="interactive-ring inline-flex h-11 items-center justify-center rounded-xl bg-[#8B5CF6] px-4 text-sm font-black text-white shadow-[0_12px_30px_rgba(139,92,246,0.26)]">عرض الطلب</Link>
          <Link to="/customer/orders" className="interactive-ring inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-700 dark:border-white/10 dark:bg-[#050918] dark:text-white/80">كل طلباتي</Link>
        </div>
      </section>
    </div>
  );
}
