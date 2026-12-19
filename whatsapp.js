/**
 * Cloudflare Pages Function: /api/whatsapp
 * يستقبل بيانات نموذج التواصل، ينظفها، يتحقق من الحماية، ثم يعيد رابط واتساب آمن
 * دون إظهار رقم الهاتف في كود الموقع الأمامي نهائياً.
 *
 * أضف المتغير التالي في لوحة تحكم Cloudflare Pages -> Settings -> Environment Variables:
 * WHATSAPP_NUMBER = 306998603493
 */

const sanitize = (str, maxLen = 500) => {
  if (typeof str !== "string") return "";
  return str
    .replace(/[<>]/g, "")
    .replace(/javascript:/gi, "")
    .trim()
    .slice(0, maxLen);
};

export async function onRequestPost(context) {
  const { request, env } = context;

  const corsHeaders = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  };

  try {
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return new Response(JSON.stringify({ error: "نوع الطلب غير صالح" }), {
        status: 400,
        headers: corsHeaders
      });
    }

    const body = await request.json();

    // Honeypot anti-bot check
    if (body.website_url && body.website_url.trim() !== "") {
      return new Response(JSON.stringify({ error: "تم رفض الطلب" }), {
        status: 403,
        headers: corsHeaders
      });
    }

    const name = sanitize(body.name, 100);
    const email = sanitize(body.email, 150);
    const service = sanitize(body.service, 100);
    const message = sanitize(body.message, 1000);

    if (!name || !email || !message) {
      return new Response(JSON.stringify({ error: "يرجى تعبئة جميع الحقول المطلوبة" }), {
        status: 400,
        headers: corsHeaders
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return new Response(JSON.stringify({ error: "صيغة البريد الإلكتروني غير صحيحة" }), {
        status: 400,
        headers: corsHeaders
      });
    }

    // قراءة رقم الواتساب من متغيرات البيئة المشفرة في Cloudflare فقط
    const rawNumber = env.WHATSAPP_NUMBER || "";
    const cleanNumber = rawNumber.replace(/[^0-9]/g, "");

    if (!cleanNumber) {
      return new Response(
        JSON.stringify({ error: "لم يتم ضبط متغير WHATSAPP_NUMBER في إعدادات Cloudflare" }),
        { status: 500, headers: corsHeaders }
      );
    }

    const formattedText = [
      "طلب جديد من موقع wa-studio",
      `الاسم: ${name}`,
      `البريد الإلكتروني: ${email}`,
      `الخدمة المطلوبة: ${service || "تطوير موقع"}`,
      `التفاصيل: ${message}`
    ].join("\n");

    const whatsappUrl = `https://wa.me/${cleanNumber}?text=${encodeURIComponent(formattedText)}`;

    return new Response(JSON.stringify({ ok: true, redirectUrl: whatsappUrl }), {
      status: 200,
      headers: corsHeaders
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: "حدث خطأ غير متوقع أثناء معالجة الطلب" }), {
      status: 500,
      headers: corsHeaders
    });
  }
}
