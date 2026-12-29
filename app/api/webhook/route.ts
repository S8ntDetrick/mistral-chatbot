import { headers } from "next/headers";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isAnnualOffer, syncAnnualSubscription } from "@/lib/annualSubscription";
import { isPresale, syncPresaleCheckout, syncPresaleSubscription, syncPresaleInvoice, holdPresalePayment } from "@/lib/annualPresales";

function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY");
  }

  return new Stripe(secretKey);
}

// ✅ NEW: Safe helper for period end
function getCurrentPeriodEnd(subscription: Stripe.Subscription) {
  const periodEnd = subscription.items?.data?.[0]?.current_period_end;
  return periodEnd ? new Date(periodEnd * 1000).toISOString() : null;
}

export async function POST(req: Request) {
  try {
    const stripe = getStripe();
    const body = await req.text();
    const signature = (await headers()).get("stripe-signature");

    if (!signature) {
      return new NextResponse("Missing stripe-signature header", { status: 400 });
    }

    if (!process.env.STRIPE_WEBHOOK_SECRET) {
      return new NextResponse("Missing STRIPE_WEBHOOK_SECRET", { status: 500 });
    }

    const event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );

    // Revised launch-based presales are fulfilled only by verified Stripe webhooks.
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded" || event.type === "checkout.session.async_payment_failed") {
      const session=event.data.object as Stripe.Checkout.Session;
      if(isPresale(session.metadata)){
        if(session.payment_status==="paid")await syncPresaleCheckout(stripe,session);
        return NextResponse.json({received:true});
      }
    }
    if(event.type==="customer.subscription.created"||event.type==="customer.subscription.updated"||event.type==="customer.subscription.deleted"){
      const sub=event.data.object as Stripe.Subscription;
      if(isPresale(sub.metadata)){
        await syncPresaleSubscription(stripe,sub.id);
        return NextResponse.json({received:true});
      }
    }
    if(event.type==="invoice.paid"||event.type==="invoice.payment_failed"){
      if(await syncPresaleInvoice(stripe,event.data.object as Stripe.Invoice))return NextResponse.json({received:true});
    }
    if(event.type==="charge.refunded"||event.type==="charge.dispute.created"||event.type==="radar.early_fraud_warning.created"){
      const obj=event.data.object;
      const charge=event.type==="charge.refunded"?(obj as Stripe.Charge).id:
        (obj as Stripe.Dispute|Stripe.Radar.EarlyFraudWarning).charge;
      const chargeId=typeof charge==="string"?charge:charge?.id;
      if(chargeId)await holdPresalePayment(stripe,chargeId,event.type==="charge.refunded"?"refund":event.type==="charge.dispute.created"?"dispute":"fraud_warning");
      return NextResponse.json({received:true});
    }

    // Separate the new annual offer from the existing Basic/Pro subscription flow.
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session=event.data.object as Stripe.Checkout.Session;
      if(isAnnualOffer(session.metadata)) {
        if(session.mode!=="subscription") return new NextResponse("Invalid annual checkout",{status:400});
        if(session.payment_status==="paid" && typeof session.subscription==="string") {
          try { await syncAnnualSubscription(stripe,session.subscription); }
          catch { return new NextResponse("Annual subscription sync failed",{status:500}); }
        }
        return NextResponse.json({received:true});
      }
    }

    if (event.type==="customer.subscription.created" || event.type==="customer.subscription.updated" || event.type==="customer.subscription.deleted") {
      const subscription=event.data.object as Stripe.Subscription;
      if(isAnnualOffer(subscription.metadata)) {
        try { await syncAnnualSubscription(stripe,subscription.id); }
        catch { return new NextResponse("Annual subscription sync failed",{status:500}); }
        return NextResponse.json({received:true});
      }
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;

      const fullSession = await stripe.checkout.sessions.retrieve(session.id, {
        expand: ["line_items"],
      });

      const userId = fullSession.metadata?.userId;
      const customerId = fullSession.customer as string;
      const subscriptionId = fullSession.subscription as string;
      const priceId = fullSession.line_items?.data?.[0]?.price?.id;

      if (!userId || !subscriptionId) {
        console.error("Missing userId or subscriptionId in checkout session");
        return NextResponse.json({ received: true });
      }

      const subscription = await stripe.subscriptions.retrieve(subscriptionId);

      let tier = "free";

      if (priceId === process.env.STRIPE_BASIC_PRICE_ID) {
        tier = "basic";
      }

      if (priceId === process.env.STRIPE_PRO_PRICE_ID) {
        tier = "pro";
      }

      const { error } = await supabaseAdmin.from("subscriptions").upsert(
        {
          clerk_user_id: userId,
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
          tier,
          status: subscription.status,
          cancel_at_period_end: subscription.cancel_at_period_end,
          current_period_end: getCurrentPeriodEnd(subscription), // ✅ FIXED
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: "clerk_user_id",
        }
      );

      if (error) {
        console.error("Supabase subscription update error:", error);
        return new NextResponse("Database update failed", { status: 500 });
      }

      console.log("User subscription activated:", userId, tier);
    }

    if (event.type === "customer.subscription.updated") {
      const subscription = event.data.object as Stripe.Subscription;
      const status = subscription.status;

      const shouldDowngrade =
        status === "canceled" ||
        status === "unpaid" ||
        status === "incomplete_expired";

      if (shouldDowngrade) {
        const { error } = await supabaseAdmin
          .from("subscriptions")
          .update({
            tier: "free",
            status,
            cancel_at_period_end: subscription.cancel_at_period_end,
            current_period_end: getCurrentPeriodEnd(subscription), // ✅ FIXED
            updated_at: new Date().toISOString(),
          })
          .eq("stripe_subscription_id", subscription.id);

        if (error) {
          console.error("Supabase downgrade error:", error);
          return new NextResponse("Database update failed", { status: 500 });
        }

        console.log("User downgraded due to subscription status:", status);
      } else {
        const { error } = await supabaseAdmin
          .from("subscriptions")
          .update({
            status,
            cancel_at_period_end: subscription.cancel_at_period_end,
            current_period_end: getCurrentPeriodEnd(subscription), // ✅ FIXED
            updated_at: new Date().toISOString(),
          })
          .eq("stripe_subscription_id", subscription.id);

        if (error) {
          console.error("Supabase subscription update error:", error);
          return new NextResponse("Database update failed", { status: 500 });
        }

        console.log("Subscription updated:", subscription.id, status);
      }
    }

    if (event.type === "customer.subscription.deleted") {
      const subscription = event.data.object as Stripe.Subscription;

      const { error } = await supabaseAdmin
        .from("subscriptions")
        .update({
          tier: "free",
          status: "canceled",
          cancel_at_period_end: false,
          updated_at: new Date().toISOString(),
        })
        .eq("stripe_subscription_id", subscription.id);

      if (error) {
        console.error("Supabase cancellation error:", error);
        return new NextResponse("Database update failed", { status: 500 });
      }

      console.log("User subscription ended and downgraded to free");
    }

    if (event.type === "invoice.payment_failed") {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = invoice.customer as string;

      const { error } = await supabaseAdmin
        .from("subscriptions")
        .update({
          status: "past_due",
          updated_at: new Date().toISOString(),
        })
        .eq("stripe_customer_id", customerId);

      if (error) {
        console.error("Supabase failed-payment error:", error);
        return new NextResponse("Database update failed", { status: 500 });
      }

      console.log("Payment failed. Subscription marked as past_due.");
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Stripe webhook error:", err);
    return new NextResponse("Webhook handler failed", { status: 400 });
  }
}
